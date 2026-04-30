import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchX } from "lucide-react";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { GradientButton } from "@/components/GradientButton";
import { PlaceholderImage } from "@/components/PlaceholderImage";
import { SearchBar } from "@/components/SearchBar";

describe("Chip", () => {
  it("affiche le label et déclenche onClick", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(<Chip label="Action" onClick={onClick} />);
    await user.click(screen.getByRole("button"));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.getByText("Action")).toBeInTheDocument();
  });
});

describe("GradientButton", () => {
  it("affiche le label par défaut", () => {
    render(<GradientButton label="Se connecter" />);
    expect(screen.getByRole("button", { name: "Se connecter" })).toBeInTheDocument();
  });

  it("masque le label en loading", () => {
    render(<GradientButton label="Se connecter" loading />);
    expect(screen.queryByText("Se connecter")).not.toBeInTheDocument();
  });

  it("est désactivé en loading", () => {
    render(<GradientButton label="Se connecter" loading />);
    expect(screen.getByRole("button")).toBeDisabled();
  });
});

describe("SearchBar", () => {
  it("met à jour la valeur via onChange", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<SearchBar value="" onChange={onChange} />);
    await user.type(screen.getByPlaceholderText("Rechercher"), "witcher");
    expect(onChange).toHaveBeenCalled();
  });

  it("affiche le bouton clear quand non vide", () => {
    render(<SearchBar value="witcher" onChange={() => {}} />);
    expect(screen.getByLabelText("Effacer")).toBeInTheDocument();
  });

  it("ne montre pas le bouton clear quand vide", () => {
    render(<SearchBar value="" onChange={() => {}} />);
    expect(screen.queryByLabelText("Effacer")).not.toBeInTheDocument();
  });
});

describe("EmptyState", () => {
  it("affiche le titre et la description", () => {
    render(<EmptyState icon={SearchX} title="Aucun résultat" description="Essayez autre chose" />);
    expect(screen.getByText("Aucun résultat")).toBeInTheDocument();
    expect(screen.getByText("Essayez autre chose")).toBeInTheDocument();
  });
});

describe("PlaceholderImage", () => {
  it("affiche le nom du jeu", () => {
    render(<PlaceholderImage slug="the-witcher-3" name="The Witcher 3" />);
    expect(screen.getByText("The Witcher 3")).toBeInTheDocument();
  });
});
