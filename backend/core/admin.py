from django.contrib import admin

from .models import Document, DocumentShare, EmailOTP, User

admin.site.register(User)
admin.site.register(Document)
admin.site.register(DocumentShare)
admin.site.register(EmailOTP)
