import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CreatorChip } from "@/components/CreatorChip";

describe("CreatorChip", () => {
  it("montre la photo et ne fait annoncer le nom qu'une fois", () => {
    render(
      <button type="button">
        <CreatorChip name="Vykker" avatarUrl="https://yt.example/avatar.jpg" />
      </button>,
    );
    expect(screen.getByAltText("Vykker")).toHaveAttribute("src", "https://yt.example/avatar.jpg");
    expect(screen.getByRole("button", { name: "Vykker" })).toBeInTheDocument();
  });

  it("conserve le nom et affiche une initiale sans photo", () => {
    render(<CreatorChip name="Vykker" avatarUrl={null} />);
    expect(screen.getByText("V")).toBeVisible();
    expect(screen.getByText("Vykker")).toBeVisible();
  });

  it("conserve la même taille en cas d'erreur d'image", () => {
    render(<CreatorChip name="Alice" avatarUrl="/avatar.jpg" />);
    fireEvent.error(screen.getByAltText("Alice"));
    expect(screen.getByText("A")).toHaveStyle({ width: "16px", height: "16px" });
  });
});
