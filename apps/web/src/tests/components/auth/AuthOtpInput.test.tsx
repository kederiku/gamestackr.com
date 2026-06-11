/**
 * Tests du champ OTP partagé — filtre chiffres + shake d'erreur.
 */

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuthOtpInput } from "@/auth/AuthOtpInput";

describe("AuthOtpInput", () => {
  it("rend un input avec inputMode=numeric et autoComplete=one-time-code", () => {
    render(<AuthOtpInput value="" onChange={() => {}} />);
    const input = screen.getByPlaceholderText("123456");
    expect(input).toHaveAttribute("inputmode", "numeric");
    expect(input).toHaveAttribute("autocomplete", "one-time-code");
  });

  it("filtre les caractères non numériques à la saisie", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AuthOtpInput value="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText("123456"), "a1b2c3");
    // Seuls les chiffres sont transmis à onChange.
    const calls = onChange.mock.calls.map((c) => c[0] as string);
    // Chaque appel est une valeur cumulée filtrée — le dernier appel doit
    // ne contenir que des chiffres.
    const lastValue = calls[calls.length - 1] ?? "";
    expect(/^\d*$/.test(lastValue)).toBe(true);
  });

  it("respecte maxLength=6 par défaut", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<AuthOtpInput value="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText("123456"), "1234567890");
    const calls = onChange.mock.calls.map((c) => c[0] as string);
    const lastValue = calls[calls.length - 1] ?? "";
    expect(lastValue.length).toBeLessThanOrEqual(6);
  });

  it("applique la classe border-danger/60 quand hasError=true", () => {
    render(<AuthOtpInput value="" onChange={() => {}} hasError />);
    const input = screen.getByPlaceholderText("123456");
    // La classe de bordure erreur doit être présente.
    expect(input.className).toMatch(/border-danger/);
  });

  it("n'applique pas la classe border-danger/60 quand hasError=false", () => {
    render(<AuthOtpInput value="" onChange={() => {}} hasError={false} />);
    const input = screen.getByPlaceholderText("123456");
    expect(input.className).not.toMatch(/border-danger/);
  });
});
