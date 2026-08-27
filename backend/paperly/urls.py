from django.contrib import admin
from django.urls import include, path, re_path

from core.views import spa

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', include('core.urls')),
]

# Serve the built React SPA (client/dist) at every non-API route in production.
urlpatterns += [
    re_path(r'^(?!api/|admin/|static/).*', spa, name='spa'),
]
