"""Seed initial des 4 documents légaux + leurs variables.

Contenu porté depuis `apps/web/src/content/legal/*.ts` (qui sont supprimés
en parallèle côté web). Les anciens marqueurs `[À COMPLÉTER: …]` deviennent des
variables `{{ … }}` substituées au rendu. Idempotent (get_or_create)."""

from django.db import migrations

VARIABLES = [
    (
        "editeur_nom",
        "Nom / pseudonyme de l'éditeur",
        "Nom ou pseudonyme affiché dans les mentions légales et la politique de confidentialité.",
    ),
    (
        "contact_email",
        "E-mail de contact / RGPD",
        "Adresse e-mail à laquelle les utilisateurs exercent leurs droits.",
    ),
    ("duree_logs", "Durée de conservation des logs", "Ex. « 12 mois »."),
    ("duree_inactivite", "Durée d'inactivité avant suppression du compte", "Ex. « 3 ans »."),
]

PRIVACY_SECTIONS = [
    (
        "responsable",
        "Responsable du traitement",
        """Gamestackr est un projet personnel édité par un **particulier à titre non professionnel** (sans but lucratif). Le responsable du traitement est donc une personne physique.

- Nom ou pseudonyme : `{{ editeur_nom }}`
- E-mail de contact RGPD : `{{ contact_email }}`

**Délégué à la protection des données (DPO)**

Aucun DPO n'est désigné : la désignation n'est pas obligatoire ici (pas de traitement à grande échelle ni de données sensibles). Pour toute question relative à vos données, écrivez à l'adresse de contact ci-dessus.""",
    ),
    (
        "donnees",
        "Données collectées",
        """Gamestackr collecte uniquement les données nécessaires au fonctionnement du service.

**Données de compte**

- Nom d'utilisateur
- Adresse e-mail
- Mot de passe (haché PBKDF2 — jamais stocké en clair)

**Données d'usage et d'historique**

- Vidéos vues (identifiant de la vidéo)
- Progression de visionnage (temps en secondes)

**Données techniques**

- Adresse IP (logs serveur)
- User-agent du navigateur ou de l'application
- Horodatage des requêtes
- Cookies de session httpOnly (`access_token`, `refresh_token`) — web uniquement

**Monitoring d'erreurs (Sentry)**

Sentry reçoit les traces d'erreurs applicatives. L'option `send_default_pii` est désactivée : **aucune donnée personnelle identifiable (PII) n'est transmise à Sentry**.

Gamestackr ne collecte **aucune donnée de navigation à des fins publicitaires ou de mesure d'audience**.""",
    ),
    (
        "finalites",
        "Finalités et bases légales",
        """| Finalité | Données concernées | Base légale (RGPD art. 6) |
|---|---|---|
| Création et gestion du compte utilisateur | E-mail, nom d'utilisateur, mot de passe haché | Exécution du contrat (art. 6.1.b) |
| Fourniture du service (authentification, accès aux fonctions) | Cookies de session, tokens JWT | Exécution du contrat (art. 6.1.b) |
| Historique de visionnage et progression | Vidéos vues, progression en secondes | Exécution du contrat (art. 6.1.b) / intérêt légitime (personnalisation) |
| Sécurité et débogage | Logs IP/user-agent/horodatage, traces Sentry | Intérêt légitime (art. 6.1.f) — sécurité du service |""",
    ),
    (
        "destinataires",
        "Destinataires et sous-traitants",
        """| Sous-traitant | Rôle | Localisation | Transfert hors UE |
|---|---|---|---|
| **o2switch** | Hébergement (serveur web, base de données MariaDB, cache Redis) | France (UE) | Non |
| **Sentry** | Monitoring d'erreurs applicatives (PII désactivée) | UE (région EU) | Non |
| **YouTube / Google** | Lecture des vidéos intégrées (voir section [Vidéos YouTube intégrées](#youtube)) | USA | Oui — voir section [Transferts hors UE](#transferts) |

Aucune donnée n'est vendue, louée ou cédée à des tiers à des fins commerciales.""",
    ),
    (
        "conservation",
        "Durées de conservation",
        """| Donnée | Durée de conservation |
|---|---|
| Compte utilisateur (e-mail, nom, mot de passe haché) | Jusqu'à suppression du compte par l'utilisateur, ou après `{{ duree_inactivite }}` d'inactivité |
| Historique de visionnage et progression | Supprimé en cascade à la suppression du compte |
| `access_token` (cookie session web) | ~15 minutes (expiration JWT) |
| `refresh_token` (cookie session web) | 7 jours |
| JWT mobile (SecureStore) | 7 jours (refresh) / ~15 minutes (access) |
| Logs serveur (IP, user-agent, horodatage) | `{{ duree_logs }}` |
| Traces Sentry (sans PII) | Selon la politique de rétention Sentry configurée |

À l'expiration de ces durées, les données sont supprimées ou anonymisées.""",
    ),
    (
        "transferts",
        "Transferts hors Union européenne",
        """Les données sont hébergées en France (o2switch). Le seul transfert hors UE se produit lors du visionnage d'une vidéo YouTube intégrée : **YouTube / Google** (États-Unis) reçoit alors des données côté client (adresse IP, identifiant de session Google le cas échéant).

Ce transfert repose sur :
- le **Data Privacy Framework UE–États-Unis** (décision d'adéquation de la Commission européenne du 10 juillet 2023), et
- les **clauses contractuelles types** (CCT) adoptées par Google.

Pour en savoir plus : [Politique de confidentialité Google](https://policies.google.com/privacy).""",
    ),
    (
        "youtube",
        "Vidéos YouTube intégrées",
        """Gamestackr intègre des vidéos hébergées sur YouTube via le mode **youtube-nocookie** (`youtube-nocookie.com`), qui limite le dépôt de cookies par Google avant toute interaction.

Lorsque vous lancez la lecture d'une vidéo, YouTube / Google peut collecter des données (adresse IP, identifiant de compte Google si connecté, interactions) conformément à ses propres [conditions d'utilisation](https://www.youtube.com/t/terms) et à sa [politique de confidentialité](https://policies.google.com/privacy).

Gamestackr n'a aucun contrôle sur ces données une fois transmises à Google.""",
    ),
    (
        "cookies",
        "Cookies et stockage local",
        """Gamestackr n'utilise **aucun cookie de mesure d'audience, publicitaire ou de tracking tiers**.

Seuls les cookies strictement nécessaires à l'authentification sont déposés (exemptés de consentement). Le stockage local (localStorage, SecureStore) ne contient aucune donnée personnelle identifiable.

Pour le détail complet : [Politique relative aux cookies](/cookies).""",
    ),
    (
        "droits",
        "Vos droits",
        """Conformément au RGPD (articles 15 à 22), vous disposez des droits suivants :

- **Droit d'accès** : obtenir une copie des données vous concernant.
- **Droit de rectification** : corriger des données inexactes ou incomplètes.
- **Droit à l'effacement** ("droit à l'oubli") : demander la suppression de vos données.
- **Droit à la portabilité** : recevoir vos données dans un format structuré et lisible par machine.
- **Droit d'opposition** : vous opposer à un traitement fondé sur l'intérêt légitime.
- **Droit à la limitation** : demander la suspension temporaire d'un traitement.

**Comment exercer vos droits**

Directement dans l'application, depuis la page **Paramètres du compte** ([/profile/settings](/profile/settings)) :
- bouton **« Télécharger mes données »** — export JSON de votre historique et profil.
- bouton **« Supprimer mon compte »** — suppression définitive et immédiate de toutes vos données.

Vous pouvez aussi adresser votre demande par e-mail à : `{{ contact_email }}`

Une réponse vous sera apportée dans un délai maximum d'un mois (art. 12 RGPD).""",
    ),
    (
        "reclamation",
        "Droit de réclamation",
        """Si vous estimez que le traitement de vos données n'est pas conforme au RGPD, vous pouvez introduire une réclamation auprès de la **Commission nationale de l'informatique et des libertés (CNIL)** :

- Site web : [cnil.fr](https://www.cnil.fr)
- Adresse postale : 3 Place de Fontenoy, TSA 80715, 75334 Paris Cedex 07""",
    ),
]

