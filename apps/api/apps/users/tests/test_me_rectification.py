"""Tests de la rectification du profil — `PATCH /v1/me/` (RGPD art. 16)."""


def test_patch_unauthenticated_returns_401(api_client):
    assert api_client.patch("/v1/me/", {"first_name": "X"}, format="json").status_code == 401


def test_patch_updates_first_and_last_name(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    response = api_client.patch(
        "/v1/me/", {"first_name": "Alice", "last_name": "Liddell"}, format="json"
    )
    assert response.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.first_name == "Alice"
    assert user_alice.last_name == "Liddell"


def test_patch_updates_email(api_client, user_alice):
    # La branche auth-improvements exige current_password pour changer l'email
    # (guard anti-takeover : cf. UserUpdateSerializer). Sans mot de passe → 400.
    api_client.force_authenticate(user=user_alice)
    response_no_pw = api_client.patch("/v1/me/", {"email": "new@example.com"}, format="json")
    assert response_no_pw.status_code == 400

    # Avec le bon mot de passe → 200 et email mis à jour.
    response_ok = api_client.patch(
        "/v1/me/", {"email": "new@example.com", "current_password": "pw"}, format="json"
    )
    assert response_ok.status_code == 200
    user_alice.refresh_from_db()
    assert user_alice.email == "new@example.com"


def test_patch_rejects_email_already_taken(api_client, user_alice, user_bob):
    api_client.force_authenticate(user=user_alice)
    # bob@example.com est déjà pris (insensible à la casse).
    response = api_client.patch("/v1/me/", {"email": "BOB@example.com"}, format="json")
    assert response.status_code == 400
    user_alice.refresh_from_db()
    assert user_alice.email == "alice@example.com"


def test_patch_cannot_change_username(api_client, user_alice):
    api_client.force_authenticate(user=user_alice)
    api_client.patch("/v1/me/", {"username": "hacker"}, format="json")
    user_alice.refresh_from_db()
    # `username` n'est pas dans le serializer de rectification → ignoré.
    assert user_alice.username == "alice"
