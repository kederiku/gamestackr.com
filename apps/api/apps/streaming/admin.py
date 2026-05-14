from django.conf import settings
from django.contrib import admin, messages
from django.core.exceptions import PermissionDenied
from django.db.models import Count
from django.http import Http404, HttpResponseRedirect
from django.urls import path, reverse
from unfold.admin import ModelAdmin, TabularInline
from unfold.decorators import display

from core.admin.mixins import ExtraOnCreateOnlyInline, UpdatedAtOrderingMixin
from core.admin.widgets import thumbnail_from_url, youtube_video_link

from .models import Creator, Playlist, Video
from .services import import_playlist_videos
from .youtube import (
    MissingAPIKeyError,
    PlaylistNotFoundError,
    QuotaExceededError,
    YouTubeAPIError,
)


class VideoInline(ExtraOnCreateOnlyInline, TabularInline):
    model = Video
    fields = ("order", "youtube_id", "duration_seconds", "title", "subtitle", "thumbnail_url")
    ordering = ("order",)
    show_change_link = True
    tab = True


@admin.register(Creator)
class CreatorAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = ("avatar_thumb", "name", "slug", "channel_link", "updated_at")
    search_fields = ("name", "slug")
    prepopulated_fields = {"slug": ("name",)}

    @display(description="Avatar")
    def avatar_thumb(self, obj):
        return thumbnail_from_url(obj.avatar_url, size=40)

    @display(description="Chaîne YouTube")
    def channel_link(self, obj):
        # `channel_url` est validé en URLField au save : safe pour un <a href>.
        from django.utils.html import format_html

        if not obj.channel_url:
            return "—"
        return format_html(
            '<a href="{}" target="_blank" rel="noopener noreferrer">Ouvrir ↗</a>',
            obj.channel_url,
        )


@admin.register(Playlist)
class PlaylistAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = ("name", "creator", "game", "video_count", "updated_at")
    list_filter = ("creator", "game")
    search_fields = ("name", "creator__name", "game__name")
    search_help_text = "Recherche par nom de playlist, créateur ou jeu."
    autocomplete_fields = ("creator", "game")
    inlines = (VideoInline,)
    list_select_related = ("creator", "game")
    compressed_fields = True
    warn_unsaved_form = True
    change_form_template = "admin/streaming/playlist/change_form.html"

    def get_queryset(self, request):
        # Annote videos__count en 1 query au lieu d'1 SQL par ligne pour
        # PlaylistAdmin.video_count(). Critique sur changelist large.
        return super().get_queryset(request).annotate(_videos_total=Count("videos"))

    @display(description="Vidéos", ordering="_videos_total")
    def video_count(self, obj):
        return getattr(obj, "_videos_total", obj.videos.count())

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
class VideoAdmin(UpdatedAtOrderingMixin, ModelAdmin):
    list_display = (
        "thumb",
        "title",
        "playlist",
        "order",
        "youtube_link_display",
        "duration_seconds",
    )
    list_filter = ("playlist__creator", "playlist__game")
    # `=youtube_id` : 11 chars exactes, indexable. Match instantané.
    search_fields = ("title", "subtitle", "=youtube_id", "playlist__name")
    search_help_text = "Recherche par titre, sous-titre, ID YouTube exact, ou nom de playlist."
    autocomplete_fields = ("playlist",)
    list_select_related = ("playlist", "playlist__creator", "playlist__game")
    list_editable = ("order",)
    show_full_result_count = False

    @display(description="Aperçu")
    def thumb(self, obj):
        return thumbnail_from_url(obj.thumbnail_url, size=48)

    @display(description="YouTube")
    def youtube_link_display(self, obj):
        return youtube_video_link(obj.youtube_id)
