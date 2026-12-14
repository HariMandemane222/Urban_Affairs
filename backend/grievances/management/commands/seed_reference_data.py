import os

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from grievances.models import Category, Department, EscalationRule, SLAPolicy, UserDepartmentMembership
from users.models import User


DEPARTMENTS = [
    ('Roads & Footpaths', 'ROADS'),
    ('Solid Waste Management', 'SANITATION'),
    ('Water Supply & Drainage', 'WATER'),
    ('Electrical Department', 'ELE'),
    ('Drainage and Storm Water', 'DRAINAGE'),
    ('Public Infrastructure', 'INFRASTRUCTURE'),
    ('Parks & Public Spaces', 'PARKS'),
]

CATEGORIES = [
    ('roads', 'Roads & Potholes', 'Potholes, broken dividers, sunken manholes and damaged speed breakers.', 'ROADS'),
    ('sanitation', 'Garbage & Sanitation', 'Missed pickups, overflowing bins, open dumping and unclean public toilets.', 'SANITATION'),
    ('water', 'Water & Drainage', 'Leaking pipelines, contaminated supply, clogged drains and waterlogging.', 'WATER'),
    ('streetlights', 'Streetlights', 'Dark poles, flickering lamps and exposed wiring.', 'ELE'),
    ('infrastructure', 'Public Infrastructure', 'Damaged bus shelters, broken footpaths and missing signage.', 'INFRASTRUCTURE'),
    ('parks', 'Parks & Public Spaces', 'Poorly maintained parks, broken play equipment and fallen trees.', 'PARKS'),
    ('other', 'Other Civic Issues', 'Other civic issues that need municipal attention.', 'PARKS'),
]


