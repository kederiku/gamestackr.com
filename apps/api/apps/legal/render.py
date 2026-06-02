"""Substitution des variables `{{ cle }}` dans les textes légaux."""

import re

# Affiché à la place d'une variable non renseignée — visible pour rappeler
# qu'une info légale obligatoire manque (plutôt qu'un trou invisible).
EMPTY_PLACEHOLDER = "[à compléter]"

_TOKEN_RE = re.compile(r"{{\s*(\w+)\s*}}")


def substitute(text: str, variables: dict[str, str]) -> str:
    """Remplace chaque `{{ cle }}` par sa valeur, ou par EMPTY_PLACEHOLDER si
    la variable est inconnue ou vide."""
    if not text:
        return text

    def _repl(match: re.Match) -> str:
        value = variables.get(match.group(1), "")
        return value if value else EMPTY_PLACEHOLDER

    return _TOKEN_RE.sub(_repl, text)
