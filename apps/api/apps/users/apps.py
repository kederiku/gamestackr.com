from django.apps import AppConfig


class UsersConfig(AppConfig):
    name = "users"

    def ready(self):
        # drf-spectacular enregistre les extensions à l'import.
        from .auth import schema  # noqa: F401
