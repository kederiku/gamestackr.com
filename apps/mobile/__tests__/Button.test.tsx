import { render, screen } from "@testing-library/react-native";
import { Button } from "@/components/Button";

describe("Button", () => {
  it("affiche le label fourni", () => {
    render(<Button label="Se connecter" />);
    expect(screen.getByText("Se connecter")).toBeTruthy();
  });

  it("affiche un loader quand loading=true", () => {
    render(<Button label="X" loading />);
    expect(screen.queryByText("X")).toBeNull();
  });
});
