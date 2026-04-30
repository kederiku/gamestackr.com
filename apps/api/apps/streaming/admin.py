from django.contrib import admin

from .models import Creator, Playlist, Video


class VideoInline(admin.TabularInline):
    model = Video
    extra = 1
    fields = ("order", "youtube_id", "duration_seconds", "title", "subtitle", "thumbnail_url")
    ordering = ("order",)


@admin.register(Creator)
class CreatorAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "channel_url", "updated_at")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Playlist)
class PlaylistAdmin(admin.ModelAdmin):
    list_display = ("name", "creator", "game", "video_count", "updated_at")
    list_filter = ("creator", "game")
    search_fields = ("name", "creator__name", "game__name")
    autocomplete_fields = ("creator", "game")
    inlines = (VideoInline,)

    @admin.display(description="Vidéos", ordering="videos__count")
    def video_count(self, obj):
        return obj.videos.count()


@admin.register(Video)
class VideoAdmin(admin.ModelAdmin):
    list_display = ("title", "playlist", "order", "youtube_id", "duration_seconds")
    list_filter = ("playlist__creator", "playlist__game")
    search_fields = ("title", "subtitle", "youtube_id", "playlist__name")
    autocomplete_fields = ("playlist",)
