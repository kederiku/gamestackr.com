import { HttpResponse, http } from "msw";

const baseUser = {
  id: 1,
  username: "admin",
  email: "admin@example.com",
  is_staff: true,
  two_factor_enabled: false,
};

const fakeGames = [
  {
    id: 1,
    name: "Hollow Knight",
    slug: "hollow-knight",
    description: "Metroidvania de Team Cherry.",
    category: "MAIN_GAME",
    first_release_year: 2017,
    genres: [{ id: 1, name: "Metroidvania", slug: "metroidvania" }],
    franchises: [{ id: 1, name: "Hollow Knight", slug: "hollow-knight" }],
    tags: [{ id: 1, name: "Indie", slug: "indie" }],
    assets: [],
    platforms: ["PC", "Switch"],
    companies: [
      { role: "DEVELOPER", company: { id: 1, name: "Team Cherry", slug: "team-cherry" } },
    ],
    releases: [],
    age_ratings: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2026-01-15T10:00:00Z",
  },
  {
    id: 2,
    name: "Celeste",
    slug: "celeste",
    description: "Plateformer de Maddy Makes Games.",
    category: "MAIN_GAME",
    first_release_year: 2018,
    genres: [{ id: 2, name: "Platformer", slug: "platformer" }],
    franchises: [],
    tags: [{ id: 1, name: "Indie", slug: "indie" }],
    assets: [],
    platforms: ["PC", "Switch"],
    companies: [],
    releases: [],
    age_ratings: [],
    external_links: [],
    children: [],
    included_games: [],
    part_of_collections: [],
    playlists_count: 0,
    total_playlists_duration_seconds: 0,
    parent_game: null,
    created_at: "2026-02-01T10:00:00Z",
  },
];

const fakeCompany = {
  id: 1,
  name: "Team Cherry",
  slug: "team-cherry",
  description: "Studio indé australien créateur de Hollow Knight.",
  logo_url: null,
  country: { id: 1, name: "Australie", code: "AU", slug: "australia", flag_url: null },
  status: "ACTIVE",
  founded_year: 2014,
  closed_year: null,
  parent: null,
  parent_relation: null,
  children: [],
  events: [],
  external_links: [],
  logo_history: [],
  games_count: 1,
  developed_count: 1,
  published_count: 0,
};

const fakeCreator = {
  id: 1,
  name: "Squeezie",
  slug: "squeezie",
  avatar_url: null,
  channel_url: "https://youtube.com/@squeezie",
  playlists_count: 1,
  videos_count: 5,
  total_duration_seconds: 18000,
  unique_games_count: 1,
};

const fakePlaylist = {
  id: 1,
  name: "Let's Play Hollow Knight",
  creator: fakeCreator,
  game: fakeGames[0],
  videos: [
    {
      id: 1,
      youtube_id: "abc123",
      title: "Hollow Knight #1",
      subtitle: "Premier pas",
      thumbnail_url: null,
      duration_seconds: 1200,
    },
  ],
  created_at: "2026-02-15T10:00:00Z",
};

const fakePlatform = {
  id: 1,
  name: "PlayStation 5",
  abbreviation: "PS5",
  slug: "playstation-5",
  release_year: 2020,
  manufacturer: { id: 1, name: "Sony", slug: "sony", code: "SONY" },
  games_count: 2,
};

const fakeAgeRating = {
  id: 1,
  label: "PEGI 18",
  code: "18",
  slug: "pegi-18",
  description: "Réservé aux adultes.",
  image: null,
  organization: { id: 1, code: "PEGI", name: "PEGI", slug: "pegi" },
  games_count: 1,
};

function paginated<T>(results: T[]) {
  return { count: results.length, next: null, previous: null, results };
}

/**
 * Handlers MSW pour les tests d'intégration — couvre tous les endpoints
 * publics consommés par les routes web. Données minimales (mocks plats)
 * volontairement pauvres pour ne pas surcharger les tests : on teste le
 * câblage de chaque route, pas la complétude des données.
 */
