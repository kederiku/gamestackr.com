"""Utilitaires de test partagés entre les apps (factories factory-boy).

Paquet importable en test uniquement : le rootdir pytest est `apps/api`
(le conftest racine y vit, sans `__init__.py` adjacent → pytest insère ce
dossier dans `sys.path`, comme pour `core`). Jamais importé par le code de
prod.
"""
