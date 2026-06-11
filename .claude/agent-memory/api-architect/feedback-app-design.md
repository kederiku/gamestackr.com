---
name: feedback-app-design
description: Décision d'archi — app "feedback" (ContactMessage + Report), anti-spam time-trap par signing, IP non stockée
metadata:
  type: project
---

App Django **`feedback`** cadrée le 2026-06-11 pour : page contact publique, signalement d'erreur (game/studio detail), signalement vidéo morte. Web + mobile. Décisions produit validées en amont par l'utilisateur (AllowAny, honeypot + time-trap + throttling DRF, pas de captcha).

**Why:** centraliser les soumissions entrantes du public (contact + reports) dans un domaine dédié, traitables en admin, sans polluer catalogs/streaming.

**How to apply:** quand on touche au contact ou aux signalements, c'est l'app `feedback`. Conventions actées :
- `ContactMessage` et `Report` héritent de `core.models.TimeStampedModel` (pas de SluggedModel — pas d'URL publique par objet). FK `user` nullable `SET_NULL`. FK cibles explicites nullables (`game`/`company`/`video`) plutôt que GenericForeignKey.
- **IP NON stockée** par défaut sur ces modèles : pas de base légale d'intérêt légitime aussi forte que pour le consentement RGPD (qui, lui, stocke l'IP via `GenericIPAddressField` + `users.utils.get_client_ip` — précédent existant). Minimisation RGPD.
- Anti-spam time-trap = token signé via `django.core.signing.TimestampSigner` (même famille que `users.auth.email_verification` qui utilise `signing.dumps/loads`), émis par un GET dédié, âge min ~3s / TTL max ~1h.
- Throttle : `throttle_scope` posé sur les vues (les `Exempt*RateThrottle` de `core/throttling.py` lisent le scope), nouveaux scopes dans `REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]` (base.py ~370-393). Exemption SSR = GET only, donc seul le GET du time-trap token est exempté, jamais les POST.
- Email admin notif = nouveau setting `CONTACT_NOTIFICATION_EMAIL` (env), envoi via `send_mail` sous `transaction.on_commit` + `fail_silently=True`.
- Admin = django-unfold (`UnfoldModelAdmin`), pattern `_SuperuserOnlyAdmin`-like de `legal/admin.py`.

Voir [[gen-types-drift-gotchas]] — tout serializer/viewset ajouté exige `make gen-types` + commit `openapi.ts` (gate CI api-types-drift).
