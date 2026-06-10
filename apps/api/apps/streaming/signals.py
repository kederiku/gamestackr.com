"""Signals streaming.

Maintient la dénormalisation `Game.is_listable` (catalogs) : un jeu hors
MAIN_GAME/COLLECTION n'est listable que s'il a ≥1 playlist visible. Tout
create / delete / changement de `is_visible` d'une playlist peut donc flipper
la listabilité de son jeu → on recalcule la valeur dérivée par un `update()`
direct (pas de `Game.save()`, donc pas de re-déclenchement du pre_save Game).
"""

from catalogs.models import Game
from django.db.models.signals import post_delete, post_save
from django.dispatch import receiver

from .models import Playlist


@receiver(post_save, sender=Playlist)
@receiver(post_delete, sender=Playlist)
def _playlist_sync_game_is_listable(sender, instance: Playlist, **kwargs) -> None:
    # On relit le jeu (plutôt que `instance.game`) pour gérer proprement le
    # post_delete pendant un cascade de suppression du jeu : si le jeu n'existe
    # plus, il n'y a rien à resynchroniser.
    game = Game.objects.filter(pk=instance.game_id).first()
    if game is None:
        return
    Game.objects.filter(pk=game.pk).update(is_listable=game.compute_is_listable())
