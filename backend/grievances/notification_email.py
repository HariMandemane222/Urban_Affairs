import logging

from django.conf import settings
from django.core.mail import EmailMessage


logger = logging.getLogger(__name__)


def send_notification_email(recipient, grievance, notification_type, message):
    """Send workflow email without allowing SMTP failure to break the workflow."""
    if not recipient.email:
        return
    try:
        subject = f'Urban Affairs update: {grievance.public_reference}'
        body = (
            f'Hello {recipient.full_name},\n\n{message}\n\n'
            f'Grievance: {grievance.public_reference}\n'
            f'Current status: {grievance.get_status_display()}\n\n'
            f'Please sign in to Urban Affairs to review the update.\n'
            f'{settings.FRONTEND_ORIGIN.rstrip("/")}\n'
        )
        EmailMessage(
            subject=subject,
            body=body,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[recipient.email],
        ).send(fail_silently=False)
    except Exception:
        logger.exception('Workflow notification email failed for %s (%s)', grievance.public_reference, notification_type)
