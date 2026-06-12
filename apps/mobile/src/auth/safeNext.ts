import type { Href } from "expo-router";

/**
 * Sanitise le `?next=` reçu (potentiellement via deep link non fiable).
 *
 * Règles (parité web — apps/web/src/routes/login.tsx `safeNext`) :
 * - uniquement un chemin interne commençant par "/" ;
 * - jamais "//" (URL relative-de-protocole type //attacker.com) ;
 * - jamais /login ni /register (évite les boucles de redirection : ces écrans
 *   redirigent eux-mêmes vers `next` quand l'utilisateur est déjà connecté).
 * Sinon repli sur la home.
 */
export function safeNext(raw: string | undefined): Href {
  if (!raw?.startsWith("/") || raw.startsWith("//")) {
    return "/(app)/(tabs)" as Href;
  }
  if (raw.startsWith("/login") || raw.startsWith("/register")) {
    return "/(app)/(tabs)" as Href;
  }
  return raw as Href;
}