LEGAL_NOTICE_SECTIONS = [
    (
        "editeur",
        "Éditeur du site",
        """Gamestackr est un projet **personnel**, édité par un **particulier à titre non professionnel**, sans but lucratif (aucune activité commerciale, ni publicité, ni vente). Il n'y a donc ni raison sociale, ni SIRET, ni capital social.

- **Nom ou pseudonyme** : `{{ editeur_nom }}`
- **Contact** : `{{ contact_email }}`

Conformément à l'article 6-III-2 de la LCEN, en tant qu'éditeur **non professionnel personne physique**, les coordonnées complètes (nom, adresse) peuvent ne pas être rendues publiques pour préserver la vie privée : elles ont été communiquées à l'hébergeur, qui pourra les transmettre sur réquisition de l'autorité judiciaire.""",
    ),
    (
        "publication",
        "Directeur de la publication",
        """Le directeur de la publication est l'éditeur du site lui-même (le particulier mentionné ci-dessus) : `{{ editeur_nom }}`.""",
    ),
    (
        "hebergeur",
        "Hébergeur",
        """**o2switch**
SAS au capital de 100 000 €
RCS Clermont-Ferrand 510 909 807
222-224 boulevard Gustave Flaubert
63000 Clermont-Ferrand, France
Téléphone : 04 44 44 60 40
[https://www.o2switch.fr](https://www.o2switch.fr)

*(à vérifier sur les mentions légales publiées par o2switch avant mise en ligne)*""",
    ),
    (
        "propriete",
        "Propriété intellectuelle",
        """Le contenu éditorial du site Gamestackr (textes, captures d'écran, descriptions de jeux) est protégé par le droit d'auteur. Toute reproduction ou représentation, totale ou partielle, sans autorisation expresse de l'éditeur, est interdite.

Les vidéos accessibles via Gamestackr sont hébergées sur YouTube et appartiennent à leurs créateurs respectifs. Gamestackr n'est pas l'hébergeur de ces vidéos. Toute réclamation relative au contenu d'une vidéo doit être adressée à YouTube / Google.

Les marques, logos et noms de jeux vidéo sont la propriété de leurs éditeurs respectifs.""",
    ),
]

