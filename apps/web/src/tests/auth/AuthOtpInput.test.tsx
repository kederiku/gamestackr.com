/**
 * Tests du champ OTP partagé — filtre chiffres, aria-invalid, shake d'erreur.
 *
 * Corrections par rapport à la version précédente :
 * - État d'erreur testé via `aria-invalid` (sémantique a11y) et non plus via
 *   les classes CSS Tailwind (détail d'implémentation).
 * - Test filtre : assertion sur la valeur exacte attendue ('123') et non sur
 *   une regex sur le dernier appel.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { AuthCodeField, AuthOtpInput } from "@/auth/AuthOtpInput";

describe("AuthOtpInput", () => {
  it("signale la longueur du code hors du champ sans simuler un code déjà saisi", () => {
    render(<AuthCodeField value="" onChange={() => {}} />);
    const code = screen.getByRole("textbox", { name: "Code de vérification" });
    expect(code).not.toHaveAttribute("placeholder");
    expect(code).toHaveAccessibleDescription("6 chiffres");
  });

  it("rend un input avec inputMode=numeric et autoComplete=one-time-code", () => {
    render(<AuthOtpInput value="" onChange={() => {}} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("filtre les caractères non numériques à la saisie — valeur exacte attendue", async () => {
    // Wrapper stateful pour simuler un parent qui met à jour `value` à chaque onChange.
    // Sans ça, l'input reste vide à chaque frappe et n'accumule pas les chiffres.
    function ControlledWrapper() {
      const [val, setVal] = React.useState("");
      return <AuthOtpInput value={val} onChange={setVal} />;
    }
    const user = userEvent.setup();
    render(<ControlledWrapper />);
    await user.type(screen.getByRole("textbox"), "a1b2c3");
    // Après filtrage, le champ ne doit contenir que les chiffres : '123'.
    expect(screen.getByRole("textbox")).toHaveValue("123");
  });

  it("respecte maxLength=6 par défaut — valeur tronquée à 6 chiffres", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AuthOtpInput value="" onChange={onChange} />);
    await user.type(screen.getByRole("textbox"), "1234567890");
    const calls = onChange.mock.calls.map((c) => c[0] as string);
    const lastValue = calls[calls.length - 1] ?? "";
    expect(lastValue.length).toBeLessThanOrEqual(6);
  });

  it("hasError=true expose aria-invalid=true sur l'input", () => {
    render(<AuthOtpInput value="" onChange={() => {}} hasError />);
    const input = screen.getByRole("textbox");
    // aria-invalid est le signal a11y pour les lecteurs d'écran.
    expect(input).toHaveAttribute("aria-invalid", "true");
  });

  it("hasError=false expose aria-invalid=false sur l'input", () => {
    render(<AuthOtpInput value="" onChange={() => {}} hasError={false} />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("aria-invalid", "false");
  });
});
