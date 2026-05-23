import { render } from "@testing-library/react-native";
import { usePreferencesStore } from "@/lib/preferences";
import { OnboardingGate } from "@/onboarding/OnboardingGate";

const mockReplace = jest.fn();
const mockSegments = jest.fn<string[], []>();

jest.mock("expo-router", () => ({
  useRouter: () => ({ replace: mockReplace }),
  useSegments: () => mockSegments(),
}));

describe("OnboardingGate", () => {
  beforeEach(() => {
    mockReplace.mockClear();
    mockSegments.mockReturnValue([]);
  });

  it("ne redirige pas tant que les preferences ne sont pas hydratées", () => {
    usePreferencesStore.setState({ hydrated: false, onboardingCompleted: false });
    mockSegments.mockReturnValue(["(app)", "(tabs)"]);

    render(<OnboardingGate />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("redirige vers /onboarding si hydraté et onboarding non complété", () => {
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: false });
    mockSegments.mockReturnValue(["(app)", "(tabs)"]);

    render(<OnboardingGate />);
    expect(mockReplace).toHaveBeenCalledWith("/onboarding");
  });

  it("ne redirige pas si déjà sur la route onboarding", () => {
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: false });
    mockSegments.mockReturnValue(["onboarding"]);

    render(<OnboardingGate />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("ne redirige pas si onboarding déjà complété", () => {
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: true });
    mockSegments.mockReturnValue(["(app)", "(tabs)"]);

    render(<OnboardingGate />);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("ne redirige pas si segments est vide (1er tick router pas encore prêt)", () => {
    usePreferencesStore.setState({ hydrated: true, onboardingCompleted: false });
    mockSegments.mockReturnValue([]);

    render(<OnboardingGate />);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
