import pytest
from django.contrib.auth import get_user_model

User = get_user_model()


@pytest.fixture
def superuser(db):
    return User.objects.create_superuser(username="root", email="root@example.com", password="pw")


@pytest.fixture
def staff_user(db):
    return User.objects.create_user(
        username="staff", email="staff@example.com", password="pw", is_staff=True
    )
