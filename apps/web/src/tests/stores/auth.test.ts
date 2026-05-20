/**
 * Tests auth/store — setUser/reset (Zustand).
 */

import { act } from "react";
import { describe, expect, it } from "vitest";
import { useAuthStore } from "@/auth/store";

describe("auth/store", () => {
  it("setUser stocke et reset vide", () => {
    const user = { id: 1, username: "test", email: null, is_staff: false };
    act(() => useAuthStore.getState().setUser(user as never));
    expect(useAuthStore.getState().user).toEqual(user);
    act(() => useAuthStore.getState().reset());
    expect(useAuthStore.getState().user).toBeNull();
  });
});
