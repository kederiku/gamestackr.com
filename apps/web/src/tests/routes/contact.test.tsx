/**
 * Tests de la page /contact — rendu, soumission heureuse, états succès /
 * erreur / 429, retry sur token périmé, honeypot caché, pré-remplissage.
 */

import { CONTACT_URL } from "@gamestackr/constants";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ContactRoute, { meta } from "@/routes/contact";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

// Le time-trap anti-spam attendrait jusqu'à 3 s l'âge minimal du token —
// neutralisé en test via la CONSTANTE (l'attente vit dans submitWithFormToken,
// qui appelle waitForFormTokenAge en interne : mocker l'export ne suffit pas).
vi.mock("@gamestackr/constants", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@gamestackr/constants")>();
  return { ...actual, FEEDBACK_FORM_MIN_AGE_MS: 0 };
});

function renderContact() {
  return renderRoute([{ path: "/contact", Component: ContactRoute }], {
    initialEntries: ["/contact"],
  });
}

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Nom"), "Cédric");
  await user.type(screen.getByLabelText("E-mail"), "cedric@example.com");
  await user.type(screen.getByLabelText("Message"), "Bonjour l'équipe !");
  await user.click(screen.getByRole("button", { name: /envoyer/i }));
}

describe("ContactRoute", () => {
  beforeEach(() => {
    // Anonyme par défaut — le pré-remplissage connecté a son propre describe.
    server.use(http.get("*/v1/me/", () => HttpResponse.json(null, { status: 401 })));
  });

  it("meta : titre « Contact — Gamestackr » + canonical indexable", () => {
    const descriptors = meta();
    expect(descriptors).toContainEqual({ title: "Contact — Gamestackr" });
    expect(descriptors).toContainEqual({ tagName: "link", rel: "canonical", href: CONTACT_URL });
    // Indexable : pas de robots noindex.
    expect(descriptors.find((d) => (d as { name?: string }).name === "robots")).toBeUndefined();
  });

  it("rend le heading + les champs du formulaire (maxLength alignés serveur)", () => {
    renderContact();
    expect(screen.getByRole("heading", { level: 1, name: "Contact" })).toBeInTheDocument();
    expect(screen.getByLabelText("Nom")).toHaveAttribute("maxlength", "100");
    expect(screen.getByLabelText("E-mail")).toBeInTheDocument();
    expect(screen.getByLabelText("Sujet (optionnel)")).toHaveAttribute("maxlength", "200");
    expect(screen.getByLabelText("Message")).toHaveAttribute("maxlength", "5000");
  });

  it("honeypot : input website présent mais caché (aria-hidden, tabIndex -1)", () => {
    const { container } = renderContact();
    const honeypot = container.querySelector<HTMLInputElement>('input[name="website"]');
    expect(honeypot).not.toBeNull();
    expect(honeypot).toHaveAttribute("tabindex", "-1");
    expect(honeypot).toHaveAttribute("autocomplete", "off");
    // Conteneur hors viewport + invisible aux lecteurs d'écran (PAS display:none).
    const wrapper = honeypot?.parentElement;
    expect(wrapper).toHaveAttribute("aria-hidden", "true");
    expect(wrapper).toHaveAttribute("inert");
    expect(wrapper?.className).toContain("absolute");
    expect(wrapper?.className).toContain("left-[-9999px]");
  });

  it("soumission heureuse → POST avec form_token + website vide, puis remerciement", async () => {
    const user = userEvent.setup();
    let received: Record<string, unknown> | null = null;
    server.use(
      http.post("*/v1/feedback/contact/", async ({ request }) => {
        received = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ id: 1, ...received }, { status: 201 });
      }),
    );

    renderContact();
    await user.type(screen.getByLabelText("Sujet (optionnel)"), "Suggestion");
    await fillAndSubmit(user);

    await waitFor(() => expect(screen.getByRole("status")).toBeInTheDocument());
    expect(screen.getByText(/merci pour ton message/i)).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("cedric@example.com");
    // A11y : le conteneur succès reçoit le focus (annonce lecteur d'écran).
    await waitFor(() => expect(screen.getByRole("status")).toHaveFocus());
    // Le formulaire est remplacé par l'état de confirmation.
    expect(screen.queryByLabelText("Nom")).not.toBeInTheDocument();
    expect(received).toEqual({
      name: "Cédric",
      email: "cedric@example.com",
      subject: "Suggestion",
      message: "Bonjour l'équipe !",
      form_token: "test-form-token",
      website: "",
    });
  });

  it("validation locale : champs requis vides → message, pas de POST", async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      http.post("*/v1/feedback/contact/", () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    renderContact();
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(screen.getByLabelText("Nom")).toHaveFocus();
    expect(screen.getByLabelText("Nom")).toHaveAccessibleDescription(/nom/i);
    expect(screen.getByLabelText("E-mail")).toHaveAccessibleDescription(/adresse e-mail/i);
    expect(screen.getByLabelText("Message")).toHaveAccessibleDescription(/message/i);
    await user.type(screen.getByLabelText("Nom"), "Cédric");
    expect(screen.getByLabelText("Nom")).toBeValid();
    expect(screen.getByLabelText("Message")).toBeInvalid();
    expect(posted).toBe(false);
  });

  it("validation locale : e-mail mal formé → message ciblé, pas de POST", async () => {
    const user = userEvent.setup();
    let posted = false;
    server.use(
      http.post("*/v1/feedback/contact/", () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      }),
    );

    renderContact();
    await user.type(screen.getByLabelText("Nom"), "Cédric");
    await user.type(screen.getByLabelText("E-mail"), "pas-un-email");
    await user.type(screen.getByLabelText("Message"), "Bonjour !");
    await user.click(screen.getByRole("button", { name: /envoyer/i }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/adresse e-mail invalide/i);
    const email = screen.getByLabelText("E-mail");
    expect(email).toHaveFocus();
    expect(email).toHaveAccessibleDescription(/adresse e-mail invalide/i);
    await user.clear(email);
    await user.type(email, "cedric@example.com");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(posted).toBe(false);
  });

  it("après une panne, conserve la saisie et permet un nouvel envoi", async () => {
    const user = userEvent.setup();
    server.use(
      http.post(
        "*/v1/feedback/contact/",
        () => HttpResponse.json({ detail: "boom" }, { status: 500 }),
        { once: true },
      ),
    );

    renderContact();
    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/l'envoi a échoué/i);
    expect(screen.getByRole("button", { name: "Envoyer" })).toHaveFocus();
    expect(screen.getByLabelText("Nom")).toHaveValue("Cédric");
    expect(screen.getByLabelText("Message")).toHaveValue("Bonjour l'équipe !");
    expect(screen.getByLabelText("Message")).toBeValid();
    await user.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(await screen.findByRole("status")).toHaveTextContent(/merci/i);
  });

  it("associe les erreurs de l'API au champ concerné et revient au champ", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/feedback/contact/", () =>
        HttpResponse.json({ email: ["Invalid address."] }, { status: 400 }),
      ),
    );
    renderContact();
    await fillAndSubmit(user);
    await screen.findByRole("alert");
    const email = screen.getByLabelText("E-mail");
    expect(email).toHaveFocus();
    expect(email).toHaveAccessibleDescription(/adresse e-mail invalide/i);
    await user.type(screen.getByLabelText("Message"), "...");
    expect(email).toBeInvalid();
    await user.clear(email);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("429 → « Trop de tentatives »", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("*/v1/feedback/contact/", () =>
        HttpResponse.json({ detail: "throttled" }, { status: 429 }),
      ),
    );

    renderContact();
    await fillAndSubmit(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(/trop de tentatives/i);
  });

  it("token périmé (400 form_token) → re-fetch + UNE re-soumission automatique", async () => {
    const user = userEvent.setup();
    let postCount = 0;
    server.use(
      http.post("*/v1/feedback/contact/", async ({ request }) => {
        postCount += 1;
        const body = (await request.json()) as Record<string, unknown>;
        if (postCount === 1) {
          return HttpResponse.json({ form_token: ["Token expiré."] }, { status: 400 });
        }
        return HttpResponse.json({ id: 1, ...body }, { status: 201 });
      }),
    );

    renderContact();
    await fillAndSubmit(user);

    await waitFor(() => expect(screen.getByText(/merci pour ton message/i)).toBeInTheDocument());
    expect(postCount).toBe(2);
  });
});

describe("ContactRoute — utilisateur connecté", () => {
  it("ne demande que le message si les coordonnées sont déjà renseignées", async () => {
    const user = userEvent.setup();
    renderContact();
    await screen.findByDisplayValue("admin@example.com");
    await user.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Écris ton message.");
    expect(screen.getByLabelText("Message")).toHaveFocus();
    expect(screen.getByLabelText("E-mail")).toBeValid();
    expect(screen.getByLabelText("Nom")).toBeValid();
  });

  it("pré-remplit nom + e-mail (champs éditables)", async () => {
    renderContact();
    // baseUser des handlers MSW : admin / admin@example.com.
    await waitFor(() => expect(screen.getByLabelText("Nom")).toHaveValue("admin"));
    expect(screen.getByLabelText("E-mail")).toHaveValue("admin@example.com");
    expect(screen.getByLabelText("Nom")).toBeEnabled();
  });
});
