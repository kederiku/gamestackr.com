from drf_spectacular.utils import extend_schema
from rest_framework import mixins, viewsets
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response

from .cache import LEGAL_DOC_TTL, cache_get, cache_set, doc_cache_key
from .models import LegalDocument, LegalVariable
from .serializers import LegalDocumentSerializer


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
        cached = cache_get(doc_cache_key(key))
        if cached is not None:
            return Response(cached)
        response = super().retrieve(request, *args, **kwargs)
        cache_set(doc_cache_key(key), response.data, timeout=LEGAL_DOC_TTL)
        return response
