from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from grievances.models import AuditLog, EscalationRule, Grievance, GrievanceEvent, Notification, SLAPolicy
from grievances.notification_email import send_notification_email
from users.models import User


class Command(BaseCommand):
    help = 'Evaluate active grievance SLA targets and create warning/breach escalations.'

    def handle(self, *args, **options):
        now = timezone.now()
        open_statuses = [Grievance.Status.SUBMITTED, Grievance.Status.VALIDATED, Grievance.Status.DUPLICATE_CHECKED, Grievance.Status.CLASSIFIED, Grievance.Status.ROUTED, Grievance.Status.UNDER_REVIEW, Grievance.Status.ASSIGNED, Grievance.Status.IN_PROGRESS, Grievance.Status.REWORK_REQUIRED, Grievance.Status.REOPENED]
        created = 0
        for grievance in Grievance.objects.filter(status__in=open_statuses).select_related('category', 'department'):
            policy = SLAPolicy.objects.filter(category=grievance.category, priority=grievance.system_priority, is_active=True).first()
            if not policy:
                continue
            elapsed = now - grievance.submitted_at
            rule = EscalationRule.objects.filter(sla_policy=policy, is_active=True, threshold_hours__lte=elapsed.total_seconds() / 3600).order_by('-threshold_hours').first()
            if not rule:
                continue
            event_type = 'sla_breach' if rule.trigger_type == 'resolution_breach' else 'sla_warning'
            if GrievanceEvent.objects.filter(grievance=grievance, event_type=event_type).exists():
                continue
            note = f'SLA {"breached" if event_type == "sla_breach" else "warning"}: {policy.resolution_hours} hour resolution target.'
            with transaction.atomic():
                GrievanceEvent.objects.create(grievance=grievance, actor=None, event_type=event_type, to_status=grievance.status, note=note, metadata={'target_role': rule.target_role, 'threshold_hours': rule.threshold_hours}, created_at=now)
                recipients = User.objects.filter(role=rule.target_role, is_active=True)
                for recipient in recipients:
                    message = f'{grievance.public_reference}: {note}'
                    Notification.objects.create(recipient=recipient, grievance=grievance, notification_type=event_type, message=message, created_at=now)
                    transaction.on_commit(
                        lambda recipient=recipient, message=message: send_notification_email(
                            recipient, grievance, event_type, message,
                        )
                    )
                AuditLog.objects.create(actor=None, action=event_type, entity_type='grievance', entity_id=grievance.id, before_data={'status': grievance.status}, after_data={'sla_policy_id': policy.id, 'threshold_hours': rule.threshold_hours}, created_at=now)
            created += 1
        self.stdout.write(self.style.SUCCESS(f'Created {created} SLA escalation event(s).'))
