/**
 * Test du store de fermeture du bandeau cookies (persistant).
 */

import { beforeEach, describe, expect, it } from "vitest";
import { useCookieNoticeStore } from "@/consent/store";

describe("useCookieNoticeStore", () => {
  beforeEach(() => {
    useCookieNoticeStore.setState({ dismissed: false });
    try {
      window.localStorage.removeItem("gamestackr.cookie-notice");
    } catch {
      // ignore
    }
  });

  it("n'est pas fermé par défaut", () => {
    expect(useCookieNoticeStore.getState().dismissed).toBe(false);
  });

  it("dismiss() marque le bandeau comme fermé", () => {
    useCookieNoticeStore.getState().dismiss();
    expect(useCookieNoticeStore.getState().dismissed).toBe(true);
  });
});
