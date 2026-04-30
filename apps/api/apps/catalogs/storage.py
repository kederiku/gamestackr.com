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
        if self.exists(name):
            self.delete(name)
        return name
