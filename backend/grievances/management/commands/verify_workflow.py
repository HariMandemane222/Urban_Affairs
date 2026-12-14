from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from grievances.models import Assignment, AuditLog, Category, CitizenFeedback, Department, FieldTaskUpdate, Grievance, GrievanceEvent, Notification, ResolutionSubmission
from users.models import User


class Command(BaseCommand):
    help = 'Run a rollback-only smoke test across the CityCare workflow tables.'

    def handle(self, *args, **options):
        now = timezone.now()
        citizen = User.objects.filter(role=User.Role.CITIZEN).first()
        admin = User.objects.filter(role=User.Role.DEPARTMENT_ADMIN).first()
        officer = User.objects.filter(role=User.Role.OFFICER).first()
        worker = User.objects.filter(role=User.Role.FIELD_WORKER).first()
        category = Category.objects.filter(is_active=True).first()
        department = Department.objects.filter(is_active=True).first()
        missing = [name for name, value in {'citizen': citizen, 'department_admin': admin, 'officer': officer, 'field_worker': worker, 'category': category, 'department': department}.items() if value is None]
        if missing:
            self.stderr.write(self.style.ERROR(f'Missing reference data: {", ".join(missing)}'))
            return

        with transaction.atomic():
            grievance = Grievance.objects.create(public_reference=f'UA-SMOKE-{now:%H%M%S%f}', citizen=citizen, title='Workflow smoke test', description='Rollback-only workflow verification record.', category=category, department=department, city='Pune', locality='Test locality', address='Test address', citizen_urgency=Grievance.Priority.MEDIUM, system_priority=Grievance.Priority.MEDIUM, status=Grievance.Status.SUBMITTED, submitted_at=now, updated_at=now)
            GrievanceEvent.objects.create(grievance=grievance, actor=citizen, event_type='grievance_submitted', to_status=Grievance.Status.SUBMITTED, note='Smoke test submission.', created_at=now)
            grievance.status = Grievance.Status.ASSIGNED
            grievance.save(update_fields=['status', 'updated_at'])
            assignment = Assignment.objects.create(grievance=grievance, department=department, officer=officer, field_worker=worker, assigned_by=admin, assigned_at=now, is_current=True)
            assignment.accepted_at = now
            assignment.save(update_fields=['accepted_at'])
            grievance.status = Grievance.Status.IN_PROGRESS
            grievance.save(update_fields=['status', 'updated_at'])
            FieldTaskUpdate.objects.create(assignment=assignment, worker=worker, update_type='progress', note='Smoke test progress update.', created_at=now)
            submission = ResolutionSubmission.objects.create(assignment=assignment, submitted_by=worker, work_performed='Smoke test work performed.', resolution_summary='Smoke test resolution completed.', completion_date=now.date(), submission_number=1, status=ResolutionSubmission.Status.SUBMITTED, submitted_at=now)
            grievance.status = Grievance.Status.EVIDENCE_SUBMITTED
            grievance.save(update_fields=['status', 'updated_at'])
            submission.status = ResolutionSubmission.Status.VERIFIED
            submission.save(update_fields=['status'])
            grievance.status = Grievance.Status.AWAITING_CITIZEN
            grievance.save(update_fields=['status', 'updated_at'])
            grievance.status = Grievance.Status.CLOSED
            grievance.closed_at = now
            grievance.save(update_fields=['status', 'closed_at', 'updated_at'])
            CitizenFeedback.objects.create(grievance=grievance, citizen=citizen, rating=5, comment='Smoke test feedback.', created_at=now)
            Notification.objects.create(recipient=worker, grievance=grievance, notification_type='smoke_test', message='Smoke test notification.', created_at=now)
            AuditLog.objects.create(actor=admin, action='workflow_smoke_test', entity_type='grievance', entity_id=grievance.id, after_data={'status': grievance.status}, created_at=now)
            checks = [
                ('grievance', grievance.status == Grievance.Status.CLOSED),
                ('assignment', Assignment.objects.filter(pk=assignment.pk).exists()),
                ('progress', FieldTaskUpdate.objects.filter(assignment=assignment).exists()),
                ('resolution', ResolutionSubmission.objects.filter(pk=submission.pk, status='verified').exists()),
                ('feedback', CitizenFeedback.objects.filter(grievance=grievance).exists()),
                ('notification', Notification.objects.filter(grievance=grievance).exists()),
                ('audit', AuditLog.objects.filter(entity_id=grievance.id).exists()),
            ]
            failed = [name for name, passed in checks if not passed]
            transaction.set_rollback(True)

        if failed:
            self.stderr.write(self.style.ERROR(f'Workflow smoke test failed: {", ".join(failed)}'))
        else:
            self.stdout.write(self.style.SUCCESS('Workflow smoke test passed; all test records were rolled back.'))
