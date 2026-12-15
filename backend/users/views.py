import logging

from django.contrib.auth import authenticate
from django.core import signing
from django.core.mail import EmailMessage, send_mail
from django.conf import settings
from django.utils import timezone
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from .serializers import LoginSerializer, RegisterSerializer, UserSerializer


logger = logging.getLogger(__name__)


class RegisterView(generics.CreateAPIView):
    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                'user': UserSerializer(user).data,
                'refresh': str(refresh),
                'access': str(refresh.access_token),
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            email=serializer.validated_data['email'],
            password=serializer.validated_data['password'],
        )
        if user is None:
            return Response(
                {'detail': 'Invalid email or password.'},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        refresh = RefreshToken.for_user(user)
        return Response({
            'user': UserSerializer(user).data,
            'refresh': str(refresh),
            'access': str(refresh.access_token),
        })


class MeView(generics.RetrieveAPIView):
    permission_classes = (IsAuthenticated,)
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user

    def patch(self, request, *args, **kwargs):
        serializer = self.get_serializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save(updated_at=timezone.now())
        return Response(serializer.data)


class ChangePasswordView(APIView):
    permission_classes = (IsAuthenticated,)

    def post(self, request):
        current_password = str(request.data.get('current_password', ''))
        new_password = str(request.data.get('password', ''))
        if not request.user.check_password(current_password):
            return Response({'current_password': 'The current password is incorrect.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(new_password) < 8:
            return Response({'password': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        request.user.set_password(new_password)
        request.user.updated_at = timezone.now()
        request.user.save(update_fields=['password', 'updated_at'])
        return Response({'detail': 'Password changed successfully.'})


class ContactView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        values = {key: str(request.data.get(key, '')).strip() for key in ('name', 'email', 'subject', 'message')}
        if len(values['name']) < 2 or len(values['name']) > 100:
            return Response({'name': 'Enter a valid name.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(values['email']) > 255 or '@' not in values['email']:
            return Response({'email': 'Enter a valid email address.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(values['subject']) < 3 or len(values['subject']) > 150:
            return Response({'subject': 'Enter a valid subject.'}, status=status.HTTP_400_BAD_REQUEST)
        if len(values['message']) < 20 or len(values['message']) > 2000:
            return Response({'message': 'Message must be between 20 and 2,000 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        EmailMessage(
            subject=f"Urban Affairs enquiry: {values['subject']}",
            body=f"From: {values['name']} <{values['email']}>\n\n{values['message']}",
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[settings.DEFAULT_FROM_EMAIL],
            reply_to=[values['email']],
        ).send(fail_silently=False)
        return Response({'detail': 'Your enquiry was sent successfully.'}, status=status.HTTP_202_ACCEPTED)


class PasswordResetRequestView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        email = str(request.data.get('email', '')).strip().lower()
        user = User.objects.filter(email=email, is_active=True).first()
        if user:
            try:
                payload = f'{user.pk}:{user.updated_at.timestamp()}'
                token = signing.dumps(payload, salt='urban-affairs-password-reset')
                reset_url = f"{settings.FRONTEND_ORIGIN.rstrip('/')}/reset-password?token={token}"
                send_mail(
                    'Urban Affairs password reset',
                    f'Use this link to reset your password: {reset_url}',
                    settings.DEFAULT_FROM_EMAIL,
                    [user.email],
                    fail_silently=False,
                )
            except Exception:
                logger.exception('Password reset request failed for user %s', user.pk)
                return Response(
                    {'detail': 'Password reset is temporarily unavailable. Please try again later.'},
                    status=status.HTTP_503_SERVICE_UNAVAILABLE,
                )
        return Response({'detail': 'If an active account exists, reset instructions have been sent.'})


class PasswordResetConfirmView(APIView):
    permission_classes = (AllowAny,)

    def post(self, request):
        try:
            payload = signing.loads(str(request.data.get('token', '')), salt='urban-affairs-password-reset', max_age=3600)
            user_id, issued_at = payload.split(':', 1)
            user = User.objects.get(pk=int(user_id), is_active=True)
            if abs(user.updated_at.timestamp() - float(issued_at)) > 1:
                raise signing.BadSignature('stale')
        except (signing.BadSignature, signing.SignatureExpired, ValueError, User.DoesNotExist):
            return Response({'detail': 'This password reset link is invalid or expired.'}, status=status.HTTP_400_BAD_REQUEST)
        password = str(request.data.get('password', ''))
        if len(password) < 8:
            return Response({'password': 'Password must be at least 8 characters.'}, status=status.HTTP_400_BAD_REQUEST)
        user.set_password(password)
        user.updated_at = timezone.now()
        user.save(update_fields=['password', 'updated_at'])
        return Response({'detail': 'Password changed successfully.'})
