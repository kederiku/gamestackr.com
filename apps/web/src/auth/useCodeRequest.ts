import { useEffect, useState } from "react";
import type { api } from "@/api/queries";

/** Même envoi neutre pour l'activation d'un compte et le mot de passe oublié. */
export function useCodeRequest(request: ReturnType<typeof api.useRequestEmailCode>) {
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const send = (email: string, onSuccess: () => void) => {
    if (!email.trim() || request.isPending || cooldown > 0) return;
    request.mutate(
      { email: email.trim() },
      {
        onSuccess: () => {
          setCooldown(30);
          onSuccess();
        },
      },
    );
  };

  return {
    send,
    cooldown,
    isPending: request.isPending,
    sent: request.isSuccess,
    error: request.error,
    clear: () => {
      if (request.isError || request.isSuccess) request.reset();
    },
  };
}
