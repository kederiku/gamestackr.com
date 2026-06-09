from rest_framework.pagination import PageNumberPagination


class FavoritePagination(PageNumberPagination):
    """Pagination des favoris de l'utilisateur.

    Comme `WatchSessionPagination`, on expose `page_size` au client (le total
    de favoris par user reste borné) avec un défaut large et un plafond de
    sécurité. La page favoris web charge tout en quelques pages au plus."""

    page_size = 100
    page_size_query_param = "page_size"
    max_page_size = 200
