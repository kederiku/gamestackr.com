import pytest
from catalogs.models import Company
from feedback.spam import generate_form_token

from testing.factories import GameFactory, VideoFactory


@pytest.fixture
def game(db):
    return GameFactory()


@pytest.fixture
def company(db):
    return Company.objects.create(name="Studio Test")


@pytest.fixture
def video(db):
    return VideoFactory()


@pytest.fixture
def form_token(settings) -> str:
    """Token time-trap accepté immédiatement (âge minimal à 0 pour les tests).

    Les tests qui valident la mécanique time-trap elle-même n'utilisent PAS
    cette fixture : ils génèrent leur token avec les settings qu'ils contrôlent
    (cf. test_spam_protection.py).
    """
    settings.FEEDBACK_FORM_TOKEN_MIN_AGE = 0
    return generate_form_token()
