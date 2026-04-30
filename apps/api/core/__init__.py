"""
Shim PyMySQL → MySQLdb : nécessaire car o2switch (mutualisé) bloque gcc,
ce qui empêche la compilation de mysqlclient (qui ne ship pas de wheels
binaires sur PyPI). PyMySQL est pure-Python, donc s'installe sans
compilation. install_as_MySQLdb() le branche dans sys.modules à la place
de MySQLdb pour que Django y accède de façon transparente.

Ce module est importé par Django avant tout accès à la BDD (Python
charge `core/__init__.py` quand on importe `core.settings.X`).
"""

import pymysql

pymysql.install_as_MySQLdb()
