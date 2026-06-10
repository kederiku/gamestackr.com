"""Factories factory-boy partagées par les tests de toutes les apps.

L'empilement Game → Creator → Playlist → Video est requis par les tests de
favorites, watch_history, streaming et users : ces factories en sont la
source unique (avant : 4 conftest qui le reconstruisaient à la main, avec des
dérives — favorites forçait `published_at`, watch_history non).

Principes :
- une factory ne fixe que les champs requis + ceux qui pilotent la visibilité
  publique (`Game.published_at`, `Playlist.is_visible`), avec des valeurs
  neutres et uniques (`Sequence`) ;
- les fixtures locales de chaque app passent leurs valeurs métier
  explicitement — les factories ne portent aucune sémantique de scénario.
"""

import factory
from catalogs.models import Game
from django.utils import timezone
from factory.django import DjangoModelFactory
from streaming.models import Creator, Playlist, Video


class GameFactory(DjangoModelFactory):
    class Meta:
        model = Game

    name = factory.Sequence(lambda n: f"Game {n}")
    # Publié par défaut — même valeur que le default du modèle (`timezone.now`),
    # mais EXPLICITE : un jeu de test est visible côté API publique sauf
    # `published_at=None` demandé (brouillon, exclu par GameQuerySet.published()).
    published_at = factory.LazyFunction(timezone.now)


class CreatorFactory(DjangoModelFactory):
    class Meta:
        model = Creator

    name = factory.Sequence(lambda n: f"Creator {n}")
    channel_url = factory.Sequence(lambda n: f"https://youtube.com/@creator{n}")


class PlaylistFactory(DjangoModelFactory):
    class Meta:
        model = Playlist

    name = factory.Sequence(lambda n: f"Playlist {n}")
    creator = factory.SubFactory(CreatorFactory)
    game = factory.SubFactory(GameFactory)
    # Visible par défaut — même valeur que le default du modèle, mais explicite
    # (la visibilité pilote tout le filtrage public côté streaming/favorites).
    is_visible = True


class VideoFactory(DjangoModelFactory):
    class Meta:
        model = Video

    playlist = factory.SubFactory(PlaylistFactory)
    # 11 caractères, comme un vrai ID YouTube (YOUTUBE_ID_MAX_LENGTH).
    youtube_id = factory.Sequence(lambda n: f"vid{n:08d}")
    duration_seconds = 600
    title = factory.Sequence(lambda n: f"Episode {n}")
    order = 0
