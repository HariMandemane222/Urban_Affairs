from django.conf import settings
from django.db import models


class Department(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    code = models.CharField(max_length=50, unique=True)
    description = models.TextField(blank=True, null=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'departments'


class UserDepartmentMembership(models.Model):
    id = models.BigAutoField(primary_key=True)
    user = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='user_id', on_delete=models.DO_NOTHING, related_name='department_memberships')
    department = models.ForeignKey(Department, db_column='department_id', on_delete=models.DO_NOTHING, related_name='user_memberships')
    is_primary = models.BooleanField(default=False)
    assigned_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'user_departments'
        unique_together = (('user', 'department'),)


class ServiceArea(models.Model):
    id = models.BigAutoField(primary_key=True)
    city = models.CharField(max_length=100)
    zone = models.CharField(max_length=100, blank=True, null=True)
    ward_code = models.CharField(max_length=50, blank=True, null=True)
    ward_name = models.CharField(max_length=150, blank=True, null=True)
    locality = models.CharField(max_length=150, blank=True, null=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        managed = False
        db_table = 'service_areas'


class Category(models.Model):
    id = models.BigAutoField(primary_key=True)
    name = models.CharField(max_length=150)
    slug = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True, null=True)
    default_department = models.ForeignKey(Department, db_column='default_department_id', on_delete=models.DO_NOTHING, related_name='categories', blank=True, null=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        managed = False
        db_table = 'categories'


class Grievance(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        VALIDATED = 'validated', 'Validated'
        DUPLICATE_CHECKED = 'duplicate_checked', 'Duplicate checked'
        CLASSIFIED = 'classified', 'Classified'
        ROUTED = 'routed', 'Routed'
        UNDER_REVIEW = 'under_review', 'Under review'
        ASSIGNED = 'assigned', 'Assigned'
        IN_PROGRESS = 'in_progress', 'In progress'
        EVIDENCE_SUBMITTED = 'evidence_submitted', 'Evidence submitted'
        OFFICER_VERIFIED = 'officer_verified', 'Officer verified'
        AWAITING_CITIZEN = 'awaiting_citizen_verification', 'Awaiting citizen verification'
        CLOSED = 'closed', 'Closed'
        REJECTED = 'rejected', 'Rejected'
        LINKED = 'linked', 'Linked'
        REWORK_REQUIRED = 'rework_required', 'Rework required'
        REOPENED = 'reopened', 'Reopened'

    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        CRITICAL = 'critical', 'Critical'

    id = models.BigAutoField(primary_key=True)
    public_reference = models.CharField(max_length=30, unique=True)
    citizen = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='citizen_id', on_delete=models.DO_NOTHING, related_name='grievances')
    title = models.CharField(max_length=255)
    description = models.TextField()
    category = models.ForeignKey(Category, db_column='category_id', on_delete=models.DO_NOTHING, related_name='grievances')
    service_area = models.ForeignKey(ServiceArea, db_column='service_area_id', on_delete=models.DO_NOTHING, related_name='grievances', blank=True, null=True)
    department = models.ForeignKey(Department, db_column='department_id', on_delete=models.DO_NOTHING, related_name='grievances', blank=True, null=True)
    city = models.CharField(max_length=100)
    locality = models.CharField(max_length=150, blank=True, null=True)
    address = models.TextField()
    latitude = models.DecimalField(max_digits=10, decimal_places=7, blank=True, null=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, blank=True, null=True)
    citizen_urgency = models.CharField(max_length=8, choices=Priority.choices, default=Priority.MEDIUM)
    system_priority = models.CharField(max_length=8, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(max_length=50, choices=Status.choices, default=Status.SUBMITTED)
    duplicate_of = models.ForeignKey('self', db_column='duplicate_of_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='duplicates')
    submitted_at = models.DateTimeField()
    updated_at = models.DateTimeField()
    closed_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'grievances'
        ordering = ('-submitted_at',)


class GrievanceEvent(models.Model):
    id = models.BigAutoField(primary_key=True)
    grievance = models.ForeignKey(Grievance, db_column='grievance_id', on_delete=models.DO_NOTHING, related_name='events')
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='actor_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='grievance_events')
    event_type = models.CharField(max_length=100)
    from_status = models.CharField(max_length=50, blank=True, null=True)
    to_status = models.CharField(max_length=50, blank=True, null=True)
    note = models.TextField(blank=True, null=True)
    metadata = models.JSONField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'grievance_events'
        ordering = ('created_at',)


class GrievanceAttachment(models.Model):
    id = models.BigAutoField(primary_key=True)
    grievance = models.ForeignKey(Grievance, db_column='grievance_id', on_delete=models.DO_NOTHING, related_name='attachments')
    uploaded_by = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='uploaded_by', on_delete=models.DO_NOTHING, related_name='uploaded_attachments')
    file_path = models.CharField(max_length=500)
    file_type = models.CharField(max_length=100, blank=True, null=True)
    caption = models.CharField(max_length=255, blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'grievance_attachments'


class Assignment(models.Model):
    id = models.BigAutoField(primary_key=True)
    grievance = models.ForeignKey(Grievance, db_column='grievance_id', on_delete=models.DO_NOTHING, related_name='assignments')
    department = models.ForeignKey(Department, db_column='department_id', on_delete=models.DO_NOTHING, related_name='assignments')
    officer = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='officer_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='officer_assignments')
    field_worker = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='field_worker_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='worker_assignments')
    assigned_by = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='assigned_by', on_delete=models.DO_NOTHING, related_name='created_assignments')
    service_area = models.ForeignKey(ServiceArea, db_column='service_area_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='assignments')
    assigned_at = models.DateTimeField()
    accepted_at = models.DateTimeField(blank=True, null=True)
    ended_at = models.DateTimeField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    is_current = models.BooleanField(default=True)

    class Meta:
        managed = False
        db_table = 'assignments'
        ordering = ('-assigned_at',)


class FieldTaskUpdate(models.Model):
    id = models.BigAutoField(primary_key=True)
    assignment = models.ForeignKey(Assignment, db_column='assignment_id', on_delete=models.DO_NOTHING, related_name='task_updates')
    worker = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='worker_id', on_delete=models.DO_NOTHING, related_name='task_updates')
    update_type = models.CharField(max_length=50)
    note = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'field_task_updates'
        ordering = ('created_at',)


class ResolutionSubmission(models.Model):
    class Status(models.TextChoices):
        SUBMITTED = 'submitted', 'Submitted'
        REWORK_REQUIRED = 'rework_required', 'Rework required'
        VERIFIED = 'verified', 'Verified'
        REJECTED = 'rejected', 'Rejected'

    id = models.BigAutoField(primary_key=True)
    assignment = models.ForeignKey(Assignment, db_column='assignment_id', on_delete=models.DO_NOTHING, related_name='resolution_submissions')
    submitted_by = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='submitted_by', on_delete=models.DO_NOTHING, related_name='resolution_submissions')
    work_performed = models.TextField()
    resolution_summary = models.TextField()
    materials_used = models.TextField(blank=True, null=True)
    completion_date = models.DateField(blank=True, null=True)
    remarks = models.TextField(blank=True, null=True)
    submission_number = models.PositiveIntegerField()
    status = models.CharField(max_length=30, choices=Status.choices, default=Status.SUBMITTED)
    submitted_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'resolution_submissions'
        ordering = ('submission_number',)


class ResolutionSubmissionAttachment(models.Model):
    submission = models.ForeignKey(ResolutionSubmission, db_column='submission_id', on_delete=models.DO_NOTHING)
    attachment = models.ForeignKey(GrievanceAttachment, db_column='attachment_id', on_delete=models.DO_NOTHING)
    evidence_kind = models.CharField(max_length=50)

    class Meta:
        managed = False
        db_table = 'resolution_submission_attachments'
        unique_together = (('submission', 'attachment'),)


class CitizenFeedback(models.Model):
    id = models.BigAutoField(primary_key=True)
    grievance = models.OneToOneField(Grievance, db_column='grievance_id', on_delete=models.DO_NOTHING, related_name='citizen_feedback')
    citizen = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='citizen_id', on_delete=models.DO_NOTHING, related_name='citizen_feedback')
    rating = models.PositiveSmallIntegerField()
    comment = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'citizen_feedback'


class Notification(models.Model):
    id = models.BigAutoField(primary_key=True)
    recipient = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='recipient_id', on_delete=models.DO_NOTHING, related_name='notifications')
    grievance = models.ForeignKey(Grievance, db_column='grievance_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='notifications')
    notification_type = models.CharField(max_length=100)
    message = models.TextField()
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField()
    read_at = models.DateTimeField(blank=True, null=True)

    class Meta:
        managed = False
        db_table = 'notifications'
        ordering = ('-created_at',)


class AuditLog(models.Model):
    id = models.BigAutoField(primary_key=True)
    actor = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='actor_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='audit_logs')
    action = models.CharField(max_length=100)
    entity_type = models.CharField(max_length=100)
    entity_id = models.PositiveBigIntegerField()
    before_data = models.JSONField(blank=True, null=True)
    after_data = models.JSONField(blank=True, null=True)
    created_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'audit_logs'
        ordering = ('-created_at',)


class SLAPolicy(models.Model):
    id = models.BigAutoField(primary_key=True)
    department = models.ForeignKey(Department, db_column='department_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='sla_policies')
    category = models.ForeignKey(Category, db_column='category_id', on_delete=models.DO_NOTHING, blank=True, null=True, related_name='sla_policies')
    priority = models.CharField(max_length=8)
    response_hours = models.PositiveIntegerField()
    resolution_hours = models.PositiveIntegerField()
    is_active = models.BooleanField(default=True)
    effective_from = models.DateField()

    class Meta:
        managed = False
        db_table = 'sla_policies'


class EscalationRule(models.Model):
    id = models.BigAutoField(primary_key=True)
    sla_policy = models.ForeignKey(SLAPolicy, db_column='sla_policy_id', on_delete=models.DO_NOTHING, related_name='escalation_rules')
    trigger_type = models.CharField(max_length=50)
    threshold_hours = models.PositiveIntegerField()
    target_role = models.CharField(max_length=30)
    is_active = models.BooleanField(default=True)

    class Meta:
        managed = False
        db_table = 'escalation_rules'


class PlatformSetting(models.Model):
    id = models.BigAutoField(primary_key=True)
    setting_key = models.CharField(max_length=100, unique=True)
    setting_value = models.JSONField()
    updated_by = models.ForeignKey(settings.AUTH_USER_MODEL, db_column='updated_by', on_delete=models.DO_NOTHING, blank=True, null=True)
    updated_at = models.DateTimeField()

    class Meta:
        managed = False
        db_table = 'platform_settings'