TERMS_SECTIONS = [
    (
        "objet",
        "Objet",
        """Gamestackr est un service de catalogue de jeux vidéo proposant des walkthroughs vidéo intégrés depuis YouTube. Le service est accessible sur le site web et via l'application mobile.

Gamestackr est un **projet personnel édité par un particulier à titre non professionnel**, sans but lucratif : il est fourni gratuitement, « en l'état », sans aucune garantie de disponibilité ni engagement de service.""",
    ),
    (
        "acces",
        "Accès au service",
        """Le service est **gratuit**. La consultation du catalogue est possible sans inscription.

Les fonctions suivantes nécessitent la création d'un compte :
- Suivi de la progression de visionnage
- Historique des vidéos vues
- Paramètres personnalisés

L'accès est soumis à la disponibilité des infrastructures. Gamestackr se réserve le droit de suspendre le service pour maintenance, sans préavis obligatoire.""",
    ),
    (
        "compte",
        "Création et gestion du compte",
        """L'inscription est ouverte à toute personne physique majeure ou ayant l'autorisation parentale requise.

Lors de la création de compte, vous acceptez les présentes CGU et la [Politique de confidentialité](/confidentialite).

Vous êtes responsable de la confidentialité de vos identifiants. Toute utilisation du service depuis votre compte est réputée faite par vous.

Vous pouvez supprimer votre compte à tout moment depuis la page **Paramètres du compte** ([/profile/settings](/profile/settings)), sans délai ni justification. La suppression entraîne l'effacement définitif de vos données (historique, progression).""",
    ),
    (
        "propriete",
        "Propriété intellectuelle",
        """Le contenu éditorial du site (textes, interface, structure) est la propriété de l'éditeur de Gamestackr et protégé par le droit d'auteur.

Les noms, logos et visuels de jeux vidéo sont la propriété de leurs éditeurs respectifs. Leur présence sur Gamestackr s'inscrit dans un usage informatif.""",
    ),
    (
        "contenu-tiers",
        "Contenu tiers — vidéos YouTube",
        """Les vidéos accessibles via Gamestackr sont **hébergées par YouTube** et soumises aux [conditions d'utilisation de YouTube](https://www.youtube.com/t/terms) et à la [politique de confidentialité de Google](https://policies.google.com/privacy).

Gamestackr n'héberge pas ces vidéos et n'en est pas responsable. Toute réclamation relative à leur contenu (droit d'auteur, signalement) doit être adressée directement à YouTube / Google.""",
    ),
    (
        "responsabilite",
        "Responsabilité",
        """Le service est fourni **en l'état**, sans garantie de disponibilité continue. L'éditeur ne saurait être tenu responsable :

- des interruptions de service liées à l'hébergeur ou à des tiers,
- du contenu des vidéos hébergées par YouTube,
- des inexactitudes dans les informations du catalogue.

L'utilisateur est seul responsable de l'usage qu'il fait du service.""",
    ),
    (
        "donnees",
        "Données personnelles",
        """Le traitement des données personnelles est décrit dans la [Politique de confidentialité](/confidentialite).""",
    ),
    (
        "droit-applicable",
        "Droit applicable et juridiction",
        """Les présentes CGU sont soumises au **droit français**.

En cas de litige, les parties s'engagent à rechercher une solution amiable avant toute action judiciaire. À défaut d'accord, les tribunaux français compétents seront saisis.""",
    ),
]

