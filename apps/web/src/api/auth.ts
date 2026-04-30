import type { components } from "@gamestackr/api-types";
import { apiFetch } from "./client";

type User = components["schemas"]["User"];

export interface LoginInput {
  username: string;
  password: string;
}

export async function loginRequest(input: LoginInput): Promise<{ user: User }> {
  return apiFetch<{ user: User }>("/api/auth/web/login/", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function logoutRequest(): Promise<void> {
  await apiFetch("/api/auth/web/logout/", { method: "POST" });
}

export async function fetchCurrentUser(): Promise<User> {
  return apiFetch<User>("/api/me/");
}
