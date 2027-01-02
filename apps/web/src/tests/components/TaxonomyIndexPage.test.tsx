import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { TaxonomyIndexPage } from "@/components/TaxonomyIndexPage";

it("trie et prépare les noms des tags une fois par liste puis actualise les liens", async () => {
  const user = userEvent.setup();
  const readName = vi.fn((id: number) => `Catégorie ${id}`);
  const items = Array.from({ length: 100 }, (_, id) => ({
    id,
    slug: `tag-${id}`,
    get name() {
      return readName(id);
    },
    games_count: id,
  }));
  const { rerender } = render(
    <TaxonomyIndexPage taxonomyKind="tags" items={items} isLoading={false} isError={false} />,
    { wrapper: MemoryRouter },
  );
  const input = screen.getByRole("searchbox");
  readName.mockClear();
  await user.type(input, "categ");
  expect(screen.getByRole("status")).toHaveTextContent("100 tags");
  expect(readName).toHaveBeenCalledTimes(0);
  rerender(
    <TaxonomyIndexPage
      taxonomyKind="tags"
      items={[{ id: 1, name: "Catégorie test", slug: "nouveau", games_count: 1 }]}
      isLoading={false}
      isError={false}
    />,
  );
  expect(input).toHaveFocus();
  expect(screen.getByRole("status")).toHaveTextContent("1 tag");
  expect(screen.getByRole("link", { name: /Catégorie test/ })).toHaveAttribute(
    "href",
    "/tags/nouveau",
  );
});
