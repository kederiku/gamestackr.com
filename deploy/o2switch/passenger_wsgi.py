"""
Passenger WSGI entry point for o2switch.

À copier (et adapter) dans le document root du sous-domaine API :
    /home/<USER>/api.gamestackr.com/passenger_wsgi.py

cPanel crée un fichier passenger_wsgi.py par défaut quand on enregistre
l'app dans Setup Python App ; il faut **remplacer son contenu** par
celui-ci pour qu'il pointe sur la vraie app Django (qui vit hors du
document root, pour la sécurité).
"""

import os
import sys

# Dossier de l'app Django (hors document root pour la sécurité).
# À adapter selon votre arborescence o2switch :
APP_DIR = "/home/<USER>/apps/gamestackr-api"

if APP_DIR not in sys.path:
    sys.path.insert(0, APP_DIR)

# Force la conf prod (DEBUG=False, HSTS, cookies sécurisés, etc.).
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "core.settings.production")

from core.wsgi import application  # noqa: E402, F401
