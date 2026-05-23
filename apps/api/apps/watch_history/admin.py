from django.contrib import admin

from .models import WatchSession


@admin.register(WatchSession)
class WatchSessionAdmin(admin.ModelAdmin):
    list_display = ("user", "video", "progress_seconds", "completed", "updated_at")
    list_filter = ("completed",)
    search_fields = ("user__username", "user__email", "video__youtube_id", "video__title")
    autocomplete_fields = ("user", "video")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-updated_at",)
