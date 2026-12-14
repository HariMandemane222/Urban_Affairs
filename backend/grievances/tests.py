from types import SimpleNamespace

from django.test import SimpleTestCase, override_settings
from rest_framework.test import APIRequestFactory

from .permissions import IsCitizen, IsDepartmentAdmin, IsFieldWorker, IsOfficer, IsSuperAdmin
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

