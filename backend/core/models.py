from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models


class UserManager(BaseUserManager):
    """Custom manager for email-based user model (no username)."""

    use_in_migrations = True

    def _create_user(self, email, password, **extra_fields):
        if not email:
            raise ValueError('The email must be set')
        email = self.normalize_email(email)
        user = self.model(email=email, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', False)
        extra_fields.setdefault('is_superuser', False)
        return self._create_user(email, password, **extra_fields)

    def create_superuser(self, email, password=None, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
        return self._create_user(email, password, **extra_fields)


class User(AbstractUser):
    """Custom user model built on Django's AbstractUser.

    Email is the login identifier (USERNAME_FIELD); username is removed.
    is_active is set to False until a registration OTP is verified.
    """
    username = None
    email = models.EmailField(unique=True)
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = []

    objects = UserManager()

    class Meta:
        swappable = 'AUTH_USER_MODEL'

    def __str__(self):
        return self.email


class Document(models.Model):
    """A collaborative document. Content is stored as TipTap JSON."""
    title = models.CharField(max_length=255, default='Untitled')
    content = models.JSONField(default=dict)
    creator = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='created_documents',
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = 'document'
        ordering = ['-updated_at']
        indexes = [
            models.Index(fields=['creator', '-updated_at']),
        ]

    def __str__(self):
        return self.title


class DocumentShare(models.Model):
    """Links a user to a document with a permission level (view/edit)."""
    PERMISSION_CHOICES = [
        ('view', 'View'),
        ('edit', 'Edit'),
    ]

    document = models.ForeignKey(
        Document,
        on_delete=models.CASCADE,
        related_name='shares',
    )
    user = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name='shared_documents',
    )
    permission = models.CharField(max_length=10, choices=PERMISSION_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'document_share'
        unique_together = ['document', 'user']
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['document']),
        ]

    def __str__(self):
        return f'{self.user.email} -> {self.document.title} ({self.permission})'


class EmailOTP(models.Model):
    """One-time passcode used for registration/login verification."""
    PURPOSE_CHOICES = [
        ('register', 'Register'),
        ('login', 'Login'),
        ('reset', 'Reset Password'),
    ]

    email = models.EmailField()
    code = models.CharField(max_length=6)
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES)
    expires_at = models.DateTimeField()
    used = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = 'email_otp'
        indexes = [
            models.Index(fields=['email', 'purpose']),
            models.Index(fields=['expires_at']),
        ]

    def __str__(self):
        return f'{self.email} - {self.code}'
