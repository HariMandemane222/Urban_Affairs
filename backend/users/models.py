from django.contrib.auth.base_user import BaseUserManager
from django.contrib.auth.models import AbstractBaseUser
from django.db import models


class UserManager(BaseUserManager):
    def create_user(self, email, password=None, **extra_fields):
        if not email:
            raise ValueError('An email address is required.')
        user = self.model(email=self.normalize_email(email), **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('role', User.Role.SUPER_ADMIN)
        extra_fields.setdefault('is_active', True)
        return self.create_user(email, password, **extra_fields)


class User(AbstractBaseUser):
    class Role(models.TextChoices):
        CITIZEN = 'citizen', 'Citizen'
        DEPARTMENT_ADMIN = 'department_admin', 'Department Admin'
        OFFICER = 'officer', 'Department Officer'
        FIELD_WORKER = 'field_worker', 'Field Worker'
        SUPER_ADMIN = 'super_admin', 'Super Admin'

    id = models.BigAutoField(primary_key=True)
    email = models.EmailField(unique=True)
    full_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30, blank=True)
    city = models.CharField(max_length=100, blank=True)
    address = models.CharField(max_length=300, blank=True)
    notification_preferences = models.JSONField(default=dict)
    role = models.CharField(max_length=30, choices=Role.choices)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # These fields are intentionally omitted from the Workbench schema.
    last_login = None

    # The Workbench schema calls this column password_hash.
    password = models.CharField(max_length=255, db_column='password_hash')

    objects = UserManager()

    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['full_name', 'role']

    class Meta:
        managed = False
        db_table = 'users'

    @property
    def is_staff(self):
        return self.role == self.Role.SUPER_ADMIN

    @property
    def is_superuser(self):
        return self.role == self.Role.SUPER_ADMIN

    def has_perm(self, perm, obj=None):
        return self.is_superuser

    def has_module_perms(self, app_label):
        return self.is_superuser

    def __str__(self):
        return self.email
