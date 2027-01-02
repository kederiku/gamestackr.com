import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LoadMore } from "@/components/LoadMore";

it("signale uniquement un chargement réel, garde le focus et évite un second envoi", async () => {
  const onLoadMore = vi.fn();
  const user = userEvent.setup();
  const props = { items: "jeux", failed: false, loading: false, onLoadMore } as const;
  const { rerender } = render(<LoadMore {...props} />);
  expect(screen.queryByRole("status")).toBeNull();
  const button = screen.getByRole("button", { name: "Charger plus de jeux" });
  await user.click(button);
  rerender(<LoadMore {...props} loading />);
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(screen.getByRole("status")).toHaveTextContent(/chargement/i);
  await user.keyboard("{Enter}");
  expect(onLoadMore).toHaveBeenCalledTimes(1);
  rerender(<LoadMore {...props} failed />);
  expect(screen.getByRole("alert")).toHaveTextContent(/charger la suite/i);
  expect(screen.getByRole("button", { name: "Réessayer" })).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(onLoadMore).toHaveBeenCalledTimes(2);
});
