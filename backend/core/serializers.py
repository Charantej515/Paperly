from django.contrib.auth import get_user_model
from rest_framework import serializers

from .models import Document, DocumentShare, EmailOTP

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Minimal user representation returned to the frontend."""
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'display_name', 'date_joined']
        read_only_fields = fields

    def get_display_name(self, obj):
        if obj.first_name and obj.last_name:
            return f'{obj.first_name} {obj.last_name}'
        if obj.first_name:
            return obj.first_name
        if obj.last_name:
            return obj.last_name
        return obj.email.split('@')[0]


class ShareSerializer(serializers.ModelSerializer):
    """Represents a share, including the shared user's details."""
    user = UserSerializer(read_only=True)
    user_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.all(),
        source='user',
        write_only=True,
    )

    class Meta:
        model = DocumentShare
        fields = ['id', 'user', 'user_id', 'permission', 'created_at']
        read_only_fields = ['id', 'user', 'created_at']


class DocumentListSerializer(serializers.ModelSerializer):
    """List representation without full content (perf)."""
    permission = serializers.SerializerMethodField()
    creator = UserSerializer(read_only=True)
    share_count = serializers.IntegerField(source='shares.count', read_only=True)
    updated_at = serializers.DateTimeField(format='%Y-%m-%dT%H:%M:%SZ')

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'creator', 'permission', 'share_count',
            'created_at', 'updated_at',
        ]
        read_only_fields = fields

    def get_permission(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        if obj.creator_id == request.user.id:
            return 'creator'
        share = obj.shares.filter(user=request.user).first()
        return share.permission if share else None


class DocumentDetailSerializer(serializers.ModelSerializer):
    """Full representation including content and shares."""
    permission = serializers.SerializerMethodField()
    creator = UserSerializer(read_only=True)
    shares = ShareSerializer(many=True, read_only=True)
    share_count = serializers.IntegerField(source='shares.count', read_only=True)

    class Meta:
        model = Document
        fields = [
            'id', 'title', 'content', 'creator', 'permission',
            'shares', 'share_count', 'created_at', 'updated_at',
        ]
        read_only_fields = [
            'id', 'creator', 'permission', 'shares', 'share_count',
            'created_at', 'updated_at',
        ]

    def get_permission(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        if obj.creator_id == request.user.id:
            return 'creator'
        share = obj.shares.filter(user=request.user).first()
        return share.permission if share else None


class ShareCreateSerializer(serializers.Serializer):
    """Body for granting access to a document."""
    email = serializers.EmailField()
    permission = serializers.ChoiceField(choices=DocumentShare.PERMISSION_CHOICES)


class RevokeSerializer(serializers.Serializer):
    """Body for revoking access to a document."""
    user_id = serializers.IntegerField()


class RegisterSerializer(serializers.Serializer):
    """Request OTP for registration."""
    email = serializers.EmailField()


class VerifyOTPSerializer(serializers.Serializer):
    """Verify OTP for registration, activating the user with a password."""
    email = serializers.EmailField()
    code = serializers.CharField(min_length=6, max_length=6)
    first_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    last_name = serializers.CharField(required=False, allow_blank=True, max_length=150)
    password = serializers.CharField(write_only=True, min_length=8)
    confirm_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        if attrs['password'] != attrs['confirm_password']:
            raise serializers.ValidationError({'confirm_password': 'Passwords do not match.'})
        if attrs['password'] == attrs['email']:
            raise serializers.ValidationError({'password': 'Password cannot be the same as your email.'})
        return attrs


class UserSearchSerializer(serializers.ModelSerializer):
    display_name = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ['id', 'email', 'first_name', 'last_name', 'display_name']
        read_only_fields = fields

    def get_display_name(self, obj):
        if obj.first_name and obj.last_name:
            return f'{obj.first_name} {obj.last_name}'
        if obj.first_name:
            return obj.first_name
        if obj.last_name:
            return obj.last_name
        return obj.email.split('@')[0]
