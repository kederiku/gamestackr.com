from rest_framework.pagination import PageNumberPagination


class WatchSessionPagination(PageNumberPagination):
    """Pagination des sessions de visionnage.

    `PageNumberPagination` global a `page_size_query_param=None` : le `?page_size`
    envoyé par le client (`useWatchSessionsByPlaylist` demande 200) était ignoré
    et la list était plafonnée à `PAGE_SIZE` (20). Pour une playlist de plus de
    20 épisodes, les vidéos au-delà du 20e n'affichaient jamais badge « vu »,
    barre de progression ni reprise. On expose donc `page_size` au client, avec
    un défaut large (le total de sessions d'un user reste borné) et un plafond
    de sécurité.
    """

    page_size = 200
    page_size_query_param = "page_size"
    max_page_size = 500
