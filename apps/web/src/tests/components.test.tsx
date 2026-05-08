import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchX, ShieldAlert } from "lucide-react";
import { MemoryRouter } from "react-router";
import { describe, expect, it, vi } from "vitest";
import { Chip } from "@/components/Chip";
import { EmptyState } from "@/components/EmptyState";
import { MetaBadges } from "@/components/game-detail/MetaBadges";
import { GradientButton } from "@/components/GradientButton";
import { LoadingSpinner } from "@/components/LoadingSpinner";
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

  it("ajoute la classe min-h en mode fullHeight", () => {
    const { container } = render(<EmptyState icon={SearchX} title="Vide" fullHeight />);
    // Le wrapper extérieur du composant doit porter min-h-[60vh].
    expect(container.firstChild).toHaveClass("min-h-[60vh]");
  });

  it("rend l'action quand fournie", async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        icon={SearchX}
        title="Vide"
        action={
          <button type="button" onClick={onAction}>
            Réessayer
          </button>
        }
      />,
    );
    await user.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(onAction).toHaveBeenCalledOnce();
  });
});

describe("LoadingSpinner", () => {
  it("rend avec un role status et un aria-label par défaut", () => {
    render(<LoadingSpinner />);
    expect(screen.getByRole("status")).toHaveAttribute("aria-label", "Chargement");
  });

  it("respecte un label custom", () => {
    render(<LoadingSpinner label="Recherche en cours" />);
    expect(screen.getByLabelText("Recherche en cours")).toBeInTheDocument();
  });

  it("applique la classe size selon la prop", () => {
    const { rerender } = render(<LoadingSpinner size="sm" />);
    expect(screen.getByRole("status")).toHaveClass("size-6");
    rerender(<LoadingSpinner size="md" />);
    expect(screen.getByRole("status")).toHaveClass("size-8");
    rerender(<LoadingSpinner size="lg" />);
    expect(screen.getByRole("status")).toHaveClass("size-10");
  });

  it("centre verticalement en fullHeight", () => {
    const { container } = render(<LoadingSpinner fullHeight />);
    expect(container.firstChild).toHaveClass("min-h-[60vh]");
  });
});

describe("MetaBadges", () => {
  // biome-ignore lint/suspicious/noExplicitAny: minimal shape — on construit
  // l'objet age_rating juste assez pour la rendre.
  const buildAgeRating = (
    organizationCode: string,
    code: string,
    label: string,
    slug = `${organizationCode.toLowerCase()}-${code}`,
  ): any => ({
    age_rating: {
      id: 1,
      // `organization` est désormais un objet nested {id, code, name, slug}
      // (FK RatingOrganization). Avant c'était un string.
      organization: {
        id: 1,
        code: organizationCode,
        name: organizationCode,
        slug: organizationCode.toLowerCase(),
      },
      code,
      label,
      slug,
      image: null,
    },
    descriptors: [],
  });

  it("rend rien quand la liste est vide", () => {
    const { container } = render(<MetaBadges ageRatings={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it("rend un badge par age_rating, cliquable vers /age-ratings/<slug>", () => {
    render(
      <MemoryRouter>
        <MetaBadges
          ageRatings={[
            buildAgeRating("PEGI", "18", "PEGI 18"),
            buildAgeRating("USK", "18", "USK 18"),
          ]}
        />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /PEGI 18/ })).toHaveAttribute(
      "href",
      "/age-ratings/pegi-18",
    );
    expect(screen.getByRole("link", { name: /USK 18/ })).toHaveAttribute(
      "href",
      "/age-ratings/usk-18",
    );
  });

  it("affiche l'icône fallback ShieldAlert quand pas d'image", () => {
    // ShieldAlert est l'icône lucide importée pour s'assurer qu'elle est
    // résolvable depuis le test (pas de side-effect si pas utilisée).
    expect(ShieldAlert).toBeDefined();
    const { container } = render(
      <MemoryRouter>
        <MetaBadges ageRatings={[buildAgeRating("PEGI", "18", "PEGI 18")]} />
      </MemoryRouter>,
    );
    // Pas d'<img> car pas d'image → seul l'icône SVG fallback
    expect(container.querySelector("img")).toBeNull();
    expect(container.querySelector("svg")).not.toBeNull();
  });
});

describe("PlaceholderImage", () => {
  it("affiche le nom du jeu", () => {
    render(<PlaceholderImage slug="the-witcher-3" name="The Witcher 3" />);
    expect(screen.getByText("The Witcher 3")).toBeInTheDocument();
  });
});
