from django.contrib import admin

from .models import Asset, Franchise, Game, Genre


class AssetInline(admin.TabularInline):
    model = Asset
    extra = 1
    fields = ("type", "image", "alt_text", "order")


@admin.register(Game)
class GameAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "updated_at")
    search_fields = ("name", "slug")
    list_filter = ("genres", "franchises")
    prepopulated_fields = {"slug": ("name",)}
    filter_horizontal = ("genres", "franchises")
    inlines = (AssetInline,)


@admin.register(Genre)
class GenreAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Franchise)
class FranchiseAdmin(admin.ModelAdmin):
    list_display = ("name", "slug")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = ("game", "type", "order", "updated_at")
    list_filter = ("type",)
    search_fields = ("game__name",)
    autocomplete_fields = ("game",)