COOKIES_SECTIONS = [
    (
        "essentiels",
        "Cookies strictement nécessaires",
        """Deux cookies httpOnly sont déposés lors de la connexion, uniquement sur l'application web :

| Cookie | Durée | Finalité |
|---|---|---|
| `access_token` | ~15 minutes | Token d'authentification (JWT) — requis pour chaque requête API |
| `refresh_token` | 7 jours | Renouvellement silencieux de l'`access_token` sans reconnexion |

Ces cookies sont :
- **httpOnly** : inaccessibles au JavaScript côté client (protection XSS).
- **SameSite=Lax** : non transmis lors des requêtes cross-site non explicites.
- **Strictement nécessaires** au sens des [lignes directrices cookies de la CNIL](https://www.cnil.fr/fr/cookies-et-autres-traceurs/regles/cookies/que-dit-la-loi) et de l'article 82 de la loi Informatique et Libertés.

**Ces cookies sont exemptés de consentement préalable.** Le bandeau d'information affiché est purement informatif, non bloquant.""",
    ),
    (
        "absence-tracking",
        "Absence de cookies de tracking",
        """Gamestackr ne dépose **aucun** des éléments suivants :

- Cookies de mesure d'audience (Google Analytics, Matomo, etc.)
- Cookies publicitaires ou de reciblage
- Cookies de partage sur les réseaux sociaux
- Tout autre traceur tiers à des fins d'analyse comportementale

Aucun consentement pour des cookies optionnels n'est donc sollicité.""",
    ),
    (
        "stockage-local",
        "Stockage local (non-PII)",
        """Pour améliorer votre expérience, Gamestackr utilise le stockage local du navigateur (localStorage) et, sur mobile, SecureStore et AsyncStorage. **Ces données ne contiennent aucune donnée personnelle identifiable.**

**localStorage (web)**

- Préférences d'affichage (thème, options visuelles)
- Jeux récemment consultés (identifiants anonymes)
- Recherches récentes (termes de recherche locaux)
- Progression de visionnage hors compte (anonyme, non synchronisée)

Ces données restent sur votre appareil et ne sont pas transmises à nos serveurs.

**Mobile (Expo)**

- **SecureStore** (chiffré via Keychain iOS / Keystore Android) : tokens JWT d'authentification.
- **AsyncStorage** : préférences non-PII (thème, préférences haptiques).""",
    ),
    (
        "youtube",
        "Cookies liés à YouTube",
        """Gamestackr intègre des vidéos via le domaine **youtube-nocookie.com**, qui limite le dépôt de cookies par Google tant que vous n'interagissez pas avec le lecteur.

Lorsque vous **lancez la lecture** d'une vidéo, YouTube / Google peut déposer des cookies sur votre navigateur (notamment pour mesurer les audiences YouTube, personnaliser les recommandations si vous êtes connecté à un compte Google). Ces cookies sont soumis à la [politique de confidentialité Google](https://policies.google.com/privacy) et aux [conditions d'utilisation de YouTube](https://www.youtube.com/t/terms).

Gamestackr n'a aucun contrôle sur ces cookies tiers.""",
    ),
]

