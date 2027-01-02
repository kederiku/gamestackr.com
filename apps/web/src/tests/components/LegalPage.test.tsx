import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { LegalPage } from "@/components/LegalPage";
import { server } from "../msw/server";
import { renderRoute } from "../utils";

const failure = () =>
  http.get("*/v1/legal/cookies/", () => new HttpResponse(null, { status: 503 }), { once: true });
const page = [{ path: "/", element: <LegalPage docKey="cookies" /> }];

it("annonce un seul chargement et permet de récupérer le document sur place", async () => {
  const user = userEvent.setup();
  server.use(failure());
  renderRoute(page);
  expect(screen.getAllByRole("status")).toHaveLength(1);
  expect(await screen.findByRole("alert")).toHaveTextContent("Document indisponible");
  await user.click(screen.getByRole("button", { name: "Réessayer" }));
  expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
    "Politique relative aux cookies",
  );
});

it("laisse le texte consultable quand son actualisation échoue", async () => {
  const { queryClient } = renderRoute(page);
  await screen.findByText("Introduction du document.");
  server.use(failure());
  await queryClient.invalidateQueries();
  expect(await screen.findByRole("alert")).toHaveTextContent(/actualiser/i);
  expect(screen.getByText("Introduction du document.")).toBeVisible();
});
