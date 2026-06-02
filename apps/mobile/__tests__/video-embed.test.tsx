import { fireEvent, render, screen } from "@testing-library/react-native";
import { VideoEmbed } from "@/components/VideoEmbed";

// Stub du player YouTube : expose un bouton qui déclenche onError, pour pouvoir
// forcer l'état d'erreur depuis le test sans WebView réelle.
jest.mock("react-native-youtube-iframe", () => {
  const { Pressable, Text } = jest.requireActual("react-native");
  return {
    __esModule: true,
    default: ({ onError }: { onError?: () => void }) => (
      <Pressable testID="trigger-error" onPress={() => onError?.()}>
        <Text>iframe</Text>
      </Pressable>
    ),
  };
});

describe("VideoEmbed", () => {
  it("affiche le player par défaut (pas d'erreur)", () => {
    render(<VideoEmbed youtubeId="abc123" width={320} height={180} />);
    expect(screen.getByTestId("trigger-error")).toBeTruthy();
    expect(screen.queryByText("Vidéo indisponible")).toBeNull();
  });

  it("affiche le fallback d'erreur quand onError fire", () => {
    render(<VideoEmbed youtubeId="abc123" width={320} height={180} />);
    fireEvent.press(screen.getByTestId("trigger-error"));
    expect(screen.getByText("Vidéo indisponible")).toBeTruthy();
  });

  it("réinitialise hasError quand youtubeId change (passage à une autre vidéo)", () => {
    const { rerender } = render(<VideoEmbed youtubeId="abc123" width={320} height={180} />);
    // On force l'erreur sur la 1re vidéo.
    fireEvent.press(screen.getByTestId("trigger-error"));
    expect(screen.getByText("Vidéo indisponible")).toBeTruthy();

    // Nouvelle vidéo (même composant monté) : l'erreur doit être reset et le
    // player retenter la lecture.
    rerender(<VideoEmbed youtubeId="def456" width={320} height={180} />);
    expect(screen.queryByText("Vidéo indisponible")).toBeNull();
    expect(screen.getByTestId("trigger-error")).toBeTruthy();
  });

  it("le bouton Réessayer ré-affiche le player", () => {
    render(<VideoEmbed youtubeId="abc123" width={320} height={180} />);
    fireEvent.press(screen.getByTestId("trigger-error"));
    fireEvent.press(screen.getByLabelText("Réessayer la lecture de la vidéo"));
    expect(screen.queryByText("Vidéo indisponible")).toBeNull();
    expect(screen.getByTestId("trigger-error")).toBeTruthy();
  });
});
