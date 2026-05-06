import { getAccessToken, getRefreshToken, setAccessToken } from "@/auth/storage";
import { useAuthStore } from "@/auth/store";
import { API_URL } from "@/lib/env";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public body: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface FetchOptions extends Omit<RequestInit, "headers"> {
  headers?: Record<string, string>;
  auth?: boolean;
  _retried?: boolean;
}

async function refreshAccessToken(): Promise<string | null> {
  const refresh = await getRefreshToken();
  if (!refresh) return null;

  const response = await fetch(`${API_URL}/v1/auth/token/refresh/`, {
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

  const data = (await response.json()) as { access: string };
  await setAccessToken(data.access);
  return data.access;
}

export async function apiFetch<T = unknown>(path: string, options: FetchOptions = {}): Promise<T> {
  const { auth = true, headers = {}, _retried = false, ...rest } = options;

  const finalHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    ...headers,
  };

  if (auth) {
    const access = await getAccessToken();
    if (access) finalHeaders.Authorization = `Bearer ${access}`;
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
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
