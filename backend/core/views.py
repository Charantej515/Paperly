import secrets
from datetime import timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.db.models import Q
from django.http import HttpResponse
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework_simplejwt.tokens import RefreshToken

from .models import Document, DocumentShare, EmailOTP
from .permissions import IsCreatorOrShared
from .serializers import (
    DocumentDetailSerializer,
    DocumentListSerializer,
    RegisterSerializer,
    RevokeSerializer,
    ShareCreateSerializer,
    UserSearchSerializer,
    UserSerializer,
    VerifyOTPSerializer,
)
from .utils.file_parser import parse_upload

User = get_user_model()


def _generate_otp():
    """Generate a genuine random 6-digit OTP.

    The code is always delivered by email; a fixed mock is never used.
    """
    return f'{secrets.randbelow(1_000_000):06d}'


def _tokens_for_user(user):
    refresh = RefreshToken.for_user(user)
    return {
        'refresh': str(refresh),
        'access': str(refresh.access_token),
        'user': UserSerializer(user).data,
    }


@api_view(['POST'])
@permission_classes([AllowAny])
def register(request):
    """Request an OTP for account creation."""
    serializer = RegisterSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    email = serializer.validated_data['email'].lower()

    if User.objects.filter(email=email).exists():
        return Response(
            {'detail': 'An account with this email already exists. Please log in.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Invalidate any previous unused OTPs for this email
    EmailOTP.objects.filter(email=email, used=False).delete()

    code = _generate_otp()
    expires_in_minutes = 10
    EmailOTP.objects.create(
        email=email,
        code=code,
        purpose='register',
        expires_at=timezone.now() + timedelta(minutes=expires_in_minutes),
    )

    # Send the verification code to the user's email address.
    subject = 'Your Paperly verification code'
    plain_message = (
        f'Your Paperly verification code is: {code}\n\n'
        f'This code expires in {expires_in_minutes} minutes.\n'
    )
    html_message = render_to_string(
        'emails/otp.html',
        {'code': code, 'minutes': expires_in_minutes},
    )
    send_mail(
        subject,
        plain_message,
        settings.DEFAULT_FROM_EMAIL,
        [email],
        html_message=html_message,
    )

    return Response(
        {'detail': 'OTP sent.', 'expires_in_minutes': expires_in_minutes},
        status=status.HTTP_200_OK,
    )


@api_view(['POST'])
@permission_classes([AllowAny])
def verify_otp(request):
    """Verify the OTP and activate the user, returning JWT tokens."""
    serializer = VerifyOTPSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)

    email = serializer.validated_data['email'].lower()
    code = serializer.validated_data['code']
    first_name = serializer.validated_data.get('first_name', '')
    last_name = serializer.validated_data.get('last_name', '')
    password = serializer.validated_data['password']

    otp = EmailOTP.objects.filter(
        email=email,
        code=code,
        purpose='register',
        used=False,
        expires_at__gt=timezone.now(),
    ).order_by('-created_at').first()

    if not otp:
        return Response(
            {'detail': 'Invalid or expired OTP.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    otp.used = True
    otp.save()

    user, created = User.objects.get_or_create(
        email=email,
        defaults={
            'first_name': first_name,
            'last_name': last_name,
            'is_active': True,
        },
    )
    # Always apply the chosen password/hashed on fresh signup. set_password
    # stores a strong hash (PBKDF2 by default) — never the plaintext.
    user.set_password(password)
    if not created:
        user.is_active = True
    user.first_name = first_name
    user.last_name = last_name
    user.save()

    return Response(_tokens_for_user(user), status=status.HTTP_200_OK)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def me(request):
    return Response(UserSerializer(request.user).data)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def user_search(request):
    """Search users by email or name for sharing."""
    q = request.query_params.get('q', '').strip()
    if not q:
        return Response([])
    users = User.objects.filter(
        Q(email__icontains=q) |
        Q(first_name__icontains=q) |
        Q(last_name__icontains=q)
    ).exclude(id=request.user.id)[:10]
    return Response(UserSearchSerializer(users, many=True).data)


class DocumentViewSet(viewsets.ModelViewSet):
    """CRUD for documents with sharing-aware access control."""

    def get_queryset(self):
        return Document.objects.filter(
            Q(creator=self.request.user) |
            Q(shares__user=self.request.user)
        ).distinct()

    def get_serializer_class(self):
        if self.action == 'list':
            return DocumentListSerializer
        return DocumentDetailSerializer

    def get_permissions(self):
        if self.action in ('list', 'create'):
            return [IsAuthenticated()]
        return [IsAuthenticated(), IsCreatorOrShared()]

    def perform_create(self, serializer):
        serializer.save(creator=self.request.user)

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        if instance.creator != request.user:
            return Response(
                {'detail': 'Only the document creator can delete this document.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        self.perform_destroy(instance)
        return Response(status=status.HTTP_204_NO_CONTENT)

    def get_object(self):
        obj = super().get_object()
        self.check_object_permissions(self.request, obj)
        return obj

    @action(detail=True, methods=['post'])
    def share(self, request, pk=None):
        """Grant another registered user access to this document."""
        document = self.get_object()
        if document.creator != request.user:
            return Response(
                {'detail': 'Only the document creator can share.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = ShareCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data['email'].lower()
        permission = serializer.validated_data['permission']

        try:
            target = User.objects.get(email=email)
        except User.DoesNotExist:
            return Response(
                {'detail': 'No user found with that email. They must register first.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if target == request.user:
            return Response(
                {'detail': 'You cannot share a document with yourself.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        share, created = DocumentShare.objects.update_or_create(
            document=document,
            user=target,
            defaults={'permission': permission},
        )
        return Response({
            'detail': 'Access granted.',
            'share': {
                'id': share.id,
                'email': target.email,
                'permission': share.permission,
            },
        }, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def revoke(self, request, pk=None):
        """Remove a user's access to this document."""
        document = self.get_object()
        if document.creator != request.user:
            return Response(
                {'detail': 'Only the document creator can revoke access.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = RevokeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user_id = serializer.validated_data['user_id']

        deleted, _ = DocumentShare.objects.filter(
            document=document,
            user_id=user_id,
        ).delete()
        if not deleted:
            return Response(
                {'detail': 'That user does not have access to this document.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response({'detail': 'Access revoked.'}, status=status.HTTP_200_OK)

    @action(detail=True, methods=['post'])
    def upload(self, request, pk=None):
        """Upload a file and replace the document content with parsed TipTap JSON."""
        document = self.get_object()

        file = request.FILES.get('file')
        if not file:
            return Response(
                {'detail': 'No file provided. Send the file in the "file" field.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if file.size > 5 * 1024 * 1024:
            return Response(
                {'detail': 'File is too large. Maximum size is 5MB.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        from rest_framework.exceptions import ValidationError
        try:
            content = parse_upload(file)
        except ValidationError as e:
            return Response(
                {'detail': e.detail[0] if isinstance(e.detail, list) else e.detail},
                status=status.HTTP_400_BAD_REQUEST,
            )

        original_title = getattr(file, 'name', 'Document')
        stem = original_title.rsplit('.', 1)[0] if '.' in original_title else original_title
        document.title = stem
        document.content = content
        document.save()

        return Response(DocumentDetailSerializer(document, context={'request': request}).data)


def spa(request):
    """Serve the built React SPA at the root for production hosting.

    In development (no build), returns a helpful hint pointing to the Vite
    dev server. In production, serves client/dist/index.html.
    """
    index = settings.FRONTEND_BUILD_DIR / 'index.html'
    if index.exists():
        return HttpResponse(index.read_text(encoding='utf-8'), content_type='text/html')
    return HttpResponse(
        '<h1>Paperly API is running.</h1>'
        '<p>Frontend not built. Run <code>npm run build</code> in the client '
        'directory, or use the Vite dev server on :5173 in development.</p>',
        status=200,
    )
