"""Convertit `AgeRating.organization` et `ContentDescriptor.organization`
de CharField (enum hardcodé) → ForeignKey vers le nouveau modèle
`RatingOrganization`.

Permet à l'admin d'ajouter de nouveaux organismes (ACB Australie, GRAC
Corée, ClassInd Brésil…) sans toucher au code.

Étapes (chacune préservant la donnée) :
1. Crée le modèle `RatingOrganization`
2. Seed avec les organismes existants (PEGI/ESRB/USK/CERO) + ACB/GRAC/
   ClassInd/CADPA/IARC pré-remplis pour confort
3. Drop l'ancien `unique_together(organization, code)` (référence le
   CharField — ne sera plus valide après le swap)
4. Ajoute `organization_fk` (FK nullable temporairement)
5. Populate `organization_fk` à partir de la valeur CharField
6. Rend `organization_fk` non-null
7. Drop l'ancien CharField `organization`
8. Renomme `organization_fk` → `organization`
9. Re-ajoute la contrainte unique (organization_id, code)

Idempotent sur le seed via `get_or_create`.
"""

import django.db.models.deletion
from django.db import migrations, models


ORGANIZATIONS_SEED = [
    # (code, name, website_url)
    ("PEGI", "Pan European Game Information", "https://pegi.info"),
    ("ESRB", "Entertainment Software Rating Board", "https://www.esrb.org"),
    ("USK", "Unterhaltungssoftware Selbstkontrolle", "https://usk.de"),
    ("CERO", "Computer Entertainment Rating Organization", "https://www.cero.gr.jp"),
    ("ACB", "Australian Classification Board", "https://www.classification.gov.au"),
    ("GRAC", "Game Rating and Administration Committee (Korea)", "https://www.grac.or.kr"),
    ("ClassInd", "Classificação Indicativa (Brésil)", "https://www.gov.br/mj/pt-br"),
    ("CADPA", "China Audio-Video and Digital Publishing Association", ""),
    ("IARC", "International Age Rating Coalition", "https://www.globalratings.com"),
]


def seed_organizations(apps, schema_editor):
    """Pré-remplit la table avec les organismes courants."""
    RatingOrganization = apps.get_model("catalogs", "RatingOrganization")
    for code, name, website in ORGANIZATIONS_SEED:
        RatingOrganization.objects.get_or_create(
            code=code,
            defaults={"name": name, "slug": code.lower(), "website_url": website},
        )


def populate_age_rating_fk(apps, schema_editor):
    """Pour chaque AgeRating, résout son organization_fk depuis l'ancienne
    valeur du CharField. Le state historique du modèle (apps.get_model)
    expose les deux champs : `organization` (CharField encore présent) et
    `organization_fk` (FK ajouté juste avant cette RunPython)."""
    AgeRating = apps.get_model("catalogs", "AgeRating")
    RatingOrganization = apps.get_model("catalogs", "RatingOrganization")

    orgs_by_code = {o.code: o for o in RatingOrganization.objects.all()}
    for ar in AgeRating.objects.all():
        org = orgs_by_code.get(ar.organization)
        if org is None:
            # Fallback : organisme inconnu → on le crée à la volée pour ne
            # pas perdre la donnée. L'admin peut le compléter (name, website).
            org = RatingOrganization.objects.create(
                code=ar.organization,
                name=ar.organization,
                slug=ar.organization.lower(),
            )
            orgs_by_code[ar.organization] = org
        ar.organization_fk = org
        ar.save(update_fields=["organization_fk"])


def populate_content_descriptor_fk(apps, schema_editor):
    """Idem `populate_age_rating_fk` pour ContentDescriptor."""
    ContentDescriptor = apps.get_model("catalogs", "ContentDescriptor")
    RatingOrganization = apps.get_model("catalogs", "RatingOrganization")

    orgs_by_code = {o.code: o for o in RatingOrganization.objects.all()}
    for cd in ContentDescriptor.objects.all():
        org = orgs_by_code.get(cd.organization)
        if org is None:
            org = RatingOrganization.objects.create(
                code=cd.organization,
                name=cd.organization,
                slug=cd.organization.lower(),
            )
            orgs_by_code[cd.organization] = org
        cd.organization_fk = org
        cd.save(update_fields=["organization_fk"])


