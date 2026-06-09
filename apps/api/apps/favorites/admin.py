from django.contrib import admin

from .models import Favorite


@admin.register(Favorite)
class FavoriteAdmin(admin.ModelAdmin):
    list_display = ("user", "kind", "game", "video", "created_at")
    list_filter = (("game", admin.EmptyFieldListFilter),)
    search_fields = (
        "user__username",
        "user__email",
        "game__name",
        "game__slug",
        "video__subtitle",
        "video__youtube_id",
    )
    autocomplete_fields = ("user", "game", "video")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)

    @admin.display(description="Type")
    def kind(self, obj: Favorite) -> str:
        return obj.kind
