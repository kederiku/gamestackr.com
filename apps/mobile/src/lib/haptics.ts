import * as Haptics from "expo-haptics";
import { usePreferencesStore } from "./preferences";

function isEnabled() {
  return usePreferencesStore.getState().hapticsEnabled;
}

/** Tap léger : selection card, chip, bouton secondaire. */
export function tapLight() {
  if (!isEnabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Tap medium : action principale (login, tab switch, primary button). */
export function tapMedium() {
  if (!isEnabled()) return;
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** Notification de succès (login OK, action terminée). */
export function notifySuccess() {
  if (!isEnabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Notification d'erreur (login échoué, requête KO). */
export function notifyError() {
  if (!isEnabled()) return;
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
