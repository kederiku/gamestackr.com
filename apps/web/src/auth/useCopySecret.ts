import { useEffect, useState } from "react";

/** Uniquement le résultat de la copie. La clé ou les codes restent dans le dialogue. */
export function useCopySecret() {
  const [result, setResult] = useState<"idle" | "copied" | "failed">("idle");
  useEffect(() => {
    if (result !== "copied") return;
    const timer = setTimeout(() => setResult("idle"), 2000);
    return () => clearTimeout(timer);
  }, [result]);

  const copy = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setResult("copied");
    } catch {
      setResult("failed");
    }
  };
  return { copy, copied: result === "copied", failed: result === "failed" };
}
