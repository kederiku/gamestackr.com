/**
 * Tests de la modale de signalement — catégories par cible, validation
 * « Autre », soumission heureuse, a11y (ESC, backdrop, focus trap), honeypot.
 */

import type { ReportTargetKind } from "@gamestackr/utils";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReportDialog } from "@/feedback/ReportDialog";
import { server } from "../msw/server";
import { withQueryClient } from "../utils";

// Neutralise le time-trap (3 s d'âge minimal du token) via la CONSTANTE —
// l'attente vit dans submitWithFormToken, qui appelle waitForFormTokenAge en
// interne : mocker l'export de @gamestackr/api-client ne suffirait pas.
vi.mock("@gamestackr/constants", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@gamestackr/constants")>();
  return { ...actual, FEEDBACK_FORM_MIN_AGE_MS: 0 };
});

async function setup(kind: ReportTargetKind = "game") {
  const onClose = vi.fn();
  const utils = render(
    withQueryClient(
      <ReportDialog target={{ kind, id: 7, label: "Hollow Knight" }} onClose={onClose} />,
    ),
  );
  await waitFor(() =>
    expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true),
  );
  return { onClose, ...utils };
}

describe("ReportDialog", () => {
  it("Maj+Tab depuis la catégorie cochée reste dans le dialogue", async () => {
    const user = userEvent.setup();
    render(<button type="button">Derrière</button>);
    await setup();
    const category = screen.getByRole("radio", { name: "Information manquante" });
    await user.click(category);
    await user.tab({ shift: true });
    expect(screen.getByRole("dialog")).toContainElement(document.activeElement as HTMLElement);
    await user.tab();
    expect(category).toHaveFocus();
  });

  beforeEach(() => {
    // Anonyme par défaut (pas de pré-remplissage e-mail).
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  it("est une modale (role=dialog, aria-modal) titrée selon la cible", async () => {
    await setup("game");
    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(
      screen.getByRole("heading", { name: /signaler une erreur sur cette fiche/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Hollow Knight")).toBeInTheDocument();
  });

  it("est portalée dans document.body (non piégée par les transforms des heros)", async () => {
    // Régression : montée dans GameHero/StudioHero (ancêtres transformés par
    // framer-motion), une modale non-portalée voit son `fixed` + z-index
    // piégés dans le stacking context du hero — la nav sticky de la page
    // passait au-dessus. Pattern CoverLightbox : portal body + z-[100].
    await setup("game");
    const dialog = screen.getByRole("dialog");
    expect(dialog.parentElement).toBe(document.body);
    expect(dialog.className).toContain("z-[100]");
  });

  it("fiche (game) : propose les catégories info incorrecte / manquante / autre", async () => {
    await setup("game");
    expect(screen.getByRole("radio", { name: "Information incorrecte" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Information manquante" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Autre" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /vidéo/i })).not.toBeInTheDocument();
  });

  it("vidéo : propose les catégories vidéo + titre dédié", async () => {
    await setup("video");
    expect(
      screen.getByRole("heading", { name: /signaler un problème avec cette vidéo/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "La vidéo ne se lance pas" })).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Vidéo supprimée ou indisponible" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Autre" })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Information incorrecte" })).not.toBeInTheDocument();
  });

  it("sans catégorie → validation, pas de POST", async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      http.post("*/v1/feedback/reports/", () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    await setup("game");

    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/choisis une catégorie/i);
    const category = screen.getByRole("radio", { name: "Information incorrecte" });
    expect(category).toHaveFocus();
    expect(category).toHaveAccessibleDescription(/choisis une catégorie/i);
    await user.click(category);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(posted).toBe(false);
  });

  it("catégorie « Autre » sans message → validation, pas de POST", async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      http.post("*/v1/feedback/reports/", () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    await setup("game");

    await user.click(screen.getByRole("radio", { name: "Autre" }));
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/décris le problème/i);
    const message = screen.getByLabelText(/message/i);
    expect(message).toHaveFocus();
    expect(message).toBeRequired();
    expect(message).toHaveAccessibleDescription(/décris le problème/i);
    await user.click(screen.getByRole("radio", { name: "Information manquante" }));
    expect(message).not.toBeRequired();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(posted).toBe(false);
  });

  it("soumission heureuse → POST avec UNE cible (game) + form_token, puis confirmation", async () => {
    const user = userEvent.setup();
    let received: Record<string, unknown> | null = null;
    server.use(
      http.post("*/v1/feedback/reports/", async ({ request }) => {
        received = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 1, ...received }, { status: 201 });
      }),
    );
    await setup("game");

    await user.click(screen.getByRole("radio", { name: "Information incorrecte" }));
    await user.type(screen.getByLabelText(/message/i), "L'année de sortie est fausse.");
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    await waitFor(() => expect(screen.getByText(/merci pour ton signalement/i)).toBeVisible());
    expect(screen.getByRole("status")).toHaveTextContent("Hollow Knight");
    expect(received).toEqual({
      game: 7,
      category: "INCORRECT_INFO",
      message: "L'année de sortie est fausse.",
      form_token: "test-form-token",
      website: "",
    });
    // L'état succès remplace le form, et le bouton « Fermer » reçoit le focus
    // (a11y : le focusable précédent a disparu du DOM).
    expect(screen.queryByRole("button", { name: /envoyer/i })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: /fermer/i })).toHaveFocus());
  });

  it("e-mail renseigné mais mal formé → validation, pas de POST", async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      http.post("*/v1/feedback/reports/", () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );
    await setup("game");

    await user.click(screen.getByRole("radio", { name: "Information incorrecte" }));
    await user.type(screen.getByLabelText(/e-mail/i), "pas-un-email");
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/adresse e-mail invalide/i);
    expect(screen.getByLabelText(/e-mail/i)).toHaveFocus();
    expect(screen.getByLabelText(/e-mail/i)).toHaveAccessibleDescription(/e-mail invalide/i);
    expect(posted).toBe(false);
  });

  it("borne le message à 2000 caractères (limite serveur Report.message)", async () => {
    await setup("game");
    expect(screen.getByLabelText(/message/i)).toHaveAttribute("maxlength", "2000");
  });

  it("cible vidéo → POST avec la FK video", async () => {
    const user = userEvent.setup();
    let received: Record<string, unknown> | null = null;
    server.use(
      http.post("*/v1/feedback/reports/", async ({ request }) => {
        received = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 1, ...received }, { status: 201 });
      }),
    );
    await setup("video");

    await user.click(screen.getByRole("radio", { name: "La vidéo ne se lance pas" }));
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    await waitFor(() => expect(screen.getByText(/merci pour ton signalement/i)).toBeVisible());
    expect(received).toMatchObject({ video: 7, category: "VIDEO_BROKEN" });
    expect(received).not.toHaveProperty("game");
    expect(received).not.toHaveProperty("company");
  });

  it("erreur serveur → message générique, le form reste affiché", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/feedback/reports/", () =>
        HttpResponse.json({ detail: "boom" }, { status: 500 }),
      ),
    );
    await setup("game");

    await user.click(screen.getByRole("radio", { name: "Information manquante" }));
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/l'envoi a échoué/i);
    expect(screen.getByRole("button", { name: /envoyer/i })).toBeInTheDocument();
  });

  it("ferme sur Échap (focus trap actif)", async () => {
    const user = userEvent.setup();
    const { onClose } = await setup("game");
    // Attendre le focus initial (posé par useFocusTrap avec un léger délai).
    await waitFor(() =>
      expect(screen.getByRole("dialog").contains(document.activeElement)).toBe(true),
    );
    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ferme au clic sur le backdrop", async () => {
    const user = userEvent.setup();
    const { onClose } = await setup("game");
    const dialog = screen.getByRole("dialog");
    const backdrop = dialog.firstElementChild as HTMLElement;
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    await user.click(backdrop);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("ESC et clic backdrop ignorés pendant la soumission", async () => {
    const user = userEvent.setup();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    server.use(
      http.post("*/v1/feedback/reports/", async () => {
        await gate;
        return HttpResponse.json({ id: 1 }, { status: 201 });
      }),
    );
    const { onClose } = await setup("game");

    await user.click(screen.getByRole("radio", { name: "Information manquante" }));
    await user.click(screen.getByRole("button", { name: /envoyer/i }));
    // Soumission en cours : « Annuler » désactivé, ESC + backdrop no-op.
    await waitFor(() => expect(screen.getByRole("button", { name: /annuler/i })).toBeDisabled());
    const submit = screen.getByRole("button", { name: "Envoyer" });
    expect(submit).toHaveAttribute("aria-busy", "true");
    expect(submit).toHaveTextContent(/envoi/i);
    expect(screen.getByLabelText(/message/i)).toHaveAttribute("readonly");

    // Focus explicite dans la modale (le submit désactivé a pu perdre le
    // focus) pour que l'Escape bubble jusqu'au listener du dialog.
    screen.getByLabelText(/message/i).focus();
    await user.keyboard("{Escape}");
    const backdrop = screen.getByRole("dialog").firstElementChild as HTMLElement;
    await user.click(backdrop);
    expect(onClose).not.toHaveBeenCalled();

    // Fin du POST : l'état succès s'affiche, la fermeture redevient possible.
    release();
    await waitFor(() => expect(screen.getByText(/merci pour ton signalement/i)).toBeVisible());
  });

  it("focus trap basique : Tab reste dans la modale", async () => {
    const user = userEvent.setup();
    await setup("game");
    const dialog = screen.getByRole("dialog");
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

    // On cycle largement au-delà du nombre de focusables : le focus ne sort
    // jamais de la modale (ni ne se pose sur le backdrop ou le honeypot).
    for (let i = 0; i < 10; i += 1) {
      await user.tab();
      expect(dialog.contains(document.activeElement)).toBe(true);
      expect((document.activeElement as HTMLElement).getAttribute("name")).not.toBe("website");
    }
  });

  it("honeypot : input website caché présent dans le form", async () => {
    // document.body (pas `container`) : la modale est portalée hors du nœud
    // de render RTL.
    await setup("game");
    const honeypot = document.body.querySelector<HTMLInputElement>('input[name="website"]');
    expect(honeypot).not.toBeNull();
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot?.parentElement).toHaveAttribute("aria-hidden", "true");
  });
});

describe("ReportDialog — utilisateur connecté", () => {
  it("pré-remplit l'e-mail (éditable)", async () => {
    // Pas d'override 401 : baseUser des handlers (admin@example.com).
    await setup("game");
    await waitFor(() => expect(screen.getByLabelText(/e-mail/i)).toHaveValue("admin@example.com"));
    expect(screen.getByLabelText(/e-mail/i)).toBeEnabled();
  });
});
