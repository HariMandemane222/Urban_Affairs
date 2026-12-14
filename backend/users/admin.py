from django.contrib import admin
from .models import User


@admin.register(User)
class UrbanAffairsUserAdmin(admin.ModelAdmin):
    ordering = ('email',)
    list_display = ('email', 'full_name', 'role', 'is_active', 'is_staff')
    search_fields = ('email', 'full_name')
