/**
 * Tests Skeleton — gestion du reduce-motion (BUG-M9).
 *
 * On vérifie que :
 *  - sans reduce-motion : la boucle shimmer démarre (withRepeat) et n'est PAS
 *    annulée immédiatement ;
 *  - avec reduce-motion : l'animation en cours est annulée (cancelAnimation)
 *    et le calque shimmer n'est pas monté.
 *
 * Le mock global de react-native-reanimated (jest.setup.ts) expose withRepeat
 * et cancelAnimation en no-op — on les espionne ici.
 */

import { render } from "@testing-library/react-native";
import { cancelAnimation, withRepeat } from "react-native-reanimated";
import { Skeleton } from "@/components/Skeleton";

// Pilotable par test : valeur renvoyée par useReduceMotionEnabled.
let mockReduceMotionValue = false;
jest.mock("@/lib/useReduceMotionEnabled", () => ({
  useReduceMotionEnabled: () => mockReduceMotionValue,
}));

const withRepeatSpy = withRepeat as unknown as jest.Mock;
const cancelAnimationSpy = cancelAnimation as unknown as jest.Mock;

describe("Skeleton — reduce-motion", () => {
  beforeEach(() => {
    mockReduceMotionValue = false;
    withRepeatSpy.mockClear();
    cancelAnimationSpy.mockClear();
  });

  it("démarre la boucle shimmer sans annulation quand reduce-motion=false", () => {
    render(<Skeleton style={{ width: 100, height: 20 }} />);
    expect(withRepeatSpy).toHaveBeenCalled();
    expect(cancelAnimationSpy).not.toHaveBeenCalled();
  });

  it("annule l'animation et ne démarre pas de boucle quand reduce-motion=true", () => {
    mockReduceMotionValue = true;
    render(<Skeleton style={{ width: 100, height: 20 }} />);
    expect(cancelAnimationSpy).toHaveBeenCalled();
    expect(withRepeatSpy).not.toHaveBeenCalled();
  });

  it("annule l'animation au unmount (cleanup) quand reduce-motion=false", () => {
    const { unmount } = render(<Skeleton style={{ width: 100, height: 20 }} />);
    cancelAnimationSpy.mockClear();
    unmount();
    expect(cancelAnimationSpy).toHaveBeenCalled();
  });
});
