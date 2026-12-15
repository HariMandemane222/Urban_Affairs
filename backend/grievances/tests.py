from types import SimpleNamespace

from django.core import mail
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIRequestFactory

from .permissions import IsCitizen, IsDepartmentAdmin, IsFieldWorker, IsOfficer, IsSuperAdmin
from .notification_email import send_notification_email
from .serializers import GrievanceSerializer, WorkerTaskSerializer
from .views import VercelSLAAssessmentView


class PermissionTests(SimpleTestCase):
    def test_role_permissions_are_exclusive(self):
        factory = APIRequestFactory()
        permissions = {
            'citizen': IsCitizen(),
            'department_admin': IsDepartmentAdmin(),
            'field_worker': IsFieldWorker(),
            'officer': IsOfficer(),
            'super_admin': IsSuperAdmin(),
        }
        for role, permission in permissions.items():
            request = factory.get('/')
            request.user = SimpleNamespace(is_authenticated=True, role=role)
            self.assertTrue(permission.has_permission(request, None))
            for other_role, other_permission in permissions.items():
                if other_role != role:
                    self.assertFalse(other_permission.has_permission(request, None))


class WorkflowSerializerTests(SimpleTestCase):
    def test_citizen_urgency_normalizes_uppercase_input(self):
        serializer = GrievanceSerializer()
        self.assertEqual(serializer.validate_citizen_urgency('HIGH'), 'high')

    def test_worker_status_mapping_covers_terminal_states(self):
        serializer = WorkerTaskSerializer()
        assignment = SimpleNamespace(grievance=SimpleNamespace(status='closed'))
        self.assertEqual(serializer.get_status(assignment), 'verified')
        assignment.grievance.status = 'evidence_submitted'
        self.assertEqual(serializer.get_status(assignment), 'submitted_for_verification')

    @override_settings(CRON_SECRET='test-cron-secret')
    def test_vercel_sla_endpoint_rejects_requests_without_cron_secret(self):
        request = APIRequestFactory().get('/api/v1/internal/sla/evaluate/')
        response = VercelSLAAssessmentView.as_view()(request)
        self.assertEqual(response.status_code, 401)


class NotificationEmailTests(SimpleTestCase):
    @override_settings(
        EMAIL_BACKEND='django.core.mail.backends.locmem.EmailBackend',
        DEFAULT_FROM_EMAIL='alerts@example.com',
        FRONTEND_ORIGIN='https://urban-affairs.example.com',
    )
    def test_workflow_notification_email_contains_grievance_details(self):
        recipient = SimpleNamespace(email='citizen@example.com', full_name='Test Citizen')
        grievance = SimpleNamespace(
            public_reference='UA-2026-00001',
            get_status_display=lambda: 'Assigned',
        )
        send_notification_email(recipient, grievance, 'assignment_created', 'A task was assigned to you.')
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn('UA-2026-00001', mail.outbox[0].body)
        self.assertIn('A task was assigned to you.', mail.outbox[0].body)

