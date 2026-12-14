from django.core.management import BaseCommand, call_command
from django.db import connection


class Command(BaseCommand):
    help = 'Apply the production schema and repair stale grievances migration state once when needed.'

    def handle(self, *args, **options):
        existing_tables = set(connection.introspection.table_names())

        # A database can contain django_migrations rows from a partially
        # restored environment while the application tables are absent. In
        # that case, fake-reset only this app and let Django recreate it.
        if 'departments' not in existing_tables or 'users' not in existing_tables:
            for app_label in ('users', 'grievances'):
                call_command(
                    'migrate',
                    app_label,
                    'zero',
                    fake=True,
                    interactive=False,
                    verbosity=0,
                )

        call_command('migrate', interactive=False, verbosity=1)
        self.stdout.write(self.style.SUCCESS('Production schema is ready.'))
