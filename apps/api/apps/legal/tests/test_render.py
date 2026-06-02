"""Tests unitaires de la substitution de variables (`legal.render`)."""

from legal.render import EMPTY_PLACEHOLDER, substitute


def test_known_variable_is_replaced():
    assert substitute("Contact : {{ email }}", {"email": "a@b.fr"}) == "Contact : a@b.fr"


def test_whitespace_in_token_is_tolerated():
    assert substitute("{{email}} {{  email  }}", {"email": "x"}) == "x x"


def test_unknown_variable_becomes_placeholder():
    assert substitute("{{ inconnu }}", {}) == EMPTY_PLACEHOLDER


def test_empty_value_becomes_placeholder():
    assert substitute("{{ nom }}", {"nom": ""}) == EMPTY_PLACEHOLDER


def test_value_containing_token_is_not_re_evaluated():
    # Une valeur qui contient elle-même un token n'est PAS ré-substituée
    # (re.sub fait une passe unique) → pas de récursion possible.
    out = substitute("{{ a }}", {"a": "{{ b }}", "b": "SECRET"})
    assert out == "{{ b }}"


def test_multiple_tokens_in_one_pass():
    out = substitute("{{ a }}-{{ b }}-{{ a }}", {"a": "1", "b": "2"})
    assert out == "1-2-1"


def test_malformed_token_is_left_untouched():
    # `{{ }}` (sans nom) ne matche pas la regex `\w+` → laissé tel quel.
    assert substitute("{{ }} {{}}", {}) == "{{ }} {{}}"


def test_empty_text_is_returned_as_is():
    assert substitute("", {"a": "x"}) == ""
