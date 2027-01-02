/**
 * Tests CreatorAvatar — variant photo (avatar_url) + fallback initiale.
 */

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorAvatar } from "@/components/CreatorAvatar";

describe("CreatorAvatar — variant photo", () => {
  it("rend l'img avec avatar_url + alt + dimensions", () => {
    const { container } = render(
      <CreatorAvatar name="Squeezie" avatarUrl="https://yt/avatar.jpg" size={64} />,
    );
    const img = container.querySelector("img");
    expect(img?.getAttribute("src")).toBe("https://yt/avatar.jpg");
    expect(img?.getAttribute("alt")).toBe("Squeezie");
    expect(img?.style.width).toBe("64px");
  });

  it("remplace une photo cassée et réessaie si son URL change", () => {
    const { rerender } = render(<CreatorAvatar name="Anna" avatarUrl="/absent.jpg" />);
    fireEvent.error(screen.getByRole("img", { name: "Anna" }));
    expect(screen.getByText("A")).toBeInTheDocument();
    rerender(<CreatorAvatar name="Anna" avatarUrl="/avatar.jpg" />);
    expect(screen.getByRole("img", { name: "Anna" })).toHaveAttribute("src", "/avatar.jpg");
  });

  it("fallback initiale sans avatarUrl", () => {
    render(<CreatorAvatar name="Anonymous" avatarUrl={null} size={40} />);
    expect(screen.getByText("A")).toBeInTheDocument();
  });
});
