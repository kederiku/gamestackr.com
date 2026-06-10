import { ApiError } from "@gamestackr/api-client";
import { getAccessToken, getRefreshToken, setAccessToken, setTokens } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";
import { API_URL } from "@/lib/env";

// Ré-export : la classe vit dans `@gamestackr/api-client` (partagée web/mobile,
// consommée par la `retryPolicy` commune). Ré-exportée pour préserver les
// imports existants (`import { ApiError } from "@/api/client"`).
export { ApiError };

interface FetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  auth?: boolean;
  /** Timeout en ms avant abort. Défaut : `DEFAULT_TIMEOUT_MS`. Passer 0 ou
   *  Infinity pour désactiver (ex: long-polling). */
  timeoutMs?: number;
  _retried?: boolean;
}

/** Timeout par défaut. 10 s couvre les requêtes lentes (3G, cold cache backend)
 *  sans laisser l'utilisateur bloqué indéfiniment sur un skeleton (le natif
 *  fetch RN attend ~60-120 s sans signal). */
const DEFAULT_TIMEOUT_MS = 10_000;

/** Wrap fetch avec un AbortController qui se déclenche après `timeoutMs`. Si
 *  le signal de l'appelant abort avant le timeout, on respecte aussi son
 *  abort (chained). */
async function fetchWithTimeout(
  url: string,
  init: RequestInit & { timeoutMs?: number },
): Promise<Response> {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, signal: externalSignal, ...rest } = init;

  // 0 / Infinity → pas de timeout (cas explicite).
  if (!timeoutMs || timeoutMs === Number.POSITIVE_INFINITY) {
    return fetch(url, { ...rest, signal: externalSignal });
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  // Si l'appelant fournit déjà un signal (ex: RQ cancel sur navigation),
  // on chaîne : son abort déclenche aussi le nôtre.
  const externalAbortListener = () => controller.abort();
  externalSignal?.addEventListener("abort", externalAbortListener);

  try {
    return await fetch(url, { ...rest, signal: controller.signal });
  } catch (err) {
    // AbortError : peut venir de notre timeout OU du signal externe.
    // Re-throw en TimeoutError côté nous pour que ApiError soit clair.
    if (err instanceof Error && err.name === "AbortError" && !externalSignal?.aborted) {
      throw new ApiError(`Timeout après ${timeoutMs}ms`, 0, null);
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener("abort", externalAbortListener);
  }
}

/** Single-flight du refresh. Au boot de la home plusieurs requêtes partent en
 *  parallèle (useMe, recent games, genres…) ; si l'access est expiré elles
 *  prennent toutes un 401 en même temps. Sans mutualisation, chacune lance son
 *  propre refresh avec le MÊME refresh token : avec ROTATE_REFRESH_TOKENS +
 *  BLACKLIST_AFTER_ROTATION côté backend, le premier refresh rotate+blackliste
 *  le token et les refresh concurrents échouent → déconnexion d'une session
 *  pourtant valide. On partage donc une unique promise. */
let refreshPromise: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = doRefresh().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
}

async function doRefresh(): Promise<string | null> {
  const refresh = await getRefreshToken();
  if (!refresh) return null;

  const response = await fetchWithTimeout(`${API_URL}/v1/auth/token/refresh/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok) {
    // Log explicite : sans ce log, un rejet du refresh (token expiré, banni,
    // backend rate-limit, etc.) silencieusement bascule l'app en mode anonyme
    // sans aucune trace dans les logs Metro/EAS. Précieux pour debug réseau.
    if (__DEV__) {
      console.warn("[apiFetch] Refresh token rejected:", response.status);
    }
    return null;
  }

  // ROTATE_REFRESH_TOKENS=True côté backend : la réponse contient un NOUVEAU
  // refresh et l'ancien est blacklisté (BLACKLIST_AFTER_ROTATION). On DOIT
  // persister ce refresh rotaté, sinon le prochain refresh présentera un token
  // blacklisté → 401 → déconnexion ~15 min après le login.
  const data = (await response.json()) as { access: string; refresh?: string };
  if (data.refresh) {
    await setTokens(data.access, data.refresh);
  } else {
    await setAccessToken(data.access);
  }
  return data.access;
}

export async function apiFetch<T = unknown>(path: string, options: FetchOptions = {}): Promise<T> {
  const { auth = true, headers = {}, _retried = false, timeoutMs, ...rest } = options;

  // N'injecter `Content-Type: application/json` que s'il y a un corps de
  // requête (POST/PATCH/PUT) — aligné avec le client web. Sur un GET/DELETE
  // sans body ce header est trompeur. Un header custom fourni par l'appelant
  // n'est jamais écrasé.
  const finalHeaders: Record<string, string> = { ...headers };
  if (rest.body != null && finalHeaders["Content-Type"] === undefined) {
    finalHeaders["Content-Type"] = "application/json";
  }

  if (auth) {
    const access = await getAccessToken();
    if (access) finalHeaders.Authorization = `Bearer ${access}`;
  }

  const response = await fetchWithTimeout(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    timeoutMs,
  });

  if (response.status === 401 && auth && !_retried) {
    const newAccess = await refreshAccessToken();
    if (!newAccess) {
      // Le refresh token est rejeté : on clear les tokens et on bascule
      // l'app en mode anonyme. Le toast est affiché par <SessionExpiredToast />
      // dans le root layout. Pas de navigation forcée — l'utilisateur peut
      // continuer à parcourir le catalogue public.
      await useAuthStore.getState().markSessionExpired();
      throw new ApiError("Session expirée", 401, null);
    }
    return apiFetch<T>(path, { ...options, _retried: true });
  }

  const isJson = response.headers.get("content-type")?.includes("application/json");
  const body = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    throw new ApiError(`Requête échouée: ${response.status}`, response.status, body);
  }

  return body as T;
}
