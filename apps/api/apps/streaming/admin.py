from django.conf import settings
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.http import Http404, HttpResponseRedirect
from django.urls import path, reverse

from .models import Creator, Playlist, Video
from .services import import_playlist_videos
from .youtube import (
    MissingAPIKeyError,
    PlaylistNotFoundError,
    QuotaExceededError,
    YouTubeAPIError,
)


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
    change_form_template = "admin/streaming/playlist/change_form.html"

    @admin.display(description="Vidéos", ordering="videos__count")
    def video_count(self, obj):
        return obj.videos.count()

    def get_urls(self):
        urls = super().get_urls()
        custom = [
            path(
                "<int:object_id>/import-youtube/",
                self.admin_site.admin_view(self.import_youtube_view),
                name="streaming_playlist_import_youtube",
            ),
        ]
        return custom + urls

    def render_change_form(self, request, context, *args, **kwargs):
        # Indique au template si la clé API est dispo (sinon le bouton d'import
        # affiche un avertissement plutôt que d'échouer silencieusement).
        context["youtube_api_key_set"] = bool(settings.YOUTUBE_API_KEY)
        return super().render_change_form(request, context, *args, **kwargs)

    def import_youtube_view(self, request, object_id):
        if request.method != "POST":
            return HttpResponseRedirect(
                reverse("admin:streaming_playlist_change", args=[object_id])
            )

        playlist = self.get_object(request, object_id)
        if playlist is None:
            raise Http404
        if not self.has_change_permission(request, playlist):
            raise PermissionDenied

        youtube_playlist_id = request.POST.get("youtube_playlist_id", "").strip()
        if not youtube_playlist_id:
            messages.error(request, "ID playlist YouTube manquant.")
        else:
            try:
                result = import_playlist_videos(playlist, youtube_playlist_id)
            except MissingAPIKeyError:
                messages.error(
                    request,
                    "YOUTUBE_API_KEY n'est pas configurée. Voir apps/api/.env.example.",
                )
            except PlaylistNotFoundError:
                messages.error(
                    request,
                    f"Playlist YouTube introuvable : {youtube_playlist_id!r}.",
                )
            except QuotaExceededError:
                messages.error(
                    request,
                    "Quota YouTube dépassé. Réessayer demain (reset à 00:00 PT).",
                )
            except YouTubeAPIError as exc:
                messages.error(request, f"Erreur API YouTube : {exc}")
            else:
                msg = (
                    f"{result.created} vidéo(s) importée(s), "
                    f"{result.skipped_duplicates} déjà présente(s), "
                    f"{result.skipped_unavailable} privée(s)/supprimée(s)."
                )
                if result.created:
                    messages.success(request, msg)
                else:
                    messages.warning(request, msg)

        return HttpResponseRedirect(reverse("admin:streaming_playlist_change", args=[object_id]))


@admin.register(Video)
class VideoAdmin(admin.ModelAdmin):
    list_display = ("title", "playlist", "order", "youtube_id", "duration_seconds")
    list_filter = ("playlist__creator", "playlist__game")
    search_fields = ("title", "subtitle", "youtube_id", "playlist__name")
    autocomplete_fields = ("playlist",)
