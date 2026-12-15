import secrets
import logging
from io import StringIO

from django.conf import settings
from django.core.management import call_command
from django.db import transaction
from django.db.models import Count, Q
from django.core.files.storage import default_storage
from django.utils import timezone
from rest_framework import generics, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from .models import Assignment, AuditLog, Category, CitizenFeedback, Department, EscalationRule, FieldTaskUpdate, Grievance, GrievanceAttachment, GrievanceEvent, Notification, PlatformSetting, ResolutionSubmission, ResolutionSubmissionAttachment, ServiceArea, SLAPolicy, UserDepartmentMembership
from .permissions import IsCitizen, IsDepartmentAdmin, IsFieldWorker, IsOfficer, IsSuperAdmin
from .notification_email import send_notification_email
from .serializers import CategorySerializer, DepartmentSerializer, GrievanceSerializer, NotificationSerializer, ServiceAreaSerializer, StaffGrievanceSerializer, UserSummarySerializer, WorkerTaskSerializer
from users.models import User

logger = logging.getLogger(__name__)


def record_audit(actor, action, entity_type, entity_id, before_data=None, after_data=None):
    AuditLog.objects.create(actor=actor, action=action, entity_type=entity_type, entity_id=entity_id, before_data=before_data, after_data=after_data, created_at=timezone.now())


def notify(recipient, grievance, notification_type, message):
    notification = Notification.objects.create(recipient=recipient, grievance=grievance, notification_type=notification_type, message=message, created_at=timezone.now())
    transaction.on_commit(lambda: send_notification_email(recipient, grievance, notification.notification_type, notification.message))


def department_scope(user):
    return UserDepartmentMembership.objects.filter(user=user).values_list('department_id', flat=True)


class VercelSLAAssessmentView(APIView):
    """Run the SLA evaluator from a Vercel Cron request.

    Vercel sends CRON_SECRET as an Authorization bearer token. The explicit
    header fallback also makes this endpoint easy to test from a scheduler.
    """

    permission_classes = (AllowAny,)

    def get(self, request):
        configured_secret = getattr(settings, 'CRON_SECRET', '')
        authorization = request.headers.get('Authorization', '')
        bearer = authorization.removeprefix('Bearer ').strip()
        supplied_secret = request.headers.get('X-Cron-Secret', '').strip() or bearer
        if not configured_secret or not supplied_secret or not secrets.compare_digest(supplied_secret, configured_secret):
            return Response({'detail': 'Unauthorized cron request.'}, status=status.HTTP_401_UNAUTHORIZED)

        output = StringIO()
        call_command('evaluate_sla', stdout=output)
        return Response({'status': 'ok', 'output': output.getvalue().strip()})


INTAKE_STATUSES = (
    Grievance.Status.SUBMITTED,
    Grievance.Status.VALIDATED,
    Grievance.Status.DUPLICATE_CHECKED,
    Grievance.Status.CLASSIFIED,
    Grievance.Status.ROUTED,
    Grievance.Status.REOPENED,
)


class NotificationListView(generics.ListAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = NotificationSerializer

    def get_queryset(self):
        if self.request.user.role == User.Role.DEPARTMENT_ADMIN:
            pending = Grievance.objects.filter(
                status__in=INTAKE_STATUSES,
                department_id__in=department_scope(self.request.user),
            ).only('id', 'public_reference', 'department_id')
            for grievance in pending:
                Notification.objects.get_or_create(
                    recipient=self.request.user,
                    grievance=grievance,
                    notification_type='grievance_submitted',
                    defaults={
                        'message': f'{grievance.public_reference} requires department review.',
                        'is_read': False,
                        'created_at': timezone.now(),
                    },
                )
        return Notification.objects.filter(recipient=self.request.user).select_related('grievance').order_by('-created_at')[:100]


class NotificationReadView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request, pk):
        notification = Notification.objects.filter(pk=pk, recipient=request.user).first()
        if not notification:
            return Response({'detail': 'Notification not found.'}, status=status.HTTP_404_NOT_FOUND)
        notification.is_read = True
        notification.read_at = timezone.now()
        notification.save(update_fields=['is_read', 'read_at'])
        return Response(NotificationSerializer(notification).data)


class NotificationReadAllView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        Notification.objects.filter(recipient=request.user, is_read=False).update(is_read=True, read_at=timezone.now())
        return Response({'updated': True})


class AuditLogListView(generics.ListAPIView):
    permission_classes = (IsSuperAdmin,)
    serializer_class = serializers.Serializer

    def get(self, request, *args, **kwargs):
        rows = AuditLog.objects.select_related('actor').all()[:200]
        return Response([{'id': row.id, 'actor': row.actor.full_name if row.actor else 'System', 'action': row.action, 'entity_type': row.entity_type, 'entity_id': row.entity_id, 'before_data': row.before_data, 'after_data': row.after_data, 'created_at': row.created_at} for row in rows])


class SuperAdminAnalyticsView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        year = int(request.query_params.get('year', timezone.now().year))
        base = Grievance.objects.filter(submitted_at__year=year)
        months = []
        for month in range(1, 13):
            rows = base.filter(submitted_at__month=month)
            resolved = rows.filter(status=Grievance.Status.CLOSED).count()
            months.append({'month': timezone.datetime(year, month, 1).strftime('%b'), 'received': rows.count(), 'resolved': resolved, 'avgDays': 0, 'sla': 0})
        performance = []
        for department in Department.objects.filter(is_active=True).order_by('name'):
            rows = base.filter(department=department)
            received = rows.count()
            resolved = rows.filter(status=Grievance.Status.CLOSED).count()
            performance.append({'id': department.id, 'received': received, 'resolved': resolved, 'avgDays': 0, 'sla': 0})
        categories = list(base.values('category__name').annotate(value=Count('id')).order_by('-value'))
        zones = list(base.values('service_area__zone').annotate(value=Count('id')).order_by('-value'))
        return Response({'year': year, 'monthly': months, 'departmentPerformance': performance, 'categoryDistribution': [{'label': row['category__name'] or 'Uncategorised', 'value': row['value']} for row in categories], 'zoneDistribution': [{'label': row['service_area__zone'] or 'Unassigned', 'value': row['value']} for row in zones]})


