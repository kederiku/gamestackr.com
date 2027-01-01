"""Contrats de découverte Django et chemins sérialisés par les migrations."""

import pytest
from catalogs import admin, models
from catalogs.storage import OverwriteStorage
from django.apps import apps
from django.contrib.admin import site
from django.db.migrations.writer import MigrationWriter

# Ordre d'enregistrement de l'admin. Les trois autres modèles se gèrent en inline.
ADMIN_MODELS = (
    "Game",
    "Genre",
    "Franchise",
    "Tag",
    "Company",
    "CompanyEvent",
    "CompanyNameHistory",
    "CompanyLogoHistory",
    "CompanyExternalLink",
    "Platform",
    "RatingOrganization",
    "AgeRating",
    "ContentDescriptor",
    "Asset",
    "GameRelease",
    "Country",
    "RegionGroup",
    "ReleaseAsset",
    "GameAlternativeName",
)


def test_catalog_models_and_history_are_public():
    names = {*ADMIN_MODELS, "GameCompany", "GameAgeRating", "GameExternalLink"}
    tracked = names - {
        "CompanyNameHistory",
        "CompanyLogoHistory",
        "Country",
        "RegionGroup",
        "GameCompany",
        "GameAgeRating",
    }
    expected = names | {f"Historical{name}" for name in tracked}
    registered = {m.__name__: m for m in apps.get_app_config("catalogs").get_models()}
    assert registered == {name: getattr(models, name) for name in expected}
    for name in tracked:
        historical = registered[f"Historical{name}"]
        assert registered[name].history.model is historical
        assert historical.__module__ == "catalogs.models"


def test_catalog_admin_registration():
    registered = [
        (model, type(model_admin))
        for model, model_admin in site._registry.items()
        if model._meta.app_label == "catalogs"
    ]
    assert registered == [
        (getattr(models, name), getattr(admin, f"{name}Admin")) for name in ADMIN_MODELS
    ]
    assert site.empty_value_display == "—"


def test_catalog_admin_forms_inlines_and_actions():
    assert admin.GameAdmin.inlines == (
        admin.AssetInline,
        admin.GameCompanyInline,
        admin.GameReleaseInline,
        admin.GameAgeRatingInline,
        admin.GameAlternativeNameInline,
        admin.GameExternalLinkInline,
    )
    assert admin.GameAdmin.actions == ("regenerate_all_variants", "publish_now", "unpublish_now")
    assert admin.CompanyAdmin.form is admin.CompanyAdminForm
    assert admin.CompanyAdmin.inlines == (
        admin.CompanyEventInline,
        admin.CompanyNameHistoryInline,
        admin.CompanyLogoHistoryInline,
        admin.CompanyExternalLinkInline,
    )
    assert admin.GameReleaseAdmin.form is admin.GameReleaseAdminForm
    assert admin.GameReleaseAdmin.inlines == (admin.ReleaseAssetInline,)
    assert admin.GameReleaseAdmin.actions == ("mark_as_released",)
    for media_admin in (admin.AssetAdmin, admin.ReleaseAssetAdmin):
        assert media_admin.actions == (admin._mark_for_regeneration,)
        assert media_admin.actions_row == ("regenerate_one",)
        assert admin.VariantsStatusFilter in media_admin.list_filter


@pytest.mark.parametrize(
    ("model", "field_name", "path"),
    [
        (models.Asset, "image", "asset_upload_to"),
        (models.ReleaseAsset, "image", "release_asset_upload_to"),
        (models.Country, "flag", "country_flag_upload_to"),
        (models.RegionGroup, "flag", "region_group_flag_upload_to"),
        (models.Company, "logo", "_company_logo_upload_to"),
        (models.CompanyLogoHistory, "image", "_company_logo_history_upload_to"),
        (models.AgeRating, "image", "_age_rating_image_path"),
        (models.ContentDescriptor, "image", "_content_descriptor_image_path"),
    ],
)
def test_upload_paths_in_migrations(model, field_name, path):
    field = model._meta.get_field(field_name)
    assert field.upload_to is getattr(models, path)
    assert MigrationWriter.serialize(field.upload_to)[0] == f"catalogs.models.{path}"
    if model in (models.Asset, models.ReleaseAsset, models.Company, models.CompanyLogoHistory):
        assert isinstance(models.asset_storage, OverwriteStorage)
        assert field.storage is models.asset_storage
