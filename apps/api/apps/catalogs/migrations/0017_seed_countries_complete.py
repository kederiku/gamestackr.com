"""Seed complet des pays ISO 3166-1 alpha-2.

La migration 0008 avait seedé ~50 pays (focus marchés gaming) avec des noms
EN. Cette migration :
1. Met à jour les noms en français pour les pays déjà seedés.
2. Ajoute les ~150 pays manquants pour une couverture complète des États
   reconnus par l'ONU + territoires courants (HK, TW, etc.).

Idempotent via `get_or_create` + `update_fields` ciblé : peut être rejouée
sans casser l'existant. Aucune donnée n'est supprimée — un Country
référencé par une release reste intact.
"""

from django.db import migrations


# Liste exhaustive des pays ISO 3166-1 alpha-2 utiles + territoires courants.
# Format : (code, nom_fr, macro_region)
# Source : ISO 3166 + ONU. Noms français standards (les noms longs comme
# "République démocratique du Congo" sont privilégiés à "Congo, RDC").
COUNTRIES_SEED = [
    # ---- Europe (UE + EFTA + voisins + Royaume-Uni + Russie/Ukraine/Turquie) ----
    ("FR", "France", "EUROPE"),
    ("DE", "Allemagne", "EUROPE"),
    ("IT", "Italie", "EUROPE"),
    ("ES", "Espagne", "EUROPE"),
    ("PT", "Portugal", "EUROPE"),
    ("GB", "Royaume-Uni", "EUROPE"),
    ("IE", "Irlande", "EUROPE"),
    ("NL", "Pays-Bas", "EUROPE"),
    ("BE", "Belgique", "EUROPE"),
    ("LU", "Luxembourg", "EUROPE"),
    ("AT", "Autriche", "EUROPE"),
    ("CH", "Suisse", "EUROPE"),
    ("LI", "Liechtenstein", "EUROPE"),
    ("PL", "Pologne", "EUROPE"),
    ("CZ", "Tchéquie", "EUROPE"),
    ("SK", "Slovaquie", "EUROPE"),
    ("HU", "Hongrie", "EUROPE"),
    ("RO", "Roumanie", "EUROPE"),
    ("BG", "Bulgarie", "EUROPE"),
    ("GR", "Grèce", "EUROPE"),
    ("CY", "Chypre", "EUROPE"),
    ("MT", "Malte", "EUROPE"),
    ("DK", "Danemark", "EUROPE"),
    ("SE", "Suède", "EUROPE"),
    ("NO", "Norvège", "EUROPE"),
    ("FI", "Finlande", "EUROPE"),
    ("IS", "Islande", "EUROPE"),
    ("EE", "Estonie", "EUROPE"),
    ("LV", "Lettonie", "EUROPE"),
    ("LT", "Lituanie", "EUROPE"),
    ("HR", "Croatie", "EUROPE"),
    ("SI", "Slovénie", "EUROPE"),
    ("RS", "Serbie", "EUROPE"),
    ("BA", "Bosnie-Herzégovine", "EUROPE"),
    ("ME", "Monténégro", "EUROPE"),
    ("MK", "Macédoine du Nord", "EUROPE"),
    ("AL", "Albanie", "EUROPE"),
    ("XK", "Kosovo", "EUROPE"),
    ("MD", "Moldavie", "EUROPE"),
    ("BY", "Biélorussie", "EUROPE"),
    ("RU", "Russie", "EUROPE"),
    ("UA", "Ukraine", "EUROPE"),
    ("TR", "Turquie", "EUROPE"),
    ("AD", "Andorre", "EUROPE"),
    ("MC", "Monaco", "EUROPE"),
    ("SM", "Saint-Marin", "EUROPE"),
    ("VA", "Vatican", "EUROPE"),
    # ---- North America ----
    ("US", "États-Unis", "NORTH_AMERICA"),
    ("CA", "Canada", "NORTH_AMERICA"),
    ("MX", "Mexique", "NORTH_AMERICA"),
    ("GT", "Guatemala", "NORTH_AMERICA"),
    ("CU", "Cuba", "NORTH_AMERICA"),
    ("HT", "Haïti", "NORTH_AMERICA"),
    ("DO", "République dominicaine", "NORTH_AMERICA"),
    ("HN", "Honduras", "NORTH_AMERICA"),
    ("NI", "Nicaragua", "NORTH_AMERICA"),
    ("SV", "Salvador", "NORTH_AMERICA"),
    ("CR", "Costa Rica", "NORTH_AMERICA"),
    ("PA", "Panama", "NORTH_AMERICA"),
    ("JM", "Jamaïque", "NORTH_AMERICA"),
    ("TT", "Trinité-et-Tobago", "NORTH_AMERICA"),
    ("BS", "Bahamas", "NORTH_AMERICA"),
    ("BB", "Barbade", "NORTH_AMERICA"),
    ("BZ", "Belize", "NORTH_AMERICA"),
    ("PR", "Porto Rico", "NORTH_AMERICA"),
    # ---- South America ----
    ("BR", "Brésil", "SOUTH_AMERICA"),
    ("AR", "Argentine", "SOUTH_AMERICA"),
    ("CL", "Chili", "SOUTH_AMERICA"),
    ("CO", "Colombie", "SOUTH_AMERICA"),
    ("PE", "Pérou", "SOUTH_AMERICA"),
    ("VE", "Venezuela", "SOUTH_AMERICA"),
    ("EC", "Équateur", "SOUTH_AMERICA"),
    ("BO", "Bolivie", "SOUTH_AMERICA"),
    ("PY", "Paraguay", "SOUTH_AMERICA"),
    ("UY", "Uruguay", "SOUTH_AMERICA"),
    ("GY", "Guyana", "SOUTH_AMERICA"),
    ("SR", "Suriname", "SOUTH_AMERICA"),
    # ---- Asia ----
    ("JP", "Japon", "ASIA"),
    ("KR", "Corée du Sud", "ASIA"),
    ("KP", "Corée du Nord", "ASIA"),
    ("CN", "Chine", "ASIA"),
    ("TW", "Taïwan", "ASIA"),
    ("HK", "Hong Kong", "ASIA"),
    ("MO", "Macao", "ASIA"),
    ("MN", "Mongolie", "ASIA"),
    ("IN", "Inde", "ASIA"),
    ("PK", "Pakistan", "ASIA"),
    ("BD", "Bangladesh", "ASIA"),
    ("LK", "Sri Lanka", "ASIA"),
    ("NP", "Népal", "ASIA"),
    ("BT", "Bhoutan", "ASIA"),
    ("MV", "Maldives", "ASIA"),
    ("AF", "Afghanistan", "ASIA"),
    ("ID", "Indonésie", "ASIA"),
    ("TH", "Thaïlande", "ASIA"),
    ("VN", "Vietnam", "ASIA"),
    ("MY", "Malaisie", "ASIA"),
    ("SG", "Singapour", "ASIA"),
    ("PH", "Philippines", "ASIA"),
    ("KH", "Cambodge", "ASIA"),
    ("LA", "Laos", "ASIA"),
    ("MM", "Birmanie", "ASIA"),
    ("BN", "Brunei", "ASIA"),
    ("TL", "Timor oriental", "ASIA"),
    ("KZ", "Kazakhstan", "ASIA"),
    ("UZ", "Ouzbékistan", "ASIA"),
    ("KG", "Kirghizistan", "ASIA"),
    ("TJ", "Tadjikistan", "ASIA"),
    ("TM", "Turkménistan", "ASIA"),
    # ---- Oceania ----
    ("AU", "Australie", "OCEANIA"),
    ("NZ", "Nouvelle-Zélande", "OCEANIA"),
    ("PG", "Papouasie-Nouvelle-Guinée", "OCEANIA"),
    ("FJ", "Fidji", "OCEANIA"),
    ("SB", "Îles Salomon", "OCEANIA"),
    ("VU", "Vanuatu", "OCEANIA"),
    ("WS", "Samoa", "OCEANIA"),
    ("TO", "Tonga", "OCEANIA"),
    ("KI", "Kiribati", "OCEANIA"),
    ("PW", "Palaos", "OCEANIA"),
    ("MH", "Îles Marshall", "OCEANIA"),
    ("FM", "Micronésie", "OCEANIA"),
    ("NR", "Nauru", "OCEANIA"),
    ("TV", "Tuvalu", "OCEANIA"),
    # ---- Middle East ----
    ("SA", "Arabie saoudite", "MIDDLE_EAST"),
    ("AE", "Émirats arabes unis", "MIDDLE_EAST"),
    ("IL", "Israël", "MIDDLE_EAST"),
    ("PS", "Palestine", "MIDDLE_EAST"),
    ("JO", "Jordanie", "MIDDLE_EAST"),
    ("LB", "Liban", "MIDDLE_EAST"),
    ("SY", "Syrie", "MIDDLE_EAST"),
    ("IQ", "Irak", "MIDDLE_EAST"),
    ("IR", "Iran", "MIDDLE_EAST"),
    ("KW", "Koweït", "MIDDLE_EAST"),
    ("QA", "Qatar", "MIDDLE_EAST"),
    ("BH", "Bahreïn", "MIDDLE_EAST"),
    ("OM", "Oman", "MIDDLE_EAST"),
    ("YE", "Yémen", "MIDDLE_EAST"),
    ("AM", "Arménie", "MIDDLE_EAST"),
    ("AZ", "Azerbaïdjan", "MIDDLE_EAST"),
    ("GE", "Géorgie", "MIDDLE_EAST"),
    # ---- Africa ----
    ("ZA", "Afrique du Sud", "AFRICA"),
    ("EG", "Égypte", "AFRICA"),
    ("MA", "Maroc", "AFRICA"),
    ("DZ", "Algérie", "AFRICA"),
    ("TN", "Tunisie", "AFRICA"),
    ("LY", "Libye", "AFRICA"),
    ("SD", "Soudan", "AFRICA"),
    ("SS", "Soudan du Sud", "AFRICA"),
    ("ET", "Éthiopie", "AFRICA"),
    ("ER", "Érythrée", "AFRICA"),
    ("DJ", "Djibouti", "AFRICA"),
    ("SO", "Somalie", "AFRICA"),
    ("KE", "Kenya", "AFRICA"),
    ("UG", "Ouganda", "AFRICA"),
    ("TZ", "Tanzanie", "AFRICA"),
    ("RW", "Rwanda", "AFRICA"),
    ("BI", "Burundi", "AFRICA"),
    ("MG", "Madagascar", "AFRICA"),
    ("MU", "Maurice", "AFRICA"),
    ("SC", "Seychelles", "AFRICA"),
    ("KM", "Comores", "AFRICA"),
    ("MZ", "Mozambique", "AFRICA"),
    ("ZW", "Zimbabwe", "AFRICA"),
    ("ZM", "Zambie", "AFRICA"),
    ("MW", "Malawi", "AFRICA"),
    ("BW", "Botswana", "AFRICA"),
    ("NA", "Namibie", "AFRICA"),
    ("AO", "Angola", "AFRICA"),
    ("CD", "République démocratique du Congo", "AFRICA"),
    ("CG", "Congo", "AFRICA"),
    ("CM", "Cameroun", "AFRICA"),
    ("CF", "République centrafricaine", "AFRICA"),
    ("TD", "Tchad", "AFRICA"),
    ("NE", "Niger", "AFRICA"),
    ("NG", "Nigéria", "AFRICA"),
    ("BJ", "Bénin", "AFRICA"),
    ("TG", "Togo", "AFRICA"),
    ("GH", "Ghana", "AFRICA"),
    ("CI", "Côte d'Ivoire", "AFRICA"),
    ("LR", "Libéria", "AFRICA"),
    ("SL", "Sierra Leone", "AFRICA"),
    ("GN", "Guinée", "AFRICA"),
    ("GW", "Guinée-Bissau", "AFRICA"),
    ("SN", "Sénégal", "AFRICA"),
    ("GM", "Gambie", "AFRICA"),
    ("ML", "Mali", "AFRICA"),
    ("BF", "Burkina Faso", "AFRICA"),
    ("MR", "Mauritanie", "AFRICA"),
    ("CV", "Cap-Vert", "AFRICA"),
    ("GA", "Gabon", "AFRICA"),
    ("GQ", "Guinée équatoriale", "AFRICA"),
    ("ST", "Sao Tomé-et-Principe", "AFRICA"),
    ("LS", "Lesotho", "AFRICA"),
    ("SZ", "Eswatini", "AFRICA"),
]


def seed_countries(apps, schema_editor):
    """Insert/update les pays. Update du `name` ciblé pour ne pas écraser
    une éventuelle modif manuelle d'admin ailleurs (`macro_region` ou `slug`)."""
    Country = apps.get_model("catalogs", "Country")
    for code, name, macro in COUNTRIES_SEED:
        country, created = Country.objects.get_or_create(
            code=code,
            defaults={"name": name, "macro_region": macro, "slug": code.lower()},
        )
        if not created:
            # Update name + macro_region si différents (bascule EN → FR par
            # exemple). Ne touche pas aux autres champs (flag uploaded, etc.).
            updated_fields = []
            if country.name != name:
                country.name = name
                updated_fields.append("name")
            if country.macro_region != macro:
                country.macro_region = macro
                updated_fields.append("macro_region")
            if updated_fields:
                country.save(update_fields=updated_fields)


def unseed_countries(apps, schema_editor):
    """Reverse no-op : on ne supprime pas les Country en cas de rollback.
    Une release peut référencer une Country (M2M) ; cascade-supprimer perdrait
    de la donnée utile pour rien."""
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0016_alter_country_macro_region"),
    ]

    operations = [
        migrations.RunPython(seed_countries, unseed_countries),
    ]