class Command(BaseCommand):
    help = 'Create the initial departments and frontend-compatible grievance categories.'

    def handle(self, *args, **options):
        demo_password = os.getenv('DEMO_USER_PASSWORD', '').strip()
        if not demo_password:
            demo_password = 'Demo@1234'
            if os.getenv('DJANGO_DEBUG', 'True').lower() == 'false':
                raise CommandError(
                    'DEMO_USER_PASSWORD must be configured when seeding a production environment.'
                )
        if len(demo_password) < 8:
            raise CommandError('DEMO_USER_PASSWORD must be at least 8 characters long.')

        departments = {}
        for name, code in DEPARTMENTS:
            department, _ = Department.objects.get_or_create(
                code=code,
                defaults={'name': name, 'is_active': True, 'created_at': timezone.now()},
            )
            departments[code] = department

        for slug, name, description, department_code in CATEGORIES:
            Category.objects.update_or_create(
                slug=slug,
                defaults={
                    'name': name,
                    'description': description,
                    'default_department': departments[department_code],
                    'is_active': True,
                },
            )

        demo_users = [
            ('citizen@urbanaffairs.demo', 'Ananya Iyer', 'citizen'),
            ('deptadmin@urbanaffairs.demo', 'Rohit Deshmukh', 'department_admin'),
            ('electricaladmin@urbanaffairs.demo', 'Vikram Singh', 'department_admin'),
            ('officer@urbanaffairs.demo', 'Meera Kulkarni', 'officer'),
            ('fieldworker@urbanaffairs.demo', 'Suresh Yadav', 'field_worker'),
            ('superadmin@urbanaffairs.demo', 'Kavita Menon', 'super_admin'),
            ('arjun.rao@pmc.demo', 'Arjun Rao', 'officer'),
            ('fatima.shaikh@pmc.demo', 'Fatima Shaikh', 'officer'),
            ('rekha.pawar@pmc.demo', 'Rekha Pawar', 'field_worker'),
            ('ganesh.more@pmc.demo', 'Ganesh More', 'field_worker'),
            ('imran.khan@pmc.demo', 'Imran Khan', 'field_worker'),
            ('prakash.jadhav@pmc.demo', 'Prakash Jadhav', 'field_worker'),
            ('anil.gaikwad@pmc.demo', 'Anil Gaikwad', 'field_worker'),
            ('neha.bhosale@pmc.demo', 'Neha Bhosale', 'department_admin'),
            ('lakshmi.nair@pmc.demo', 'Lakshmi Nair', 'department_admin'),
            ('sanjay.patil@pmc.demo', 'Sanjay Patil', 'department_admin'),
            ('amit.desai@pmc.demo', 'Amit Desai', 'department_admin'),
            ('nandita.joshi@pmc.demo', 'Nandita Joshi', 'department_admin'),
            ('rahul.shinde@pmc.demo', 'Rahul Shinde', 'field_worker'),
            ('sunita.kale@pmc.demo', 'Sunita Kale', 'field_worker'),
            ('sameer.joshi@pmc.demo', 'Sameer Joshi', 'officer'),
            ('pooja.kamble@pmc.demo', 'Pooja Kamble', 'officer'),
            ('aditya.p@mail.demo', 'Aditya Patil', 'citizen'),
            ('farhan.q@mail.demo', 'Farhan Qureshi', 'citizen'),
            ('shalini.rao@mail.demo', 'Shalini Rao', 'citizen'),
        ]
        for email, full_name, role in demo_users:
            user = User.objects.filter(email=email).first()
            if user is None:
                User.objects.create_user(
                    email=email,
                    password=demo_password,
                    full_name=full_name,
                    role=role,
                )
            elif demo_password != 'Demo@1234' and user.check_password('Demo@1234'):
                user.set_password(demo_password)
                user.save(update_fields=['password', 'updated_at'])

        staff_departments = {
            'deptadmin@urbanaffairs.demo': 'ROADS',
            'electricaladmin@urbanaffairs.demo': 'ELE',
            'fieldworker@urbanaffairs.demo': 'SANITATION',
            'arjun.rao@pmc.demo': 'ROADS',
            'fatima.shaikh@pmc.demo': 'WATER',
            'officer@urbanaffairs.demo': 'SANITATION',
            'sameer.joshi@pmc.demo': 'SANITATION',
            'pooja.kamble@pmc.demo': 'DRAINAGE',
            'rekha.pawar@pmc.demo': 'SANITATION',
            'ganesh.more@pmc.demo': 'ROADS',
            'imran.khan@pmc.demo': 'ROADS',
            'prakash.jadhav@pmc.demo': 'WATER',
            'anil.gaikwad@pmc.demo': 'WATER',
            'rahul.shinde@pmc.demo': 'ELE',
            'sunita.kale@pmc.demo': 'PARKS',
            'neha.bhosale@pmc.demo': 'WATER',
            'lakshmi.nair@pmc.demo': 'PARKS',
            'sanjay.patil@pmc.demo': 'SANITATION',
            'amit.desai@pmc.demo': 'DRAINAGE',
            'nandita.joshi@pmc.demo': 'INFRASTRUCTURE',
        }
        for email, department_code in staff_departments.items():
            staff_user = User.objects.get(email=email)
            department = departments[department_code]
            UserDepartmentMembership.objects.filter(user=staff_user).exclude(department=department).delete()
            UserDepartmentMembership.objects.update_or_create(
                user=staff_user,
                department=department,
                defaults={'is_primary': True, 'assigned_at': timezone.now()},
            )

        if not SLAPolicy.objects.exists():
            base_hours = {'roads': 120, 'sanitation': 48, 'water': 72, 'streetlights': 72, 'parks': 168, 'infrastructure': 120}
            factors = {'critical': 0.25, 'high': 0.5, 'medium': 1, 'low': 1.5}
            for category in Category.objects.filter(is_active=True):
                for priority, factor in factors.items():
                    policy = SLAPolicy.objects.create(category=category, department=category.default_department, priority=priority, response_hours=max(2, round(base_hours.get(category.slug, 168) * factor * 0.1)), resolution_hours=round(base_hours.get(category.slug, 168) * factor), is_active=True, effective_from=timezone.now().date())
                    EscalationRule.objects.create(sla_policy=policy, trigger_type='resolution_warning', threshold_hours=round(policy.resolution_hours * 0.75), target_role='department_admin', is_active=True)
                    EscalationRule.objects.create(sla_policy=policy, trigger_type='resolution_breach', threshold_hours=policy.resolution_hours, target_role='super_admin', is_active=True)

        self.stdout.write(self.style.SUCCESS('Reference departments, categories, and demo users are ready.'))
