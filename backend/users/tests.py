from django.test import SimpleTestCase
from rest_framework.exceptions import ValidationError

from .serializers import LoginSerializer, RegisterSerializer


class AuthenticationValidationTests(SimpleTestCase):
    def test_register_requires_a_strong_enough_password(self):
        serializer = RegisterSerializer()
        with self.assertRaises(ValidationError):
            serializer.fields['password'].run_validation('short')

    def test_login_requires_an_email(self):
        serializer = LoginSerializer(data={'email': 'not-an-email', 'password': 'Demo@1234'})
        self.assertFalse(serializer.is_valid())
        self.assertIn('email', serializer.errors)