class SLAPolicyView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        policies = SLAPolicy.objects.filter(is_active=True).select_related('category', 'department').order_by('category__slug', 'priority')
        rules = [{'id': f'{p.category.slug}-{p.priority}', 'category': p.category.slug, 'label': p.category.name, 'priority': p.priority.title(), 'responseHours': p.response_hours, 'resolutionHours': p.resolution_hours, 'policyId': p.id} for p in policies]
        setting = PlatformSetting.objects.filter(setting_key='sla_escalation').first()
        escalation = setting.setting_value if setting and isinstance(setting.setting_value, dict) else {'warnAtPercent': 75, 'level1AtPercent': 100, 'level2AfterHours': 24, 'level1To': 'Department Admin', 'level2To': 'Deputy Municipal Commissioner'}
        return Response({'rules': rules, 'escalation': escalation})

    def put(self, request):
        rules = request.data.get('rules', [])
        if not isinstance(rules, list):
            return Response({'rules': 'Expected a list of SLA rules.'}, status=status.HTTP_400_BAD_REQUEST)
        updates = []
        for rule in rules:
            if not isinstance(rule, dict):
                return Response({'rules': 'Each SLA rule must be an object.'}, status=status.HTTP_400_BAD_REQUEST)
            policy = SLAPolicy.objects.filter(category__slug=rule.get('category'), priority=str(rule.get('priority', '')).lower(), is_active=True).first()
            if not policy:
                continue
            try:
                response_hours = int(rule.get('responseHours', policy.response_hours))
                resolution_hours = int(rule.get('resolutionHours', policy.resolution_hours))
            except (TypeError, ValueError):
                return Response({'detail': 'SLA targets must be whole numbers of hours.'}, status=status.HTTP_400_BAD_REQUEST)
            if response_hours < 1 or resolution_hours < response_hours:
                return Response({'detail': 'SLA targets are invalid.'}, status=status.HTTP_400_BAD_REQUEST)
            updates.append((policy, response_hours, resolution_hours))

        escalation = request.data.get('escalation')
        if escalation is not None:
            if not isinstance(escalation, dict):
                return Response({'escalation': 'Expected an escalation settings object.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                warn_percent = int(escalation.get('warnAtPercent', 75))
                level1_percent = int(escalation.get('level1AtPercent', 100))
                level2_hours = int(escalation.get('level2AfterHours', 24))
            except (TypeError, ValueError):
                return Response({'escalation': 'Escalation thresholds must be whole numbers.'}, status=status.HTTP_400_BAD_REQUEST)
            if not 1 <= warn_percent < level1_percent <= 1000 or level2_hours < 1:
                return Response({'escalation': 'Escalation thresholds are invalid.'}, status=status.HTTP_400_BAD_REQUEST)
            escalation = {
                'warnAtPercent': warn_percent,
                'level1AtPercent': level1_percent,
                'level2AfterHours': level2_hours,
                'level1To': str(escalation.get('level1To', 'Department Admin')),
                'level2To': str(escalation.get('level2To', 'Deputy Municipal Commissioner')),
            }

        with transaction.atomic():
            for policy, response_hours, resolution_hours in updates:
                policy.response_hours = response_hours
                policy.resolution_hours = resolution_hours
                policy.save(update_fields=['response_hours', 'resolution_hours'])
                EscalationRule.objects.filter(sla_policy=policy, trigger_type='resolution_warning').update(threshold_hours=round(resolution_hours * 0.75))
                EscalationRule.objects.filter(sla_policy=policy, trigger_type='resolution_breach').update(threshold_hours=resolution_hours)
            if escalation is not None:
                PlatformSetting.objects.update_or_create(
                    setting_key='sla_escalation',
                    defaults={'setting_value': escalation, 'updated_by': request.user, 'updated_at': timezone.now()},
                )
            record_audit(request.user, 'sla_config', 'platform', 0, None, {'rules_updated': len(updates), 'escalation': escalation})
        return self.get(request)


class PlatformSettingsView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        rows = PlatformSetting.objects.all().order_by('setting_key')
        settings = {}
        for row in rows:
            if isinstance(row.setting_value, dict):
                settings.update(row.setting_value)
            else:
                settings[row.setting_key] = row.setting_value
        return Response({'settings': settings})

    def put(self, request):
        values = request.data.get('settings', request.data)
        if not isinstance(values, dict):
            return Response({'settings': 'Expected an object of setting keys and JSON values.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        with transaction.atomic():
            for key, value in values.items():
                if not isinstance(key, str) or not key.strip() or len(key) > 100:
                    return Response({'settings': 'Setting keys must be non-empty strings under 100 characters.'}, status=status.HTTP_400_BAD_REQUEST)
                PlatformSetting.objects.update_or_create(
                    setting_key=key.strip(),
                    defaults={'setting_value': value, 'updated_by': request.user, 'updated_at': now},
                )
            record_audit(request.user, 'settings', 'platform', 0, None, {'keys': list(values)})
        return self.get(request)


class AdminDepartmentView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request, pk=None):
        queryset = Department.objects.all().order_by('name')
        if pk is not None:
            queryset = queryset.filter(pk=pk)
        rows = queryset if pk is None else list(queryset)
        if pk is not None and not rows:
            return Response({'detail': 'Department not found.'}, status=status.HTTP_404_NOT_FOUND)
        data = [DepartmentSerializer(row).data for row in rows]
        return Response(data if pk is None else data[0])

    def post(self, request):
        name = str(request.data.get('name', '')).strip()
        code = str(request.data.get('code', '')).strip().upper()
        if len(name) < 3 or not code:
            return Response({'detail': 'Department name and code are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if Department.objects.filter(code=code).exists():
            return Response({'code': 'A department with this code already exists.'}, status=status.HTTP_400_BAD_REQUEST)
        row = Department.objects.create(name=name, code=code, description=str(request.data.get('description', '')).strip() or None, is_active=True, created_at=timezone.now())
        record_audit(request.user, 'department_created', 'department', row.id, None, {'name': row.name, 'code': row.code})
        return Response(DepartmentSerializer(row).data, status=status.HTTP_201_CREATED)

    def patch(self, request, pk):
        row = Department.objects.filter(pk=pk).first()
        if not row:
            return Response({'detail': 'Department not found.'}, status=status.HTTP_404_NOT_FOUND)
        before = {'name': row.name, 'code': row.code, 'description': row.description, 'is_active': row.is_active}
        if 'name' in request.data:
            row.name = str(request.data['name']).strip()
        if 'code' in request.data:
            code = str(request.data['code']).strip().upper()
            if not code or len(code) > 50:
                return Response({'code': 'Department code is required and must be under 50 characters.'}, status=status.HTTP_400_BAD_REQUEST)
            if Department.objects.filter(code=code).exclude(pk=row.pk).exists():
                return Response({'code': 'A department with this code already exists.'}, status=status.HTTP_400_BAD_REQUEST)
            row.code = code
        if 'description' in request.data:
            row.description = str(request.data['description']).strip() or None
        if 'is_active' in request.data:
            row.is_active = bool(request.data['is_active'])
        if len(row.name) < 3:
            return Response({'name': 'Department name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        row.save(update_fields=['name', 'code', 'description', 'is_active'])
        record_audit(request.user, 'department_updated', 'department', row.id, before, {'name': row.name, 'description': row.description, 'is_active': row.is_active})
        return Response(DepartmentSerializer(row).data)


class AdminDepartmentAdminView(APIView):
    permission_classes = (IsSuperAdmin,)

    def post(self, request, pk):
        department = Department.objects.filter(pk=pk, is_active=True).first()
        if not department:
            return Response({'detail': 'Department not found.'}, status=status.HTTP_404_NOT_FOUND)
        admin = User.objects.filter(
            pk=request.data.get('user_id'),
            role=User.Role.DEPARTMENT_ADMIN,
            is_active=True,
        ).first()
        if not admin:
            return Response({'user_id': 'Choose an active department administrator.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        with transaction.atomic():
            UserDepartmentMembership.objects.filter(
                department=department,
                user__role=User.Role.DEPARTMENT_ADMIN,
            ).exclude(user=admin).delete()
            UserDepartmentMembership.objects.filter(user=admin).update(is_primary=False)
            UserDepartmentMembership.objects.update_or_create(
                user=admin,
                department=department,
                defaults={'is_primary': True, 'assigned_at': now},
            )
            record_audit(
                request.user,
                'department_admin_assigned',
                'department',
                department.id,
                None,
                {'department_id': department.id, 'admin_id': admin.id},
            )
        return Response(AdminUsersView.serialize_user(admin))


class AdminServiceAreaView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request, pk=None):
        queryset = ServiceArea.objects.all().order_by('city', 'locality')
        if pk is not None:
            queryset = queryset.filter(pk=pk)
        rows = queryset if pk is None else list(queryset)
        if pk is not None and not rows:
            return Response({'detail': 'Service area not found.'}, status=status.HTTP_404_NOT_FOUND)
        data = [ServiceAreaSerializer(row).data for row in rows]
        return Response(data if pk is None else data[0])

    def post(self, request):
        city = str(request.data.get('city', '')).strip()
        locality = str(request.data.get('locality', '')).strip()
        if not city or not locality:
            return Response({'detail': 'City and locality are required.'}, status=status.HTTP_400_BAD_REQUEST)
        row = ServiceArea.objects.create(city=city, zone=str(request.data.get('zone', '')).strip() or None, ward_code=str(request.data.get('ward_code', '')).strip() or None, ward_name=str(request.data.get('ward_name', '')).strip() or None, locality=locality, is_active=True)
        record_audit(request.user, 'service_area_created', 'service_area', row.id, None, {'city': city, 'locality': locality})
        return Response(ServiceAreaSerializer(row).data, status=status.HTTP_201_CREATED)

    def patch(self, request, pk):
        row = ServiceArea.objects.filter(pk=pk).first()
        if not row:
            return Response({'detail': 'Service area not found.'}, status=status.HTTP_404_NOT_FOUND)
        before = {'city': row.city, 'zone': row.zone, 'ward_code': row.ward_code, 'ward_name': row.ward_name, 'locality': row.locality, 'is_active': row.is_active}
        for field in ('city', 'zone', 'ward_code', 'ward_name', 'locality'):
            if field in request.data:
                setattr(row, field, str(request.data[field]).strip() or None)
        if 'is_active' in request.data:
            row.is_active = bool(request.data['is_active'])
        if not row.city or not row.locality:
            return Response({'detail': 'City and locality are required.'}, status=status.HTTP_400_BAD_REQUEST)
        row.save(update_fields=['city', 'zone', 'ward_code', 'ward_name', 'locality', 'is_active'])
        record_audit(request.user, 'service_area_updated', 'service_area', row.id, before, ServiceAreaSerializer(row).data)
        return Response(ServiceAreaSerializer(row).data)


class AdminCategoryView(APIView):
    permission_classes = (IsSuperAdmin,)

    def get(self, request):
        return Response(CategorySerializer(Category.objects.all().order_by('name'), many=True).data)

    def put(self, request):
        rows = request.data.get('categories', request.data)
        if not isinstance(rows, list):
            return Response({'categories': 'Expected a list of categories.'}, status=status.HTTP_400_BAD_REQUEST)
        saved = []
        with transaction.atomic():
            for item in rows:
                name = str(item.get('name', '')).strip()
                slug = str(item.get('slug', '')).strip().lower()
                if len(name) < 3 or not slug:
                    return Response({'categories': 'Each category needs a name and slug.'}, status=status.HTTP_400_BAD_REQUEST)
                category, _ = Category.objects.update_or_create(
                    slug=slug,
                    defaults={
                        'name': name,
                        'description': str(item.get('description', '')).strip() or None,
                        'is_active': bool(item.get('active', item.get('is_active', True))),
                        'default_department_id': item.get('default_department_id') or None,
                    },
                )
                saved.append(category)
            record_audit(request.user, 'categories_updated', 'platform', 0, None, {'count': len(saved)})
        return Response(CategorySerializer(saved, many=True).data)


class AdminUsersView(APIView):
    permission_classes = (IsSuperAdmin,)
    staff_roles = (User.Role.DEPARTMENT_ADMIN, User.Role.OFFICER, User.Role.FIELD_WORKER)

    @staticmethod
    def serialize_user(user):
        memberships = UserDepartmentMembership.objects.filter(user=user).select_related('department')
        department_ids = list(memberships.values_list('department_id', flat=True))
        department_codes = list(memberships.values_list('department__code', flat=True))
        return {'id': user.id, 'name': user.full_name, 'email': user.email, 'phone': user.phone or '', 'role': user.role, 'departmentIds': department_ids, 'department': department_codes[0].lower() if department_codes else '', 'status': 'active' if user.is_active else 'inactive', 'createdOn': user.created_at, 'lastActive': None}

    def get(self, request):
        return Response([self.serialize_user(user) for user in User.objects.filter(role__in=self.staff_roles).order_by('full_name')])

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        full_name = str(request.data.get('name', request.data.get('full_name', ''))).strip()
        role = str(request.data.get('role', '')).strip()
        password = str(request.data.get('password', ''))
        if not email or not full_name or role not in self.staff_roles:
            return Response({'detail': 'Name, email, and a valid staff role are required.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(password) < 8:
            return Response({'password': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(email=email).exists():
            return Response({'email': 'An account with this email already exists.'}, status=status.HTTP_400_BAD_REQUEST)
        user = User.objects.create_user(email=email, password=password, full_name=full_name, phone=str(request.data.get('phone', '')).strip(), role=role)
        department_ids = request.data.get('department_ids', [])
        if isinstance(department_ids, list):
            for department_id in department_ids:
                department = Department.objects.filter(pk=department_id, is_active=True).first()
                if department:
                    UserDepartmentMembership.objects.create(user=user, department=department, is_primary=not UserDepartmentMembership.objects.filter(user=user).exists(), assigned_at=timezone.now())
        record_audit(request.user, 'user_created', 'user', user.id, None, {'role': user.role, 'email': user.email})
        return Response(self.serialize_user(user), status=status.HTTP_201_CREATED)


class AdminUserDetailView(APIView):
    permission_classes = (IsSuperAdmin,)
    staff_roles = (User.Role.DEPARTMENT_ADMIN, User.Role.OFFICER, User.Role.FIELD_WORKER)

    def patch(self, request, pk):
        user = User.objects.filter(pk=pk, role__in=self.staff_roles).first()
        if not user:
            return Response({'detail': 'Staff account not found.'}, status=status.HTTP_404_NOT_FOUND)
        before = {'full_name': user.full_name, 'email': user.email, 'phone': user.phone, 'role': user.role, 'is_active': user.is_active}
        if 'name' in request.data or 'full_name' in request.data:
            user.full_name = str(request.data.get('name', request.data.get('full_name'))).strip()
        if 'email' in request.data:
            email = str(request.data['email']).strip().lower()
            if User.objects.filter(email=email).exclude(pk=user.pk).exists():
                return Response({'email': 'An account with this email already exists.'}, status=status.HTTP_400_BAD_REQUEST)
            user.email = email
        if 'phone' in request.data:
            user.phone = str(request.data['phone']).strip()
        if 'role' in request.data and str(request.data['role']) in self.staff_roles:
            user.role = str(request.data['role'])
        if 'is_active' in request.data:
            user.is_active = bool(request.data['is_active'])
        if len(user.full_name) < 2:
            return Response({'name': 'Full name is required.'}, status=status.HTTP_400_BAD_REQUEST)
        user.save(update_fields=['full_name', 'email', 'phone', 'role', 'is_active', 'updated_at'])
        if isinstance(request.data.get('department_ids'), list):
            UserDepartmentMembership.objects.filter(user=user).delete()
            for index, department_id in enumerate(request.data['department_ids']):
                department = Department.objects.filter(pk=department_id, is_active=True).first()
                if department:
                    UserDepartmentMembership.objects.create(user=user, department=department, is_primary=index == 0, assigned_at=timezone.now())
        record_audit(request.user, 'user_updated', 'user', user.id, before, {'full_name': user.full_name, 'email': user.email, 'phone': user.phone, 'role': user.role, 'is_active': user.is_active})
        return Response(self._serialize(user))

    @staticmethod
    def _serialize(user):
        return AdminUsersView.serialize_user(user)


class CategoryListView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = CategorySerializer
    queryset = Category.objects.filter(is_active=True).order_by('name')


class DepartmentListView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = DepartmentSerializer
    queryset = Department.objects.filter(is_active=True).order_by('name')


class ServiceAreaListView(generics.ListAPIView):
    permission_classes = (AllowAny,)
    serializer_class = ServiceAreaSerializer
    queryset = ServiceArea.objects.filter(is_active=True).order_by('city', 'locality')


class GrievanceListCreateView(generics.ListCreateAPIView):
    serializer_class = GrievanceSerializer
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def get_permissions(self):
        if self.request.method == 'POST':
            return (IsAuthenticated(), IsCitizen())
        return (IsAuthenticated(),)

    def get_queryset(self):
        return Grievance.objects.filter(citizen=self.request.user).select_related('category', 'department').prefetch_related('events__actor', 'attachments', 'assignments__resolution_submissions__resolutionsubmissionattachment_set__attachment')


class GrievanceDetailView(generics.RetrieveAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = GrievanceSerializer

    def get_queryset(self):
        return Grievance.objects.filter(citizen=self.request.user).select_related('category', 'department').prefetch_related('events__actor', 'attachments', 'assignments__resolution_submissions__resolutionsubmissionattachment_set__attachment')


class CitizenVerificationView(APIView):
    permission_classes = (IsCitizen,)

    def post(self, request, pk, action):
        grievance = Grievance.objects.filter(pk=pk, citizen=request.user).first()
        if not grievance:
            return Response({'detail': 'Grievance not found.'}, status=status.HTTP_404_NOT_FOUND)
        now = timezone.now()
        old_status = grievance.status
        if action == 'confirm':
            if grievance.status != Grievance.Status.AWAITING_CITIZEN:
                return Response({'detail': 'This grievance is not awaiting citizen verification.'}, status=status.HTTP_400_BAD_REQUEST)
            grievance.status = Grievance.Status.CLOSED
            grievance.closed_at = now
            note = 'Citizen confirmed the resolution. Grievance closed.'
        elif action == 'reopen':
            remarks = str(request.data.get('remarks', '')).strip()
            if grievance.status != Grievance.Status.AWAITING_CITIZEN:
                return Response({'detail': 'Only a grievance awaiting verification can be reopened.'}, status=status.HTTP_400_BAD_REQUEST)
            if len(remarks) < 15:
                return Response({'remarks': 'Describe what is still wrong in at least 15 characters.'}, status=status.HTTP_400_BAD_REQUEST)
            grievance.status = Grievance.Status.REOPENED
            note = f'Citizen reopened the grievance: {remarks}'
        elif action == 'feedback':
            if grievance.status != Grievance.Status.CLOSED:
                return Response({'detail': 'Feedback is available after closure.'}, status=status.HTTP_400_BAD_REQUEST)
            try:
                rating = int(request.data.get('rating'))
            except (TypeError, ValueError):
                rating = 0
            if rating < 1 or rating > 5:
                return Response({'rating': 'Choose a rating from 1 to 5.'}, status=status.HTTP_400_BAD_REQUEST)
            feedback, _ = CitizenFeedback.objects.update_or_create(grievance=grievance, defaults={'citizen': request.user, 'rating': rating, 'comment': str(request.data.get('comment', '')).strip() or None, 'created_at': now})
            record_audit(request.user, 'citizen_feedback', 'grievance', grievance.id, None, {'rating': rating})
            assignment = grievance.assignments.filter(is_current=True).select_related('officer').first()
            if assignment and assignment.officer:
                notify(assignment.officer, grievance, 'citizen_feedback', f'New citizen feedback was submitted for {grievance.public_reference}.')
            return Response({'rating': feedback.rating, 'comment': feedback.comment or '', 'created_at': feedback.created_at})
        else:
            return Response({'detail': 'Unknown citizen action.'}, status=status.HTTP_400_BAD_REQUEST)
        grievance.updated_at = now
        grievance.save(update_fields=['status', 'closed_at', 'updated_at'])
        GrievanceEvent.objects.create(grievance=grievance, actor=request.user, event_type=f'citizen_{action}', from_status=old_status, to_status=grievance.status, note=note, created_at=now)
        record_audit(request.user, f'citizen_{action}', 'grievance', grievance.id, {'status': old_status}, {'status': grievance.status})
        assignment = grievance.assignments.filter(is_current=True).select_related('officer').first()
        if assignment and assignment.officer:
            notify(assignment.officer, grievance, f'citizen_{action}', note)
        return Response(GrievanceSerializer(grievance, context={'request': request}).data)


class StaffDirectoryView(APIView):
    permission_classes = (IsDepartmentAdmin | IsOfficer,)

    def get(self, request):
        roles = (User.Role.FIELD_WORKER,) if request.user.role == User.Role.OFFICER else (User.Role.OFFICER, User.Role.FIELD_WORKER)
        users = User.objects.filter(role__in=roles, is_active=True).order_by('full_name')
        return Response(UserSummarySerializer(users, many=True).data)


class AdminGrievanceListView(generics.ListAPIView):
    permission_classes = (IsDepartmentAdmin,)
    serializer_class = StaffGrievanceSerializer

    def get_queryset(self):
        intake = Q(status__in=INTAKE_STATUSES)
        scoped = Q(department_id__in=department_scope(self.request.user))
        return Grievance.objects.filter(intake | scoped).select_related('category', 'department', 'citizen').prefetch_related('events__actor', 'attachments', 'assignments__department', 'assignments__officer', 'assignments__field_worker').order_by('-submitted_at')


class AdminGrievanceDetailView(generics.RetrieveAPIView):
    permission_classes = (IsDepartmentAdmin,)
    serializer_class = StaffGrievanceSerializer

    def get_queryset(self):
        intake = Q(status__in=INTAKE_STATUSES)
        scoped = Q(department_id__in=department_scope(self.request.user))
        return Grievance.objects.filter(intake | scoped).select_related('category', 'department', 'citizen').prefetch_related('events__actor', 'attachments', 'assignments__department', 'assignments__officer', 'assignments__field_worker')


class AdminReviewView(APIView):
    permission_classes = (IsDepartmentAdmin,)

    def post(self, request, pk):
        try:
            grievance = Grievance.objects.select_related('category', 'department').get(pk=pk)
        except Grievance.DoesNotExist:
            return Response({'detail': 'Grievance not found.'}, status=status.HTTP_404_NOT_FOUND)
        if grievance.status not in INTAKE_STATUSES and not Department.objects.filter(pk=grievance.department_id, id__in=department_scope(request.user)).exists():
            return Response({'detail': 'This grievance is outside your department scope.'}, status=status.HTTP_403_FORBIDDEN)
        if grievance.status not in (Grievance.Status.SUBMITTED, Grievance.Status.VALIDATED, Grievance.Status.DUPLICATE_CHECKED, Grievance.Status.CLASSIFIED, Grievance.Status.ROUTED, Grievance.Status.REOPENED):
            return Response({'detail': 'This grievance is not awaiting department review.'}, status=status.HTTP_400_BAD_REQUEST)
        action = request.data.get('action', 'approve')
        now = timezone.now()
        old_status = grievance.status
        if action == 'reject':
            reason = str(request.data.get('reason', '')).strip()
            if len(reason) < 10:
                return Response({'reason': 'Provide at least 10 characters.'}, status=status.HTTP_400_BAD_REQUEST)
            grievance.status = Grievance.Status.REJECTED
            note = f'Rejected: {reason}'
        else:
            category = Category.objects.filter(slug=request.data.get('category'), is_active=True).first()
            department_query = Department.objects.filter(is_active=True)
            if grievance.status not in INTAKE_STATUSES:
                department_query = department_query.filter(id__in=department_scope(request.user))
            department = department_query.filter(pk=request.data.get('department_id')).first()
            if not category or not department:
                return Response({'detail': 'Valid category and department are required.'}, status=status.HTTP_400_BAD_REQUEST)
            priority = request.data.get('priority', grievance.system_priority).lower()
            if priority not in dict(Grievance.Priority.choices):
                return Response({'priority': 'Invalid priority.'}, status=status.HTTP_400_BAD_REQUEST)
            grievance.category = category
            grievance.department = department
            grievance.system_priority = priority
            grievance.status = Grievance.Status.UNDER_REVIEW
            note = f'Approved as {priority} priority for {department.name}.'
        with transaction.atomic():
            grievance.updated_at = now
            grievance.save(update_fields=['category', 'department', 'system_priority', 'status', 'updated_at'])
            GrievanceEvent.objects.create(grievance=grievance, actor=request.user, event_type='admin_review', from_status=old_status, to_status=grievance.status, note=note, created_at=now)
            record_audit(request.user, 'admin_review', 'grievance', grievance.id, {'status': old_status}, {'status': grievance.status})
            if action == 'reject':
                notify(grievance.citizen, grievance, 'grievance_rejected', note)
            else:
                notify(grievance.citizen, grievance, 'grievance_approved', note)
        return Response(StaffGrievanceSerializer(grievance, context={'request': request}).data)


class AdminAssignmentView(APIView):
    permission_classes = (IsDepartmentAdmin,)

    def post(self, request, pk):
        try:
            grievance = Grievance.objects.get(pk=pk)
        except Grievance.DoesNotExist:
            return Response({'detail': 'Grievance not found.'}, status=status.HTTP_404_NOT_FOUND)
        if grievance.status not in (Grievance.Status.UNDER_REVIEW, Grievance.Status.ASSIGNED, Grievance.Status.IN_PROGRESS, Grievance.Status.REWORK_REQUIRED):
            return Response({'detail': 'This grievance is not ready for assignment or reassignment.'}, status=status.HTTP_400_BAD_REQUEST)
        department_query = Department.objects.filter(is_active=True)
        if grievance.status != Grievance.Status.UNDER_REVIEW:
            department_query = department_query.filter(id__in=department_scope(request.user))
        department = department_query.filter(pk=request.data.get('department_id')).first()
        officer = User.objects.filter(pk=request.data.get('officer_id'), role=User.Role.OFFICER, is_active=True).first()
        worker = User.objects.filter(pk=request.data.get('field_worker_id'), role=User.Role.FIELD_WORKER, is_active=True).first()
        if not department or not officer or not worker:
            return Response({'detail': 'Valid department, officer, and field worker are required.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        with transaction.atomic():
            Assignment.objects.filter(grievance=grievance, is_current=True).update(is_current=False, ended_at=now)
            assignment = Assignment.objects.create(grievance=grievance, department=department, officer=officer, field_worker=worker, assigned_by=request.user, assigned_at=now, notes=str(request.data.get('notes', '')).strip() or None, is_current=True)
            old_status = grievance.status
            grievance.department = department
            grievance.status = Grievance.Status.ASSIGNED
            grievance.updated_at = now
            grievance.save(update_fields=['department', 'status', 'updated_at'])
            GrievanceEvent.objects.create(grievance=grievance, actor=request.user, event_type='assignment_created', from_status=old_status, to_status=grievance.status, note=f'Assigned to {officer.full_name}; field worker {worker.full_name}.', created_at=now)
            record_audit(request.user, 'assignment_created', 'assignment', assignment.id, None, {'grievance_id': grievance.id, 'officer_id': officer.id, 'field_worker_id': worker.id})
            notify(officer, grievance, 'assignment_created', f'{grievance.public_reference} was assigned to you.')
            notify(worker, grievance, 'assignment_created', f'{grievance.public_reference} was assigned to you.')
        return Response({'assignment': assignment.id, 'grievance': StaffGrievanceSerializer(grievance, context={'request': request}).data}, status=status.HTTP_201_CREATED)


class OfficerGrievanceListView(generics.ListAPIView):
    permission_classes = (IsOfficer,)
    serializer_class = StaffGrievanceSerializer

    def get_queryset(self):
        return Grievance.objects.filter(assignments__officer=self.request.user, assignments__is_current=True).select_related('category', 'department', 'citizen').prefetch_related('events__actor', 'attachments', 'assignments__department', 'assignments__officer', 'assignments__field_worker', 'assignments__resolution_submissions__resolutionsubmissionattachment_set__attachment').distinct().order_by('-submitted_at')


class OfficerVerificationView(APIView):
    permission_classes = (IsOfficer,)

    def post(self, request, pk, action):
        assignment = Assignment.objects.filter(pk=pk, officer=request.user, is_current=True).select_related('grievance').first()
        if not assignment:
            return Response({'detail': 'Assigned grievance not found.'}, status=status.HTTP_404_NOT_FOUND)
        submission = assignment.resolution_submissions.order_by('-submission_number').first()
        if not submission or assignment.grievance.status != Grievance.Status.EVIDENCE_SUBMITTED:
            return Response({'detail': 'No resolution evidence is awaiting verification.'}, status=status.HTTP_400_BAD_REQUEST)
        remarks = str(request.data.get('remarks', '')).strip()
        if action == 'rework' and len(remarks) < 10:
            return Response({'remarks': 'Explain what needs to be corrected in at least 10 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        old_status = assignment.grievance.status
        if action == 'approve':
            submission.status = ResolutionSubmission.Status.VERIFIED
            assignment.grievance.status = Grievance.Status.AWAITING_CITIZEN
            note = 'Officer approved the resolution evidence. Citizen verification requested.'
        elif action == 'rework':
            submission.status = ResolutionSubmission.Status.REWORK_REQUIRED
            assignment.grievance.status = Grievance.Status.REWORK_REQUIRED
            note = f'Rework requested: {remarks}'
        else:
            return Response({'detail': 'Unknown verification action.'}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            submission.remarks = f'{submission.remarks or ""}\nOfficer: {remarks}'.strip() if remarks else submission.remarks
            submission.save(update_fields=['status', 'remarks'])
            assignment.grievance.updated_at = now
            assignment.grievance.save(update_fields=['status', 'updated_at'])
            GrievanceEvent.objects.create(grievance=assignment.grievance, actor=request.user, event_type=f'evidence_{action}', from_status=old_status, to_status=assignment.grievance.status, note=note, created_at=now)
            record_audit(request.user, f'evidence_{action}', 'resolution_submission', submission.id, {'status': old_status}, {'status': assignment.grievance.status})
            notify(assignment.grievance.citizen, assignment.grievance, f'evidence_{action}', note)
        grievance = Grievance.objects.select_related('category', 'department', 'citizen').prefetch_related('events__actor', 'attachments', 'assignments__department', 'assignments__officer', 'assignments__field_worker', 'assignments__resolution_submissions__resolutionsubmissionattachment_set__attachment').get(pk=assignment.grievance_id)
        return Response(StaffGrievanceSerializer(grievance, context={'request': request}).data)


class OfficerWorkerReassignmentView(APIView):
    permission_classes = (IsOfficer,)

    def post(self, request, pk):
        assignment = Assignment.objects.filter(pk=pk, officer=request.user, is_current=True).select_related('grievance', 'department', 'field_worker').first()
        if not assignment:
            return Response({'detail': 'Assigned grievance not found.'}, status=status.HTTP_404_NOT_FOUND)
        if assignment.grievance.status not in (Grievance.Status.ASSIGNED, Grievance.Status.IN_PROGRESS, Grievance.Status.REWORK_REQUIRED):
            return Response({'detail': 'The field worker cannot be changed at this stage.'}, status=status.HTTP_400_BAD_REQUEST)
        worker = User.objects.filter(pk=request.data.get('field_worker_id'), role=User.Role.FIELD_WORKER, is_active=True).first()
        if not worker:
            return Response({'field_worker_id': 'Choose an active field worker.'}, status=status.HTTP_400_BAD_REQUEST)
        if worker.pk == assignment.field_worker_id:
            return Response({'field_worker_id': 'Choose a different field worker.'}, status=status.HTTP_400_BAD_REQUEST)
        reason = str(request.data.get('notes', '')).strip()
        if len(reason) < 5:
            return Response({'notes': 'Provide a reassignment reason of at least 5 characters.'}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        grievance = assignment.grievance
        old_status = grievance.status
        previous_worker = assignment.field_worker
        with transaction.atomic():
            assignment.is_current = False
            assignment.ended_at = now
            assignment.notes = f'{assignment.notes or ""}\nReassigned: {reason}'.strip()
            assignment.save(update_fields=['is_current', 'ended_at', 'notes'])
            replacement = Assignment.objects.create(
                grievance=grievance,
                department=assignment.department,
                officer=request.user,
                field_worker=worker,
                assigned_by=request.user,
                service_area=assignment.service_area,
                assigned_at=now,
                notes=f'Reassigned: {reason}',
                is_current=True,
            )
            grievance.status = Grievance.Status.ASSIGNED
            grievance.updated_at = now
            grievance.save(update_fields=['status', 'updated_at'])
            GrievanceEvent.objects.create(
                grievance=grievance,
                actor=request.user,
                event_type='worker_reassigned',
                from_status=old_status,
                to_status=grievance.status,
                note=f'Field worker reassigned from {previous_worker.full_name} to {worker.full_name}: {reason}',
                created_at=now,
            )
            notify(previous_worker, grievance, 'assignment_reassigned', f'You were removed from {grievance.public_reference}. Reason: {reason}')
            notify(worker, grievance, 'assignment_created', f'{grievance.public_reference} was assigned to you.')
            record_audit(request.user, 'worker_reassigned', 'assignment', replacement.id, {'previous_assignment_id': assignment.id, 'previous_worker_id': previous_worker.id}, {'assignment_id': replacement.id, 'worker_id': worker.id, 'reason': reason})
        grievance = Grievance.objects.select_related('category', 'department', 'citizen').prefetch_related('events__actor', 'attachments', 'assignments__department', 'assignments__officer', 'assignments__field_worker', 'assignments__resolution_submissions__resolutionsubmissionattachment_set__attachment').get(pk=grievance.pk)
        return Response(StaffGrievanceSerializer(grievance, context={'request': request}).data)


class WorkerTaskMixin:
    def task_queryset(self, request):
        return Assignment.objects.filter(field_worker=request.user, is_current=True).select_related('grievance', 'grievance__category', 'department', 'officer').prefetch_related('grievance__attachments', 'grievance__events__actor', 'task_updates', 'resolution_submissions')

    def get_task(self, request, pk):
        return self.task_queryset(request).get(pk=pk)

    def task_response(self, request, assignment, http_status=status.HTTP_200_OK):
        return Response(WorkerTaskSerializer(assignment, context={'request': request}).data, status=http_status)


class WorkerTaskListView(WorkerTaskMixin, generics.ListAPIView):
    permission_classes = (IsFieldWorker,)
    serializer_class = WorkerTaskSerializer

    def get_queryset(self):
        return self.task_queryset(self.request)


class WorkerTaskDetailView(WorkerTaskMixin, APIView):
    permission_classes = (IsFieldWorker,)

    def get(self, request, pk):
        try:
            return self.task_response(request, self.get_task(request, pk))
        except Assignment.DoesNotExist:
            return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)


class WorkerTaskActionView(WorkerTaskMixin, APIView):
    permission_classes = (IsFieldWorker,)

    def post(self, request, pk, action):
        try:
            assignment = self.get_task(request, pk)
        except Assignment.DoesNotExist:
            return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)
        now = timezone.now()
        grievance = assignment.grievance
        old_status = grievance.status
        note = None
        if action == 'accept':
            if assignment.accepted_at or grievance.status != Grievance.Status.ASSIGNED:
                return Response({'detail': 'This task cannot be accepted now.'}, status=status.HTTP_400_BAD_REQUEST)
            assignment.accepted_at = now
            assignment.save(update_fields=['accepted_at'])
            note = 'Field worker accepted the assignment.'
        elif action == 'decline':
            reason = str(request.data.get('reason', '')).strip()
            if len(reason) < 5:
                return Response({'reason': 'A decline reason is required.'}, status=status.HTTP_400_BAD_REQUEST)
            assignment.is_current = False
            assignment.ended_at = now
            assignment.notes = f'{assignment.notes or ""}\nDeclined: {reason}'.strip()
            assignment.save(update_fields=['is_current', 'ended_at', 'notes'])
            grievance.status = Grievance.Status.ROUTED
            note = f'Assignment declined: {reason}'
        elif action == 'start' or action == 'resume':
            if not assignment.accepted_at:
                return Response({'detail': 'Accept the assignment before starting work.'}, status=status.HTTP_400_BAD_REQUEST)
            allowed_status = Grievance.Status.ASSIGNED if action == 'start' else Grievance.Status.REWORK_REQUIRED
            if grievance.status != allowed_status:
                return Response({'detail': f'This task cannot be {action}ed from its current status.'}, status=status.HTTP_400_BAD_REQUEST)
            grievance.status = Grievance.Status.IN_PROGRESS
            note = 'Work started on site.' if action == 'start' else 'Work resumed after rework request.'
        else:
            return Response({'detail': 'Unknown task action.'}, status=status.HTTP_400_BAD_REQUEST)
        with transaction.atomic():
            if grievance.status != old_status:
                grievance.updated_at = now
                grievance.save(update_fields=['status', 'updated_at'])
            GrievanceEvent.objects.create(grievance=grievance, actor=request.user, event_type=f'worker_{action}', from_status=old_status, to_status=grievance.status, note=note, created_at=now)
            record_audit(request.user, f'worker_{action}', 'assignment', assignment.id, {'status': old_status}, {'status': grievance.status})
            if assignment.officer:
                notify(assignment.officer, grievance, f'worker_{action}', f'{grievance.public_reference}: {note}')
        if action == 'decline':
            return Response({'detail': 'Assignment declined.'})
        return self.task_response(request, assignment)


class WorkerProgressView(WorkerTaskMixin, APIView):
    permission_classes = (IsFieldWorker,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def post(self, request, pk):
        try:
            assignment = self.get_task(request, pk)
        except Assignment.DoesNotExist:
            return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)
        if assignment.grievance.status != Grievance.Status.IN_PROGRESS:
            return Response({'detail': 'Progress can only be added while work is in progress.'}, status=status.HTTP_400_BAD_REQUEST)
        note = str(request.data.get('note', '')).strip()
        update_type = str(request.data.get('update_type', 'progress')).strip()
        if len(note) < 5:
            return Response({'note': 'Write at least 5 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        with transaction.atomic():
            FieldTaskUpdate.objects.create(assignment=assignment, worker=request.user, update_type=update_type, note=note, created_at=now)
            for uploaded_file in request.FILES.getlist('photos'):
                stored_path = default_storage.save(f'grievances/{assignment.grievance.public_reference}/progress/{uploaded_file.name}', uploaded_file)
                GrievanceAttachment.objects.create(grievance=assignment.grievance, uploaded_by=request.user, file_path=stored_path, file_type=uploaded_file.content_type, caption=f'Progress: {update_type}', created_at=now)
            GrievanceEvent.objects.create(grievance=assignment.grievance, actor=request.user, event_type='worker_progress', to_status=assignment.grievance.status, note=note, created_at=now)
            record_audit(request.user, 'worker_progress', 'assignment', assignment.id, None, {'note': note})
            if assignment.officer:
                notify(assignment.officer, assignment.grievance, 'worker_progress', f'Progress update received for {assignment.grievance.public_reference}.')
        return self.task_response(request, self.get_task(request, pk))


class WorkerResolutionView(WorkerTaskMixin, APIView):
    permission_classes = (IsFieldWorker,)
    parser_classes = (MultiPartParser, FormParser, JSONParser)

    def post(self, request, pk):
        try:
            assignment = self.get_task(request, pk)
        except Assignment.DoesNotExist:
            return Response({'detail': 'Task not found.'}, status=status.HTTP_404_NOT_FOUND)
        if assignment.grievance.status != Grievance.Status.IN_PROGRESS:
            return Response({'detail': 'Start or resume work before submitting evidence.'}, status=status.HTTP_400_BAD_REQUEST)
        work = str(request.data.get('work_performed', '')).strip()
        resolution = str(request.data.get('resolution_summary', '')).strip()
        completion_date = request.data.get('completion_date') or None
        if len(work) < 10 or len(resolution) < 10 or not request.FILES.getlist('after_photos') or not completion_date:
            return Response({'detail': 'Work, resolution, completion date, and at least one after photograph are required.'}, status=status.HTTP_400_BAD_REQUEST)
        now = timezone.now()
        number = ResolutionSubmission.objects.filter(assignment=assignment).count() + 1
        with transaction.atomic():
            submission = ResolutionSubmission.objects.create(assignment=assignment, submitted_by=request.user, work_performed=work, resolution_summary=resolution, materials_used=str(request.data.get('materials_used', '')).strip() or None, completion_date=completion_date, remarks=str(request.data.get('remarks', '')).strip() or None, submission_number=number, status=ResolutionSubmission.Status.SUBMITTED, submitted_at=now)
            for kind, field in (('before', 'inspection_photos'), ('after', 'after_photos')):
                for uploaded_file in request.FILES.getlist(field):
                    try:
                        stored_path = default_storage.save(f'grievances/{assignment.grievance.public_reference}/resolution/{uploaded_file.name}', uploaded_file)
                    except Exception:
                        logger.exception('Resolution evidence storage failed for grievance %s', assignment.grievance.public_reference)
                        raise
                    attachment = GrievanceAttachment.objects.create(grievance=assignment.grievance, uploaded_by=request.user, file_path=stored_path, file_type=uploaded_file.content_type, caption=f'{kind} resolution evidence', created_at=now)
                    ResolutionSubmissionAttachment.objects.create(submission=submission, attachment=attachment, evidence_kind=kind)
            grievance = assignment.grievance
            grievance.status = Grievance.Status.EVIDENCE_SUBMITTED
            grievance.updated_at = now
            grievance.save(update_fields=['status', 'updated_at'])
            GrievanceEvent.objects.create(grievance=grievance, actor=request.user, event_type='resolution_submitted', from_status=Grievance.Status.IN_PROGRESS, to_status=grievance.status, note=f'Resolution evidence submitted (submission {number}).', created_at=now)
            record_audit(request.user, 'resolution_submitted', 'resolution_submission', submission.id, {'status': Grievance.Status.IN_PROGRESS}, {'status': grievance.status})
            if assignment.officer:
                notify(assignment.officer, grievance, 'resolution_submitted', f'Resolution evidence for {grievance.public_reference} is ready for verification.')
        return self.task_response(request, self.get_task(request, pk), status.HTTP_201_CREATED)
