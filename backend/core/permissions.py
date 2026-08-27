from rest_framework.permissions import BasePermission, SAFE_METHODS

from .models import DocumentShare


class IsCreatorOrShared(BasePermission):
    """Allow access if the user is the document creator OR has a share.

    - Creator: full access.
    - Shared viewer: read-only.
    - Shared editor: read + write (but cannot delete or manage shares).
    - Others: denied.
    """

    def has_object_permission(self, request, view, obj):
        if request.user == obj.creator:
            return True

        share = DocumentShare.objects.filter(
            document=obj,
            user=request.user,
        ).first()
        if not share:
            return False
        if request.method in SAFE_METHODS:
            return True
        return share.permission == 'edit'


class IsCreator(BasePermission):
    """Creator-only permission (delete, share, revoke)."""

    def has_object_permission(self, request, view, obj):
        return request.user == obj.creator
