/** Client HTTP avec credentials cookies + retry automatique sur 401 via /auth/web/refresh/. */

const rawApiUrl = import.meta.env.VITE_API_URL;

// En dev, valeur vide acceptée : le proxy /api de vite.config.ts redirige vers Django.
// En build prod, VITE_API_URL doit être définie explicitement au moment du build.
if (import.meta.env.PROD && !rawApiUrl) {
  throw new Error(
    "VITE_API_URL est manquant. Définissez-le au build (ex: https://api.gamestackr.com).",
  );
}

const API_URL = rawApiUrl ?? "";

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
  _retried?: boolean;
}

let refreshInFlight: Promise<boolean> | null = null;

async function refreshAccessToken(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    try {
      const response = await fetch(`${API_URL}/api/auth/web/refresh/`, {
        method: "POST",
        credentials: "include",
      });
      return response.ok;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();
  return refreshInFlight;
}

export async function apiFetch<T = unknown>(path: string, options: FetchOptions = {}): Promise<T> {
  const { headers = {}, _retried = false, ...rest } = options;

  const response = await fetch(`${API_URL}${path}`, {
    ...rest,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
  });

  if (response.status === 401 && !_retried && !path.startsWith("/api/auth/web/")) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      return apiFetch<T>(path, { ...options, _retried: true });
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    throw new ApiError(`Requête échouée: ${response.status}`, response.status, body);
  }

  return body as T;
}
