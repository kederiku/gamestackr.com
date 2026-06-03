import contextlib

from django.core.files.storage import FileSystemStorage


class OverwriteStorage(FileSystemStorage):
    """Écrase silencieusement le fichier existant au lieu de suffixer le nom.

    Combiné à un upload_to déterministe (<type>_<order>.<ext>) et à django-cleanup,
    cela garantit que :
    - le path du fichier reflète exactement les attributs métier (pas de suffix random)
    - lors d'un ré-upload de la même image, l'ancien fichier est remplacé proprement
    - lors d'un changement de type/order, le rename effectué dans Asset.save() laisse
      django-cleanup supprimer l'ancien fichier au commit suivant.
    """

    def get_available_name(self, name: str, max_length: int | None = None) -> str:
        # On supprime sans `exists()` préalable : le check séparé créait une
        # fenêtre TOCTOU (le fichier pouvait disparaître entre `exists()` et
        # `delete()`). `FileSystemStorage.delete()` est déjà idempotent (no-op si
        # absent) ; on enveloppe quand même la course résiduelle (un autre
        # process supprime juste avant notre `os.remove`) pour rester robuste.
        # NB : sur un backend object-storage sans suppression atomique, deux
        # uploads concurrents du même `name` peuvent encore se chevaucher — la
        # garantie « écraser » tient, l'ordre du dernier writer gagnant non.
        with contextlib.suppress(FileNotFoundError):
            self.delete(name)
        return name
