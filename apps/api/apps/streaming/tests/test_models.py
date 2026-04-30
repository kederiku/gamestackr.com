import pytest
from django.db import IntegrityError
from streaming.models import Creator, Video


@pytest.mark.django_db
class TestCreatorSlug:
    def test_slug_auto_generated_from_name(self):
        creator = Creator.objects.create(
            name="Alice Plays Games",
            channel_url="https://youtube.com/@alice",
        )
        assert creator.slug == "alice-plays-games"

    def test_custom_slug_respected(self):
        creator = Creator.objects.create(
            name="Alice",
            slug="alice-the-second",
            channel_url="https://youtube.com/@alice2",
        )
        assert creator.slug == "alice-the-second"

    def test_str_returns_name(self, creator_alice):
        assert str(creator_alice) == "Alice Plays"


@pytest.mark.django_db
class TestPlaylistOrdering:
    def test_videos_ordered_by_order_field(self, witcher_playlist):
        ids = list(witcher_playlist.videos.values_list("youtube_id", flat=True))
        assert ids == ["abc12345678", "def98765432"]

    def test_str_includes_creator(self, witcher_playlist):
        assert "Witcher Walkthrough" in str(witcher_playlist)
        assert "Alice Plays" in str(witcher_playlist)


@pytest.mark.django_db
class TestVideoUniqueness:
    def test_same_youtube_id_in_same_playlist_raises(self, witcher_playlist):
        with pytest.raises(IntegrityError):
            Video.objects.create(
                playlist=witcher_playlist,
                youtube_id="abc12345678",  # déjà présent
                duration_seconds=100,
                title="Doublon",
                order=2,
            )

    def test_same_youtube_id_in_different_playlists_allowed(
        self, db, creator_alice, creator_bob, game_witcher
    ):
        p1 = witcher = creator_alice.playlists.create(
            name="P1", game=game_witcher
        )
        p2 = creator_bob.playlists.create(name="P2", game=game_witcher)
        Video.objects.create(playlist=p1, youtube_id="shared00000", duration_seconds=10, title="A")
        Video.objects.create(playlist=p2, youtube_id="shared00000", duration_seconds=20, title="B")
        assert Video.objects.filter(youtube_id="shared00000").count() == 2
        assert witcher  # silence linter

    def test_video_str(self, witcher_playlist):
        first = witcher_playlist.videos.first()
        assert "Partie 1" in str(first)
        assert "abc12345678" in str(first)
