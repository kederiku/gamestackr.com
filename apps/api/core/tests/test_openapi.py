"""Contrat OpenAPI consommé par les clients web et mobile."""

import json
from io import StringIO

import pytest
from django.core.management import call_command


@pytest.fixture(scope="module")
def schema():
    # Génération à froid, sans passer par le cache HTTP de /v1/schema/.
    output = StringIO()
    call_command(
        "spectacular", format="openapi-json", validate=True, fail_on_warn=True, stdout=output
    )
    return json.loads(output.getvalue())


def _json_schema(schema, body):
    ref = body["content"]["application/json"]["schema"]["$ref"]
    return schema["components"]["schemas"][ref.split("/")[-1]]


def test_cookie_and_bearer_are_alternatives_and_public_routes_stay_public(schema):
    schemes = schema["components"]["securitySchemes"]
    assert schemes["cookieAuth"]["in"] == "cookie"
    assert schemes["cookieAuth"]["name"] == "access_token"
    assert schemes["jwtAuth"]["scheme"] == "bearer"

    private = schema["paths"]["/v1/me/"]["get"]["security"]
    assert {"cookieAuth": []} in private
    assert {"jwtAuth": []} in private
    assert {} not in private
    assert {} in schema["paths"]["/v1/games/"]["get"]["security"]


def test_web_session_uses_refresh_cookie_without_a_request_body(schema):
    refresh = schema["paths"]["/v1/auth/web/refresh/"]["post"]
    logout = schema["paths"]["/v1/auth/web/logout/"]["post"]
    for operation, required in ((refresh, True), (logout, False)):
        assert "requestBody" not in operation
        cookie = next(p for p in operation["parameters"] if p["in"] == "cookie")
        assert cookie["name"] == "refresh_token"
        assert cookie.get("required", False) is required

    assert _json_schema(schema, refresh["responses"]["200"])["required"] == ["ok"]
    assert _json_schema(schema, refresh["responses"]["401"])["required"] == ["detail"]
    assert "content" not in logout["responses"]["204"]


def test_verification_code_response_is_distinct_from_legacy_token_input(schema):
    legacy = schema["paths"]["/v1/auth/verify-email/"]["post"]
    request_code = schema["paths"]["/v1/auth/verify-email/request/"]["post"]
    assert _json_schema(schema, legacy["requestBody"])["required"] == ["token"]
    assert _json_schema(schema, request_code["responses"]["200"])["required"] == ["detail"]


def test_barcode_returns_the_game_and_cover_list(schema):
    responses = schema["paths"]["/v1/releases/by-barcode/{barcode}/"]["get"]["responses"]
    error = _json_schema(schema, responses["404"])
    assert "detail" in error["required"]
    assert error["properties"]["detail"]["type"] == "string"
    fields = _json_schema(schema, responses["200"])["properties"]
    assert fields["covers"]["type"] == "array"
    assert fields["covers"]["items"]["$ref"] == "#/components/schemas/ReleaseAsset"
    game_ref = fields["game"]["allOf"][0]["$ref"]
    game = schema["components"]["schemas"][game_ref.split("/")[-1]]
    assert {"id", "name", "slug", "category", "first_release_year"} <= set(game["required"])
    assert game["properties"]["first_release_year"]["nullable"] is True


def test_country_accepts_repeated_codes(schema):
    games = schema["paths"]["/v1/games/"]["get"]
    country = next(p for p in games["parameters"] if p["name"] == "country")
    assert country["explode"] is True
    assert country["schema"]["type"] == "array"
    assert country["schema"]["items"]["type"] == "string"


@pytest.mark.parametrize(("suffix", "method"), [("", "delete"), ("reset/", "post")])
def test_session_ids_are_numeric(schema, suffix, method):
    operation = schema["paths"]["/v1/me/watch-sessions/{id}/" + suffix][method]
    session_id = next(p for p in operation["parameters"] if p["name"] == "id")
    assert session_id["schema"]["type"] == "integer"


def test_watch_session_upsert_returns_a_session_on_update_and_creation(schema):
    responses = schema["paths"]["/v1/me/watch-sessions/"]["post"]["responses"]
    for code in ("200", "201"):
        assert (
            _json_schema(schema, responses[code]) == schema["components"]["schemas"]["WatchSession"]
        )


def test_reset_does_not_require_a_new_watch_session(schema):
    reset = schema["paths"]["/v1/me/watch-sessions/{id}/reset/"]["post"]
    assert "requestBody" not in reset


def test_bulk_returns_an_unpaginated_session_list(schema):
    bulk = schema["paths"]["/v1/me/watch-sessions/bulk/"]["post"]
    body = bulk["responses"]["200"]["content"]["application/json"]["schema"]
    assert body["type"] == "array"
    assert body["items"]["$ref"] == "#/components/schemas/WatchSession"
