from django.http import Http404
from drf_spectacular.utils import extend_schema
from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from core.cache import safe_cache_get, safe_cache_set

from .cache import LEGAL_DOC_TTL, doc_cache_key
from .models import LegalDocument, LegalVariable
from .serializers import LegalDocumentSerializer

# Jeu fixe des 4 clés connues (cf. LegalDocument.KEY_CHOICES). On valide la key
# AVANT tout accès Redis/DB : une clé inconnue (/v1/legal/unknown/) ne doit pas
# coûter un miss cache + une query 404 à chaque hit (DoS amplification bon marché).
_VALID_KEYS = frozenset(key for key, _ in LegalDocument.KEY_CHOICES)


class LegalDocumentViewSet(
    mixins.RetrieveModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    """Documents légaux publics (RGPD/LCEN), éditables via l'admin.

    - `GET /v1/legal/`        → liste des documents.
    - `GET /v1/legal/{key}/`  → un document (key ∈ privacy|terms|legal_notice|cookies).

    Les variables `{{ … }}` sont substituées côté serveur. Le rendu d'un
    document est caché (Redis, 1h) et invalidé immédiatement à toute édition
    admin (cf. signals)."""

    permission_classes = (AllowAny,)
    authentication_classes = ()
    pagination_class = None  # 4 documents fixes → réponse list à plat.
    queryset = LegalDocument.objects.prefetch_related("sections").all()
    serializer_class = LegalDocumentSerializer
    lookup_field = "key"

    def get_serializer_context(self) -> dict:
        ctx = super().get_serializer_context()
        ctx["variables"] = dict(LegalVariable.objects.values_list("key", "value"))
        return ctx

    @extend_schema(responses=LegalDocumentSerializer)
    def retrieve(self, request: Request, *args, **kwargs) -> Response:
        key = kwargs[self.lookup_field]
        # Court-circuit pour une clé inconnue : 404 immédiat sans miss Redis ni
        # query DB (le set de clés valides est fixe). Préserve la réponse 404.
        if key not in _VALID_KEYS:
            raise Http404
        cached = safe_cache_get(doc_cache_key(key))
        if cached is not None:
            return Response(cached)
        response = super().retrieve(request, *args, **kwargs)
        safe_cache_set(doc_cache_key(key), response.data, timeout=LEGAL_DOC_TTL)
        return response
