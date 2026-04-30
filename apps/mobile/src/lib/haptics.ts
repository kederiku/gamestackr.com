import * as Haptics from "expo-haptics";

/** Tap léger : selection card, chip, bouton secondaire. */
export function tapLight() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
}

/** Tap medium : action principale (login, tab switch, primary button). */
export function tapMedium() {
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
}

/** Notification de succès (login OK, action terminée). */
export function notifySuccess() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
}

/** Notification d'erreur (login échoué, requête KO). */
export function notifyError() {
  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
}
