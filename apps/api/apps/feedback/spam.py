"""Anti-spam sans captcha ni dépendance externe : honeypot + time-trap.

Deux défenses complémentaires, en plus des throttles DRF (scopes `contact`
et `report`) :

- **Honeypot** : les formulaires web embarquent un champ `website` invisible
  (hors viewport + aria-hidden). Un humain ne le remplit jamais ; les bots qui
  remplissent tout le DOM, si. Rempli → la vue répond un faux succès sans rien
  enregistrer (le bot ne sait pas qu'il est détecté). Le mobile envoie le champ
  vide (shape de payload unique web/mobile).

- **Time-trap** : le client récupère un token signé (GET /v1/feedback/form-token/)
  au montage du formulaire et le renvoie au POST. Un POST direct sans GET n'a
  pas de token ; un POST < FEEDBACK_FORM_TOKEN_MIN_AGE secondes après émission
  est un bot (un humain met plusieurs secondes à remplir un formulaire). TTL
  max pour empêcher la réutilisation indéfinie d'un token moissonné. Sans état
  ni stockage : `django.core.signing`, même approche que la vérification
  d'email (users/auth/email_verification.py).

⚠️ Ne pas documenter ces mécaniques dans les docstrings de serializers/vues :
elles deviennent des descriptions OpenAPI publiques (drf-spectacular).
"""

import time

from django.conf import settings
from django.core import signing

_SALT = "feedback.form-token"

HONEYPOT_FIELD = "website"


def generate_form_token() -> str:
    """Token signé portant son instant d'émission (auto-expirant)."""
    return signing.dumps({"iat": int(time.time())}, salt=_SALT)


def read_form_token_age(token: str) -> int:
    """Âge du token en secondes.

    Lève `signing.BadSignature` (token forgé) ou `signing.SignatureExpired`
    (TTL max dépassé) — à transformer en erreur de validation côté serializer.
    """
    data = signing.loads(token, salt=_SALT, max_age=settings.FEEDBACK_FORM_TOKEN_MAX_AGE)
    return max(0, int(time.time()) - int(data["iat"]))
