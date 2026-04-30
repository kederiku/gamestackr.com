-- Grants pour le user applicatif (cf. .env / MARIADB_USER) :
-- accès à la base de test générée par Django (test_<dbname>) en plus de la
-- base applicative. Sans ça, `pytest` échoue avec "Access denied to test_core".
GRANT ALL PRIVILEGES ON `test_core`.* TO 'core'@'%';
FLUSH PRIVILEGES;