export const handlers = [
  // Auth
  http.get("*/v1/me/", () => HttpResponse.json(baseUser)),
  // Par défaut, le compte de test n'a encore ni favoris ni historique.
  // Les scénarios de lecture et de mutation fournissent leurs propres données.
  http.get("*/v1/me/favorites/", () => HttpResponse.json(paginated([]))),
  http.get("*/v1/me/watch-sessions/", () => HttpResponse.json(paginated([]))),
  http.get("*/v1/me/watch-sessions/continue/", () => HttpResponse.json([])),
  http.post("*/v1/auth/web/login/", async ({ request }) => {
    const body = (await request.json()) as { username: string; password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Identifiants invalides" }, { status: 401 });
    }
    // Mot de passe `2fa` → identifiants valides mais 2FA active : aucune
    // session posée, l'UI bascule sur l'écran de code avec le pending token.
    if (body.password === "2fa") {
      return HttpResponse.json({ two_factor_required: true, pending_token: "pending-xyz" });
    }
    return HttpResponse.json({ user: baseUser });
  }),
  http.post("*/v1/auth/web/logout/", () => HttpResponse.json({})),
  http.post("*/v1/auth/web/refresh/", () => HttpResponse.json({})),
  http.post("*/v1/auth/register/", async ({ request }) => {
    const body = (await request.json()) as { username: string; email: string };
    return HttpResponse.json(
      { ...baseUser, username: body.username, email: body.email, is_staff: false },
      { status: 201 },
    );
  }),
  // Vérification d'e-mail PAR CODE (remplace le lien tokenisé).
  http.post("*/v1/auth/verify-email/confirm/", async ({ request }) => {
    const body = (await request.json()) as { email: string; code: string };
    if (body.code !== "123456") {
      return HttpResponse.json({ detail: "Code invalide ou expiré." }, { status: 400 });
    }
    return HttpResponse.json({ detail: "Adresse e-mail vérifiée." });
  }),
  http.post("*/v1/auth/verify-email/request/", () =>
    HttpResponse.json({ detail: "Si un compte existe, un code a été envoyé." }),
  ),
  http.post("*/v1/auth/resend-verification/", () =>
    HttpResponse.json({ detail: "E-mail renvoyé si le compte existe." }),
  ),

  // 2FA login (deux temps) : le mot de passe `2fa` déclenche la branche
  // `2fa_required` côté login plus haut ; ici on complète avec le code.
  http.post("*/v1/auth/2fa/login/", async ({ request }) => {
    const body = (await request.json()) as { code?: string; recovery_code?: string };
    if (body.code === "123456" || body.recovery_code === "recovery-1") {
      return HttpResponse.json({ user: baseUser });
    }
    return HttpResponse.json({ detail: "Code invalide." }, { status: 400 });
  }),

  // Réinitialisation de mot de passe par code (anti-énumération : 200 neutre).
  http.post("*/v1/auth/password/reset/request/", () =>
    HttpResponse.json({ detail: "Si un compte existe, un code a été envoyé." }),
  ),
  http.post("*/v1/auth/password/reset/confirm/", async ({ request }) => {
    const body = (await request.json()) as { code: string; new_password: string };
    if (body.code !== "123456") {
      return HttpResponse.json({ detail: "Code invalide." }, { status: 400 });
    }
    if (body.new_password === "weak") {
      return HttpResponse.json({ new_password: ["Mot de passe trop faible."] }, { status: 400 });
    }
    return HttpResponse.json({ detail: "Mot de passe réinitialisé." });
  }),

  // Changement de mot de passe (connecté) — 400 si mauvais mdp actuel.
  http.post("*/v1/auth/password/change/", async ({ request }) => {
    const body = (await request.json()) as { current_password: string };
    if (body.current_password === "wrong") {
      return HttpResponse.json({ current_password: ["Mot de passe incorrect."] }, { status: 400 });
    }
    return HttpResponse.json({ user: baseUser });
  }),

  // 2FA TOTP : setup / confirm / disable / regenerate.
  http.post("*/v1/auth/2fa/setup/", () =>
    HttpResponse.json({
      secret: "JBSWY3DPEHPK3PXP",
      provisioning_uri: "otpauth://totp/Gamestackr:admin?secret=JBSWY3DPEHPK3PXP",
      qr_png: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUg==",
    }),
  ),
  // La confirmation 2FA exige le mot de passe (réauthentification anti-verrouillage).
  // `wrong` → 400 mot de passe incorrect ; code != 123456 → 400 code invalide.
  http.post("*/v1/auth/2fa/confirm/", async ({ request }) => {
    const body = (await request.json()) as { code: string; password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Mot de passe incorrect." }, { status: 400 });
    }
    if (body.code !== "123456") {
      return HttpResponse.json({ detail: "Code invalide." }, { status: 400 });
    }
    return HttpResponse.json({ recovery_codes: ["aaaa-1111", "bbbb-2222", "cccc-3333"] });
  }),
  http.post("*/v1/auth/2fa/disable/", async ({ request }) => {
    const body = (await request.json()) as { password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Vérification échouée." }, { status: 400 });
    }
    return HttpResponse.json({ detail: "2FA désactivée." });
  }),
  http.post("*/v1/auth/2fa/recovery-codes/regenerate/", async ({ request }) => {
    const body = (await request.json()) as { password: string };
    if (body.password === "wrong") {
      return HttpResponse.json({ detail: "Vérification échouée." }, { status: 400 });
    }
    return HttpResponse.json({ recovery_codes: ["dddd-4444", "eeee-5555", "ffff-6666"] });
  }),
  http.post("*/v1/me/terms-acceptance/", () =>
    HttpResponse.json({ document_type: "terms", version: "2026-06-02" }, { status: 201 }),
  ),

  // Documents légaux (éditables en admin, servis par l'API).
  http.get("*/v1/legal/:key/", ({ params }) => {
    const titles: Record<string, string> = {
      privacy: "Politique de confidentialité",
      terms: "Conditions générales d'utilisation",
      legal_notice: "Mentions légales",
      cookies: "Politique relative aux cookies",
    };
    const key = String(params.key);
    return HttpResponse.json({
      slug: `/${key}`,
      title: titles[key] ?? "Document légal",
      description: "Description du document légal.",
      updatedAt: "2026-06-02",
      version: "2026-06-02",
      intro: "Introduction du document.",
      sections: [
        { id: "responsable", heading: "Responsable du traitement", body: "Corps de la section." },
        { id: "droits", heading: "Vos droits", body: "Détail des droits." },
      ],
    });
  }),
  http.patch("*/v1/me/", async ({ request }) => {
    const patch = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ ...baseUser, ...patch });
  }),
  http.delete("*/v1/me/", () => new HttpResponse(null, { status: 204 })),
  http.get("*/v1/me/export/", () =>
    HttpResponse.json({
      export_version: "1",
      generated_at: "2026-06-02T00:00:00Z",
      profile: baseUser,
      watch_sessions: [],
      terms_acceptances: [],
    }),
  ),

  // Games
  http.get("*/v1/games/year-range/", () => HttpResponse.json({ min: 1985, max: 2026 })),
  http.get("*/v1/games/", ({ request }) => {
    const url = new URL(request.url);
    const search = url.searchParams.get("search");
    const filtered = search
      ? fakeGames.filter((g) => g.name.toLowerCase().includes(search.toLowerCase()))
      : fakeGames;
    return HttpResponse.json(paginated(filtered));
  }),
  http.get("*/v1/games/:slug/", ({ params }) => {
    const game = fakeGames.find((g) => g.slug === params.slug);
    return game
      ? HttpResponse.json(game)
      : HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),

  // Taxonomies — list + detail
  http.get("*/v1/genres/", () =>
    HttpResponse.json(
      paginated([
        { id: 1, name: "Metroidvania", slug: "metroidvania", description: "", games_count: 1 },
        { id: 2, name: "Platformer", slug: "platformer", description: "", games_count: 1 },
      ]),
    ),
  ),
  http.get("*/v1/genres/:slug/", ({ params }) =>
    HttpResponse.json({
      id: 1,
      name: "Metroidvania",
      slug: params.slug,
      description: "Genre métroidvanesque",
      games_count: 1,
    }),
  ),
  http.get("*/v1/franchises/", () =>
    HttpResponse.json(
      paginated([
        {
          id: 1,
          name: "Hollow Knight",
          slug: "hollow-knight",
          description: "",
          games_count: 1,
          first_release_year: 2017,
          last_release_year: 2017,
        },
      ]),
    ),
  ),
  http.get("*/v1/franchises/:slug/", ({ params }) =>
    HttpResponse.json({
      id: 1,
      name: "Hollow Knight",
      slug: params.slug,
      description: "Franchise indé",
      games_count: 1,
    }),
  ),
  http.get("*/v1/tags/", () =>
    HttpResponse.json(
      paginated([{ id: 1, name: "Indie", slug: "indie", description: "", games_count: 2 }]),
    ),
  ),
  http.get("*/v1/tags/:slug/", ({ params }) =>
    HttpResponse.json({
      id: 1,
      name: "Indie",
      slug: params.slug,
      description: "Jeux indépendants",
      games_count: 2,
    }),
  ),

  // Companies (studios)
  http.get("*/v1/companies/", () => HttpResponse.json(paginated([fakeCompany]))),
  http.get("*/v1/companies/:slug/", ({ params }) => {
    if (params.slug === "team-cherry") return HttpResponse.json(fakeCompany);
    return HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),
  http.get("*/v1/companies/:slug/games-decades/", () =>
    HttpResponse.json([{ decade: 2010, role: "DEVELOPER", count: 1 }]),
  ),
  http.get("*/v1/companies/:slug/developed-games/", () => HttpResponse.json(paginated(fakeGames))),
  http.get("*/v1/companies/:slug/published-games/", () => HttpResponse.json(paginated([]))),

  // Creators
  http.get("*/v1/creators/", () => HttpResponse.json(paginated([fakeCreator]))),
  http.get("*/v1/creators/:slug/", ({ params }) => {
    if (params.slug === "squeezie") return HttpResponse.json(fakeCreator);
    return HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),
  http.get("*/v1/creators/:slug/games/", () => HttpResponse.json(fakeGames)),
  http.get("*/v1/creators/:slug/row-playlists/", () => HttpResponse.json([])),

  // Playlists
  http.get("*/v1/playlists/", () => HttpResponse.json(paginated([]))),
  http.get("*/v1/playlists/:id/", ({ params }) => {
    if (params.id === "1") return HttpResponse.json(fakePlaylist);
    return HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),

  // Platforms — paginated (api-client utilise fetchAllPages)
  http.get("*/v1/platforms/", () => HttpResponse.json(paginated([fakePlatform]))),
  http.get("*/v1/platforms/:slug/", ({ params }) => {
    if (params.slug === "playstation-5") return HttpResponse.json(fakePlatform);
    return HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),

  // Age ratings — paginated (api-client utilise fetchAllPages)
  http.get("*/v1/age-ratings/", () => HttpResponse.json(paginated([fakeAgeRating]))),
  http.get("*/v1/age-ratings/:slug/", ({ params }) => {
    if (params.slug === "pegi-18") return HttpResponse.json(fakeAgeRating);
    return HttpResponse.json({ detail: "Not found" }, { status: 404 });
  }),

  // Countries — paginated (api-client utilise fetchAllPages)
  http.get("*/v1/countries/", () => HttpResponse.json(paginated([]))),

  // Feedback — token de formulaire anti-spam + contact + signalements.
  // Les POST renvoient le payload reçu (forme ContactMessage / Report) pour
  // que les tests vérifient le câblage form_token / website / cible.
  http.get("*/v1/feedback/form-token/", () => HttpResponse.json({ token: "test-form-token" })),
  http.post("*/v1/feedback/contact/", async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(
      {
        id: 1,
        name: body.name,
        email: body.email,
        subject: body.subject ?? "",
        message: body.message,
      },
      { status: 201 },
    );
  }),
  http.post("*/v1/feedback/reports/", async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json(
      {
        id: 1,
        game: body.game ?? null,
        company: body.company ?? null,
        video: body.video ?? null,
        category: body.category,
        message: body.message ?? "",
        email: body.email ?? "",
      },
      { status: 201 },
    );
  }),
];
