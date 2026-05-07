import { createBrowserRouter } from "react-router";
import AppLayout from "@/routes/_layout";
import ProtectedRoute from "@/routes/_protected";

// Code-split : chaque route page est chargée à la demande pour réduire le bundle initial.
// _layout, _protected et login restent eager (shell + entrée auth).
const lazyDefault = (loader: () => Promise<{ default: React.ComponentType }>) => async () => ({
  Component: (await loader()).default,
});

export const router = createBrowserRouter([
  {
    path: "/login",
    lazy: lazyDefault(() => import("@/routes/login")),
  },
  {
    Component: AppLayout,
    children: [
      // Routes publiques : navigation libre sans login
      { index: true, lazy: lazyDefault(() => import("@/routes/home")) },
      { path: "browse", lazy: lazyDefault(() => import("@/routes/browse")) },
      { path: "games/:slug", lazy: lazyDefault(() => import("@/routes/games.$slug")) },
      { path: "creators/:slug", lazy: lazyDefault(() => import("@/routes/creators.$slug")) },
      // Hubs taxonomies — 1 page indexable par slug (SEO maillage interne).
      { path: "genres/:slug", lazy: lazyDefault(() => import("@/routes/genres.$slug")) },
      {
        path: "franchises/:slug",
        lazy: lazyDefault(() => import("@/routes/franchises.$slug")),
      },
      { path: "tags/:slug", lazy: lazyDefault(() => import("@/routes/tags.$slug")) },
      { path: "studios/:slug", lazy: lazyDefault(() => import("@/routes/studios.$slug")) },
      {
        path: "platforms/:slug",
        lazy: lazyDefault(() => import("@/routes/platforms.$slug")),
      },
      {
        path: "playlists/:id/videos/:youtubeId",
        lazy: lazyDefault(() => import("@/routes/playlists.$id.videos.$youtubeId")),
      },
      // Routes auth-only : redirigent vers /login?next=… via ProtectedRoute
      {
        Component: ProtectedRoute,
        children: [{ path: "profile", lazy: lazyDefault(() => import("@/routes/profile")) }],
      },
      { path: "*", lazy: lazyDefault(() => import("@/routes/not-found")) },
    ],
  },
]);
