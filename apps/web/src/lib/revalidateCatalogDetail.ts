import type { ShouldRevalidateFunction } from "react-router";

/** Seul le slug détermine la fiche. Les filtres interrogent le catalogue côté client. */
export const revalidateCatalogDetail: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}) => {
  if (
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }
  return defaultShouldRevalidate;
};
