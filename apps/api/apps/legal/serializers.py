from django.utils import timezone
from rest_framework import serializers

from .models import LegalSection
from .render import substitute


class LegalSectionSerializer(serializers.ModelSerializer):
    """Section — la forme correspond au type TS `LegalSection` ({id, heading, body})."""

    id = serializers.CharField(source="anchor")
    body = serializers.SerializerMethodField()

    class Meta:
        model = LegalSection
        fields = ("id", "heading", "body")

    def get_body(self, obj: LegalSection) -> str:
        return substitute(obj.body, self.context.get("variables", {}))


class LegalDocumentSerializer(serializers.Serializer):
    """Document — forme alignée sur le type TS `LegalDoc` consommé par le web
    (`<LegalDocument>`), pour ne rien changer au rendu côté front."""

    slug = serializers.CharField(source="path")
    title = serializers.CharField()
    description = serializers.CharField()
    # "YYYY-MM-DD" (cf. updatedAt côté TS) — date de dernière modification.
    updatedAt = serializers.SerializerMethodField()
    version = serializers.CharField()
    intro = serializers.SerializerMethodField()
    sections = LegalSectionSerializer(many=True)

    def get_updatedAt(self, obj) -> str:
        # localtime() : `updated_at` est stocké en UTC ; sans conversion, .date()
        # renvoie la date UTC qui peut tomber la veille du jour réel (TIME_ZONE)
        # selon l'heure. On expose la date dans le fuseau du projet.
        return timezone.localtime(obj.updated_at).date().isoformat()

    def get_intro(self, obj) -> str:
        return substitute(obj.intro, self.context.get("variables", {}))
