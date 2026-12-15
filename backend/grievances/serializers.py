from rest_framework import serializers
from django.core.files.storage import default_storage
from django.db import transaction
from datetime import timedelta
from django.utils import timezone

from .models import Assignment, Category, CitizenFeedback, Department, FieldTaskUpdate, Grievance, GrievanceAttachment, GrievanceEvent, Notification, ResolutionSubmission, ServiceArea, SLAPolicy, UserDepartmentMembership
from .notification_email import send_notification_email
from users.models import User


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ('id', 'name', 'slug', 'description', 'default_department_id', 'is_active')
        read_only_fields = ('id',)


class DepartmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Department
        fields = ('id', 'name', 'code', 'description', 'is_active', 'created_at')
        read_only_fields = ('id', 'is_active', 'created_at')


class ServiceAreaSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceArea
        fields = ('id', 'city', 'zone', 'ward_code', 'ward_name', 'locality', 'is_active')
        read_only_fields = ('id', 'is_active')


class GrievanceEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source='actor.full_name', read_only=True)

    class Meta:
        model = GrievanceEvent
        fields = ('id', 'event_type', 'from_status', 'to_status', 'note', 'actor_name', 'created_at')


class GrievanceAttachmentSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = GrievanceAttachment
        fields = ('id', 'file_type', 'caption', 'url', 'created_at')

    def get_url(self, obj):
        request = self.context.get('request')
        url = default_storage.url(obj.file_path)
        if request and url.startswith('/'):
            return request.build_absolute_uri(url)
        return url


class GrievanceSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field='slug', queryset=Category.objects.filter(is_active=True))
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    events = GrievanceEventSerializer(many=True, read_only=True)
    attachments = GrievanceAttachmentSerializer(many=True, read_only=True)
    latest_resolution = serializers.SerializerMethodField()
    feedback = serializers.SerializerMethodField()
    uploaded_attachments = serializers.ListField(
        child=serializers.FileField(), write_only=True, required=False,
    )

    class Meta:
        model = Grievance
        fields = (
            'id', 'public_reference', 'title', 'description', 'category', 'category_name',
            'department_name', 'city', 'locality', 'address', 'latitude', 'longitude',
            'citizen_urgency', 'system_priority', 'status', 'submitted_at', 'updated_at',
            'closed_at', 'events', 'attachments', 'latest_resolution', 'feedback', 'uploaded_attachments',
        )
        read_only_fields = (
            'id', 'public_reference', 'department_name', 'category_name', 'system_priority',
            'status', 'submitted_at', 'updated_at', 'closed_at', 'events', 'attachments',
            'latest_resolution', 'feedback',
        )

    def validate_citizen_urgency(self, value):
        return value.lower()

    def to_internal_value(self, data):
        normalized = data.copy()
        if normalized.get('citizen_urgency'):
            normalized['citizen_urgency'] = str(normalized['citizen_urgency']).lower()
        return super().to_internal_value(normalized)

    def create(self, validated_data):
        import secrets

        request = self.context['request']
        uploaded_files = validated_data.pop('uploaded_attachments', [])
        category = validated_data['category']
        now = timezone.now()
        year = now.year
        with transaction.atomic():
            for _ in range(10):
                reference = f'UA-{year}-{secrets.randbelow(100000):05d}'
                if not Grievance.objects.filter(public_reference=reference).exists():
                    break
            else:
                raise serializers.ValidationError({'public_reference': 'Could not generate a unique reference.'})

            grievance = Grievance.objects.create(
                citizen=request.user,
                public_reference=reference,
                department=category.default_department,
                submitted_at=now,
                updated_at=now,
                **validated_data,
            )
            GrievanceEvent.objects.create(
                grievance=grievance,
                actor=request.user,
                event_type='grievance_submitted',
                to_status=grievance.status,
                note='Grievance submitted by citizen.',
                created_at=now,
            )
            if grievance.department_id:
                admin_ids = list(UserDepartmentMembership.objects.filter(
                    department_id=grievance.department_id,
                    user__role='department_admin',
                    user__is_active=True,
                ).values_list('user_id', flat=True))
                Notification.objects.bulk_create([
                    Notification(
                        recipient_id=admin_id,
                        grievance=grievance,
                        notification_type='grievance_submitted',
                        message=f'{grievance.public_reference} requires department review.',
                        is_read=False,
                        created_at=now,
                    )
                    for admin_id in admin_ids
                ])
                for admin in User.objects.filter(pk__in=admin_ids):
                    transaction.on_commit(
                        lambda admin=admin: send_notification_email(
                            admin,
                            grievance,
                            'grievance_submitted',
                            f'{grievance.public_reference} requires department review.',
                        )
                    )
            for uploaded_file in uploaded_files:
                stored_path = default_storage.save(
                    f'grievances/{reference}/{uploaded_file.name}', uploaded_file,
                )
                GrievanceAttachment.objects.create(
                    grievance=grievance,
                    uploaded_by=request.user,
                    file_path=stored_path,
                    file_type=uploaded_file.content_type,
                    created_at=now,
                )
        return grievance

    def get_latest_resolution(self, obj):
        assignment = obj.assignments.filter(is_current=True).first()
        if not assignment:
            return None
        submission = assignment.resolution_submissions.order_by('-submission_number').first()
        if not submission:
            return None
        before_images, after_images = [], []
        for link in submission.resolutionsubmissionattachment_set.select_related('attachment').all():
            url = GrievanceAttachmentSerializer(link.attachment, context=self.context).data['url']
            (after_images if link.evidence_kind == 'after' else before_images).append(url)
        return {'date': submission.submitted_at, 'notes': submission.resolution_summary, 'beforeImages': before_images, 'afterImages': after_images, 'workPerformed': submission.work_performed, 'materials': submission.materials_used, 'remarks': submission.remarks}

    def get_feedback(self, obj):
        try:
            feedback = obj.citizen_feedback
        except CitizenFeedback.DoesNotExist:
            feedback = None
        if not feedback:
            return None
        return {'rating': feedback.rating, 'comment': feedback.comment or '', 'created_at': feedback.created_at}


class UserSummarySerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name = serializers.CharField(source='full_name')
    email = serializers.EmailField()
    role = serializers.CharField()


class NotificationSerializer(serializers.ModelSerializer):
    grievance_reference = serializers.CharField(source='grievance.public_reference', read_only=True)

    class Meta:
        model = Notification
        fields = ('id', 'notification_type', 'message', 'is_read', 'created_at', 'read_at', 'grievance_reference', 'grievance_id')


class AssignmentSerializer(serializers.ModelSerializer):
    officer_name = serializers.CharField(source='officer.full_name', read_only=True)
    worker_name = serializers.CharField(source='field_worker.full_name', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = Assignment
        fields = ('id', 'department', 'department_name', 'officer', 'officer_name', 'field_worker', 'worker_name', 'service_area', 'assigned_at', 'accepted_at', 'ended_at', 'notes', 'is_current')


class StaffGrievanceSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField(slug_field='slug', read_only=True)
    category_name = serializers.CharField(source='category.name', read_only=True)
    department_name = serializers.CharField(source='department.name', read_only=True)
    citizen_name = serializers.CharField(source='citizen.full_name', read_only=True)
    citizen_email = serializers.CharField(source='citizen.email', read_only=True)
    current_assignment = serializers.SerializerMethodField()
    latest_resolution = serializers.SerializerMethodField()
    events = GrievanceEventSerializer(many=True, read_only=True)
    attachments = GrievanceAttachmentSerializer(many=True, read_only=True)

    class Meta:
        model = Grievance
        fields = ('id', 'public_reference', 'title', 'description', 'category', 'category_name', 'department_name', 'city', 'locality', 'address', 'latitude', 'longitude', 'citizen_urgency', 'system_priority', 'status', 'submitted_at', 'updated_at', 'closed_at', 'citizen_name', 'citizen_email', 'current_assignment', 'latest_resolution', 'events', 'attachments')

    def get_current_assignment(self, obj):
        assignment = next((item for item in obj.assignments.all() if item.is_current), None)
        return AssignmentSerializer(assignment, context=self.context).data if assignment else None

    def get_latest_resolution(self, obj):
        assignment = next((item for item in obj.assignments.all() if item.is_current), None)
        if not assignment:
            return None
        submission = assignment.resolution_submissions.order_by('-submission_number').first()
        if not submission:
            return None
        before_images, after_images = [], []
        for link in submission.resolutionsubmissionattachment_set.select_related('attachment').all():
            image = GrievanceAttachmentSerializer(link.attachment, context=self.context).data.get('url')
            (after_images if link.evidence_kind == 'after' else before_images).append(image)
        return {'date': submission.submitted_at, 'notes': submission.resolution_summary, 'beforeImages': before_images, 'afterImages': after_images, 'workPerformed': submission.work_performed, 'materials': submission.materials_used, 'remarks': submission.remarks}


class WorkerTaskSerializer(serializers.ModelSerializer):
    assignment_id = serializers.IntegerField(source='id')
    grievance_id = serializers.CharField(source='grievance.public_reference')
    title = serializers.CharField(source='grievance.title')
    description = serializers.CharField(source='grievance.description')
    category = serializers.CharField(source='grievance.category.slug')
    priority = serializers.CharField(source='grievance.system_priority')
    locality = serializers.CharField(source='grievance.locality')
    address = serializers.CharField(source='grievance.address')
    department = serializers.CharField(source='department.name')
    officer = serializers.CharField(source='officer.full_name')
    assigned_on = serializers.DateTimeField(source='assigned_at')
    deadline = serializers.SerializerMethodField()
    sla_hours = serializers.SerializerMethodField()
    status = serializers.SerializerMethodField()
    started_on = serializers.SerializerMethodField()
    progress = serializers.SerializerMethodField()
    submissions = serializers.SerializerMethodField()
    history = serializers.SerializerMethodField()
    citizen_photos = GrievanceAttachmentSerializer(source='grievance.attachments', many=True, read_only=True)

    class Meta:
        model = Assignment
        fields = ('assignment_id', 'grievance_id', 'title', 'description', 'category', 'priority', 'locality', 'address', 'department', 'officer', 'assigned_on', 'deadline', 'sla_hours', 'accepted_at', 'started_on', 'status', 'progress', 'submissions', 'history', 'citizen_photos', 'notes')

    def get_deadline(self, obj):
        return obj.assigned_at + timedelta(hours=self.get_sla_hours(obj))

    def get_sla_hours(self, obj):
        hours = SLAPolicy.objects.filter(
            category=obj.grievance.category,
            department=obj.department,
            priority=obj.grievance.system_priority,
            is_active=True,
        ).values_list('resolution_hours', flat=True).first()
        return hours or 48

    def get_status(self, obj):
        status = obj.grievance.status
        if status == Grievance.Status.ASSIGNED:
            return 'new_assignment' if not obj.accepted_at else 'accepted'
        return {
            Grievance.Status.IN_PROGRESS: 'in_progress',
            Grievance.Status.EVIDENCE_SUBMITTED: 'submitted_for_verification',
            Grievance.Status.REWORK_REQUIRED: 'rework_required',
            Grievance.Status.OFFICER_VERIFIED: 'verified',
            Grievance.Status.AWAITING_CITIZEN: 'verified',
            Grievance.Status.CLOSED: 'verified',
        }.get(status, 'in_progress')

    def get_started_on(self, obj):
        event = obj.grievance.events.filter(event_type='worker_start').order_by('created_at').first()
        return event.created_at if event else None

    def get_progress(self, obj):
        return [{'id': item.id, 'type': item.update_type, 'note': item.note, 'date': item.created_at} for item in obj.task_updates.all()]

    def get_submissions(self, obj):
        submissions = []
        for item in obj.resolution_submissions.all():
            evidence = {'before': [], 'after': []}
            for link in item.resolutionsubmissionattachment_set.select_related('attachment').all():
                evidence.setdefault(link.evidence_kind, []).append(GrievanceAttachmentSerializer(link.attachment, context=self.context).data)
            outcome = {
                ResolutionSubmission.Status.SUBMITTED: 'pending',
                ResolutionSubmission.Status.VERIFIED: 'approved',
                ResolutionSubmission.Status.REWORK_REQUIRED: 'rework',
                ResolutionSubmission.Status.REJECTED: 'rejected',
            }.get(item.status, 'pending')
            review_event = obj.grievance.events.filter(
                event_type__in=('evidence_approve', 'evidence_rework'),
                created_at__gte=item.submitted_at,
            ).order_by('created_at').first()
            submissions.append({'id': item.id, 'date': item.submitted_at, 'reviewedOn': review_event.created_at if review_event else None, 'workPerformed': item.work_performed, 'resolution': item.resolution_summary, 'materials': item.materials_used, 'completionDate': item.completion_date, 'remarks': item.remarks, 'beforePhotos': evidence['before'], 'afterPhotos': evidence['after'], 'outcome': outcome})
        return submissions

    def get_history(self, obj):
        return [{'date': item.created_at, 'actor': item.actor.full_name if item.actor else 'System', 'type': item.event_type, 'note': item.note or ''} for item in obj.grievance.events.all()]
