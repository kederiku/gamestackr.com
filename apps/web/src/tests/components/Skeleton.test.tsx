/**
 * Tests Skeleton + SkeletonCard helpers — rendu de base avec className custom.
 */

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Skeleton, SkeletonCard } from "@/components/Skeleton";

describe("Skeleton helpers", () => {
  it("Skeleton rend la div avec animate shimmer", () => {
    const { container } = render(<Skeleton className="custom" />);
    expect(container.querySelector(".custom")).toBeTruthy();
  });

  it("SkeletonCard rend la combo image + ligne", () => {
    const { container } = render(<SkeletonCard className="w-40" />);
    // Au moins 2 enfants Skeleton (image + ligne titre)
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
  });
});
