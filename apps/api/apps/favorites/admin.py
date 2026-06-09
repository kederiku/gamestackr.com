from django.contrib import admin

from .models import Favorite


@admin.register(Favorite)
class FavoriteAdmin(admin.ModelAdmin):
    list_display = ("user", "kind", "game", "playlist", "created_at")
    list_filter = (("game", admin.EmptyFieldListFilter),)
    search_fields = (
        "user__username",
        "user__email",
        "game__name",
        "game__slug",
        "playlist__name",
    )
    autocomplete_fields = ("user", "game", "playlist")
    readonly_fields = ("created_at", "updated_at")
    ordering = ("-created_at",)

    @admin.display(description="Type")
    def kind(self, obj: Favorite) -> str:
        return obj.kind
