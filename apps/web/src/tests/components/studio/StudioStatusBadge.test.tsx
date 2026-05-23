/**
 * Tests StudioStatusBadge — couverture de tous les statuts.
 */

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { StudioStatusBadge } from "@/components/studio/StudioStatusBadge";

describe("StudioStatusBadge — tous les statuts", () => {
  it.each([
    ["ACTIVE", "Actif"],
    ["ACQUIRED", "Acquis"],
    ["MERGED", "Fusionné"],
    ["CLOSED", "Fermé"],
    ["DEFUNCT", "Disparu"],
  ])("status=%s → label '%s' + role img + aria-label", (status, expectedLabel) => {
    render(<StudioStatusBadge status={status as never} />);
    expect(screen.getByText(expectedLabel)).toBeInTheDocument();
    const badge = screen.getByRole("img");
    expect(badge.getAttribute("aria-label")).toContain(expectedLabel);
  });
});
