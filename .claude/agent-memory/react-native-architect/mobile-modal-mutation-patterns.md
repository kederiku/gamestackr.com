---
name: mobile-modal-mutation-patterns
description: Patterns RN établis dans apps/mobile pour modales, mutations et feedback utilisateur
metadata:
  type: project
---

Patterns réels observés dans `apps/mobile/src/` (au 2026-06-11), à réutiliser pour toute nouvelle feature mobile.

**Why:** garder la cohérence avec l'existant plutôt que réinventer ; ces choix sont déjà testés et validés en prod.

**How to apply:** quand on cadre une feature avec overlay/formulaire/mutation.

- **Modale overlay** : `Modal` natif RN (`transparent`, `animationType="fade"`, `onRequestClose`) enveloppé dans `GestureHandlerRootView` — sans le RootView local, gesture-handler ne reçoit aucun event dans la modale (piège connu, commenté dans `CoverLightbox.tsx`). Le repo n'a PAS de lib bottom-sheet ; ne pas en introduire sans discussion. Pour un formulaire de report court → modale `Modal` natif suffit.
- **Surface hooks unique** : tout passe par `api.useX(...)` (objet `api` dans `apps/mobile/src/api/queries.ts`), qui ré-expose TOUTE la factory `createApiHooks`. Un hook ajouté à la factory est immédiatement dispo côté mobile, zéro re-câblage. Le contrat `apiHooksContract.test.ts` (mobile) vérifie l'égalité exacte des clés.
- **Feedback utilisateur** : `useToast()` (provider global, `toast.show(msg, "success"|"error"|"info")`) pour les confirmations ; `Alert.alert` pour les confirmations destructives ; haptics via `@/lib/haptics` (`tapLight`, `tapMedium`, `notifySuccess`, `notifyError`).
- **Formulaire avec mutation** : pattern `profile.tsx` (delete account) — état local `useState`, bouton `disabled` sur `mutation.isPending` ou champ vide, `mutation.mutate(input, { onSuccess, onError })` avec toast + haptic dans les callbacks.
- **Point d'entrée settings** : `app/(app)/(tabs)/profile.tsx` — sections "À propos" (liens légaux via `expo-web-browser`) ; c'est là qu'on accroche un lien "Contact / Nous écrire".
- **`(app)/_layout.tsx`** = `Stack` simple `headerShown:false`, `animation:slide_from_right`. Pas de garde d'auth (login optionnel). Une route modale Expo Router se déclare via `<Stack.Screen options={{ presentation: 'modal' }} />` dans ce layout.
- **Anonyme** : navigation libre, `useAuthStore((s)=>s.status)` lu là où c'est utile. Reports/contact ouverts aux anonymes (cf. [[feature-feedback-contact-reports]]).