def noop(apps, schema_editor):
    """Reverse no-op : on ne désémantise pas la migration. Si on veut
    rollback, le drop des colonnes via les migrations ultérieures suffit."""
    return None


class Migration(migrations.Migration):
    dependencies = [
        ("catalogs", "0018_agerating_description"),
    ]

    operations = [
        # ----- 1. Nouveau modèle RatingOrganization -----
        migrations.CreateModel(
            name="RatingOrganization",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
                (
                    "code",
                    models.CharField(
                        help_text=(
                            "Identifiant court de l'organisme (PEGI, ESRB, USK, "
                            "CERO, ACB...)"
                        ),
                        max_length=8,
                        unique=True,
                    ),
                ),
                ("name", models.CharField(max_length=120)),
                ("slug", models.SlugField(blank=True, max_length=20, unique=True)),
                ("description", models.TextField(blank=True)),
                ("website_url", models.URLField(blank=True, max_length=500)),
            ],
            options={"ordering": ("code",)},
        ),
        # ----- 2. Seed des organismes courants -----
        migrations.RunPython(seed_organizations, noop),
        # ----- 3. Drop des anciens unique_together (avant de toucher la colonne) -----
        migrations.RemoveConstraint(
            model_name="agerating",
            name="unique_age_rating_org_code",
        ),
        migrations.RemoveConstraint(
            model_name="contentdescriptor",
            name="unique_content_descriptor_org_code",
        ),
        # ----- 4. AddField organization_fk (nullable temporairement) -----
        migrations.AddField(
            model_name="agerating",
            name="organization_fk",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="age_ratings_tmp",
                to="catalogs.ratingorganization",
            ),
        ),
        migrations.AddField(
            model_name="contentdescriptor",
            name="organization_fk",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="content_descriptors_tmp",
                to="catalogs.ratingorganization",
            ),
        ),
        # ----- 5. Populate FK depuis l'ancien CharField -----
        migrations.RunPython(populate_age_rating_fk, noop),
        migrations.RunPython(populate_content_descriptor_fk, noop),
        # ----- 6. AlterField pour rendre la FK non-null -----
        migrations.AlterField(
            model_name="agerating",
            name="organization_fk",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="age_ratings_tmp",
                to="catalogs.ratingorganization",
            ),
        ),
        migrations.AlterField(
            model_name="contentdescriptor",
            name="organization_fk",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="content_descriptors_tmp",
                to="catalogs.ratingorganization",
            ),
        ),
        # ----- 7. Drop de l'ancien CharField -----
        migrations.RemoveField(model_name="agerating", name="organization"),
        migrations.RemoveField(model_name="contentdescriptor", name="organization"),
        # ----- 8. Rename FK → organization (related_name final) -----
        migrations.RenameField(
            model_name="agerating",
            old_name="organization_fk",
            new_name="organization",
        ),
        migrations.RenameField(
            model_name="contentdescriptor",
            old_name="organization_fk",
            new_name="organization",
        ),
        migrations.AlterField(
            model_name="agerating",
            name="organization",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="age_ratings",
                to="catalogs.ratingorganization",
            ),
        ),
        migrations.AlterField(
            model_name="contentdescriptor",
            name="organization",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="content_descriptors",
                to="catalogs.ratingorganization",
            ),
        ),
        # ----- 9. Re-add unique constraints sur (organization, code) -----
        migrations.AddConstraint(
            model_name="agerating",
            constraint=models.UniqueConstraint(
                fields=("organization", "code"),
                name="unique_age_rating_org_code",
            ),
        ),
        migrations.AddConstraint(
            model_name="contentdescriptor",
            constraint=models.UniqueConstraint(
                fields=("organization", "code"),
                name="unique_content_descriptor_org_code",
            ),
        ),
        # ----- 10. AlterModelOptions : ordering passe de ("organization", "code")
        # à ("organization__code", "code") car organization est maintenant FK -----
        migrations.AlterModelOptions(
            name="agerating",
            options={"ordering": ("organization__code", "code")},
        ),
        migrations.AlterModelOptions(
            name="contentdescriptor",
            options={"ordering": ("organization__code", "code")},
        ),
    ]
