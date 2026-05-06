"""Age ratings (PEGI/ESRB/USK/CERO) et content descriptors associés."""

# ---------------------------------------------------------------------------
# Age ratings (PEGI / ESRB / USK / CERO). Pré-remplis par seed_catalog.
# `image_path` (optionnel) : chemin relatif vers le logo dans apps/api/media/.
# ---------------------------------------------------------------------------
AGE_RATINGS_DATA: list[dict] = [
    # PEGI
    {"organization": "PEGI", "code": "3", "label": "PEGI 3"},
    {"organization": "PEGI", "code": "7", "label": "PEGI 7"},
    {"organization": "PEGI", "code": "12", "label": "PEGI 12"},
    {"organization": "PEGI", "code": "16", "label": "PEGI 16"},
    {"organization": "PEGI", "code": "18", "label": "PEGI 18"},
    # ESRB
    {"organization": "ESRB", "code": "EC", "label": "Early Childhood"},
    {"organization": "ESRB", "code": "E", "label": "Everyone"},
    {"organization": "ESRB", "code": "E10+", "label": "Everyone 10+"},
    {"organization": "ESRB", "code": "T", "label": "Teen"},
    {"organization": "ESRB", "code": "M", "label": "Mature 17+"},
    {"organization": "ESRB", "code": "AO", "label": "Adults Only 18+"},
    # USK
    {"organization": "USK", "code": "0", "label": "USK ab 0"},
    {"organization": "USK", "code": "6", "label": "USK ab 6"},
    {"organization": "USK", "code": "12", "label": "USK ab 12"},
    {"organization": "USK", "code": "16", "label": "USK ab 16"},
    {"organization": "USK", "code": "18", "label": "USK ab 18"},
    # CERO
    {"organization": "CERO", "code": "A", "label": "CERO A (All ages)"},
    {"organization": "CERO", "code": "B", "label": "CERO B (12+)"},
    {"organization": "CERO", "code": "C", "label": "CERO C (15+)"},
    {"organization": "CERO", "code": "D", "label": "CERO D (17+)"},
    {"organization": "CERO", "code": "Z", "label": "CERO Z (18+)"},
]


# ---------------------------------------------------------------------------
# Content descriptors (mentions associées aux ratings). Subset PEGI/ESRB.
# ---------------------------------------------------------------------------
CONTENT_DESCRIPTORS_DATA: list[dict] = [
    # PEGI
    {"organization": "PEGI", "code": "violence", "label": "Violence"},
    {"organization": "PEGI", "code": "fear", "label": "Fear"},
    {"organization": "PEGI", "code": "sex", "label": "Sex"},
    {"organization": "PEGI", "code": "drugs", "label": "Drugs"},
    {"organization": "PEGI", "code": "gambling", "label": "Gambling"},
    {"organization": "PEGI", "code": "discrimination", "label": "Discrimination"},
    {"organization": "PEGI", "code": "bad-language", "label": "Bad language"},
    {"organization": "PEGI", "code": "online", "label": "Online interactions"},
    # ESRB (subset le plus fréquent)
    {"organization": "ESRB", "code": "blood", "label": "Blood"},
    {"organization": "ESRB", "code": "blood-and-gore", "label": "Blood and Gore"},
    {"organization": "ESRB", "code": "violence", "label": "Violence"},
    {"organization": "ESRB", "code": "intense-violence", "label": "Intense Violence"},
    {"organization": "ESRB", "code": "strong-language", "label": "Strong Language"},
    {"organization": "ESRB", "code": "language", "label": "Language"},
    {"organization": "ESRB", "code": "sexual-themes", "label": "Sexual Themes"},
    {"organization": "ESRB", "code": "nudity", "label": "Nudity"},
    {"organization": "ESRB", "code": "drug-reference", "label": "Drug Reference"},
    {"organization": "ESRB", "code": "use-of-alcohol", "label": "Use of Alcohol"},
    {
        "organization": "ESRB",
        "code": "online-interactions",
        "label": "Online Interactions Not Rated",
    },
]
