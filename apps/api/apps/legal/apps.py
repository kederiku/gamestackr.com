from django.apps import AppConfig


class LegalConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "legal"

    def ready(self) -> None:
        from . import signals  # noqa: F401