DOCUMENTS = [
    {
        "key": "privacy",
        "path": "/confidentialite",
        "title": "Politique de confidentialité",
        "description": "Comment Gamestackr collecte, utilise et protège vos données personnelles — conformément au RGPD.",
        "version": "2026-06-02",
        "consent_type": "privacy",
        "intro": "Cette politique décrit les données personnelles collectées par Gamestackr, leur finalité, leur durée de conservation et les droits dont vous disposez.",
        "sections": PRIVACY_SECTIONS,
    },
    {
        "key": "legal_notice",
        "path": "/mentions-legales",
        "title": "Mentions légales",
        "description": "Informations légales sur l'éditeur et l'hébergeur du site Gamestackr, conformément à la LCEN.",
        "version": "2026-06-02",
        "consent_type": "",
        "intro": "",
        "sections": LEGAL_NOTICE_SECTIONS,
    },
    {
        "key": "terms",
        "path": "/cgu",
        "title": "Conditions générales d'utilisation",
        "description": "Conditions d'accès et d'utilisation du service Gamestackr — catalogue de jeux vidéo et walkthroughs vidéo.",
        "version": "2026-06-02",
        "consent_type": "terms",
        "intro": "L'utilisation du site Gamestackr implique l'acceptation pleine et entière des présentes conditions.",
        "sections": TERMS_SECTIONS,
    },
    {
        "key": "cookies",
        "path": "/cookies",
        "title": "Politique relative aux cookies",
        "description": "Quels cookies et données de stockage local Gamestackr utilise — et ce qu'il n'utilise pas.",
        "version": "2026-06-02",
        "consent_type": "",
        "intro": "Gamestackr n'utilise pas de cookies de tracking ni de mesure d'audience. Cette page détaille les seuls cookies déposés et leur finalité.",
        "sections": COOKIES_SECTIONS,
    },
]


def seed(apps, schema_editor):
    LegalDocument = apps.get_model("legal", "LegalDocument")
    LegalSection = apps.get_model("legal", "LegalSection")
    LegalVariable = apps.get_model("legal", "LegalVariable")

    for key, label, help_text in VARIABLES:
        LegalVariable.objects.get_or_create(
            key=key, defaults={"label": label, "help_text": help_text, "value": ""}
        )

    for doc in DOCUMENTS:
        document, _ = LegalDocument.objects.get_or_create(
            key=doc["key"],
            defaults={
                "path": doc["path"],
                "title": doc["title"],
                "description": doc["description"],
                "version": doc["version"],
                "consent_type": doc["consent_type"],
                "intro": doc["intro"],
            },
        )
        for order, (anchor, heading, body) in enumerate(doc["sections"]):
            LegalSection.objects.get_or_create(
                document=document,
                anchor=anchor,
                defaults={"heading": heading, "body": body, "order": order},
            )


def unseed(apps, schema_editor):
    LegalDocument = apps.get_model("legal", "LegalDocument")
    LegalVariable = apps.get_model("legal", "LegalVariable")
    LegalDocument.objects.filter(key__in=[d["key"] for d in DOCUMENTS]).delete()
    LegalVariable.objects.filter(key__in=[v[0] for v in VARIABLES]).delete()


class Migration(migrations.Migration):
    dependencies = [("legal", "0001_initial")]
    operations = [migrations.RunPython(seed, unseed)]
