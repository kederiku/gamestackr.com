"""Endpoints publics de feedback : contact + signalements.

Create-only (le traitement se fait dans l'admin), `AllowAny` avec rattachement
de l'utilisateur connecté le cas échéant, throttles scopés stricts (`contact`,
`report` — jamais exemptés SSR : POST n'est pas une méthode sûre, cf.
core/throttling.py). Anti-spam : cf. spam.py.

⚠️ Les docstrings des vues deviennent des descriptions OpenAPI publiques —
ne pas y détailler les mécaniques anti-spam (commentaires `#` uniquement).
"""

import structlog
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers as drf_serializers
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .notifications import notify_new_contact_message, notify_new_report
from .serializers import ContactMessageSerializer, ReportSerializer
from .spam import HONEYPOT_FIELD, generate_form_token

logger = structlog.get_logger(__name__)


def _honeypot_filled(request: Request) -> bool:
    # Un body JSON non-objet (tableau, scalaire) n'a pas de .get → on le laisse
    # au serializer, qui renverra un 400 propre au lieu d'un 500 ici.
    if not isinstance(request.data, dict):
        return False
    # Pas de strip : aucun client légitime n'écrit quoi que ce soit ici.
    return bool(request.data.get(HONEYPOT_FIELD))


def _fake_created_response(data: dict, echo_fields: tuple[str, ...]) -> Response:
    # Faux succès anti-bot : 201 plausible (echo des champs soumis), rien n'est
    # persisté et le bot ne sait pas qu'il est détecté.
    fake = {field: str(data.get(field, ""))[:200] for field in echo_fields}
    fake["id"] = 0
    return Response(fake, status=status.HTTP_201_CREATED)


class FeedbackFormTokenView(APIView):
    """Jeton de formulaire à récupérer à l'affichage d'un formulaire de
    contact ou de signalement, et à renvoyer dans `form_token` au POST."""

    permission_classes = (AllowAny,)
    authentication_classes = ()

    @extend_schema(
        operation_id="feedback_form_token_retrieve",
        responses={
            200: inline_serializer(
                name="FeedbackFormToken",
                fields={"token": drf_serializers.CharField()},
            )
        },
    )
    def get(self, request: Request) -> Response:
        return Response({"token": generate_form_token()})


class ContactMessageCreateView(APIView):
    """Envoie un message à l'équipe du site (page contact)."""

    permission_classes = (AllowAny,)
    throttle_scope = "contact"

    @extend_schema(request=ContactMessageSerializer, responses={201: ContactMessageSerializer})
    def post(self, request: Request) -> Response:
        if _honeypot_filled(request):
            logger.info("feedback_honeypot_hit", kind="contact")
            return _fake_created_response(request.data, ("name", "email", "subject", "message"))
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user if request.user.is_authenticated else None
        instance = serializer.save(user=user)
        notify_new_contact_message(instance)
        logger.info(
            "contact_message_created",
            contact_message_id=instance.pk,
            authenticated=user is not None,
        )
        return Response(ContactMessageSerializer(instance).data, status=status.HTTP_201_CREATED)


class ReportCreateView(APIView):
    """Signale une erreur sur une fiche jeu/studio ou une vidéo en panne."""

    permission_classes = (AllowAny,)
    throttle_scope = "report"

    @extend_schema(request=ReportSerializer, responses={201: ReportSerializer})
    def post(self, request: Request) -> Response:
        if _honeypot_filled(request):
            logger.info("feedback_honeypot_hit", kind="report")
            return _fake_created_response(
                request.data, ("game", "company", "video", "category", "message", "email")
            )
        serializer = ReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = request.user if request.user.is_authenticated else None
        instance = serializer.save(user=user)
        notify_new_report(instance)
        logger.info(
            "report_created",
            report_id=instance.pk,
            category=instance.category,
            authenticated=user is not None,
        )
        return Response(ReportSerializer(instance).data, status=status.HTTP_201_CREATED)
