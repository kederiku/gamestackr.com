import "@testing-library/jest-native/extend-expect";

jest.mock("expo-secure-store", () => ({
  getItemAsync: jest.fn().mockResolvedValue(null),
  setItemAsync: jest.fn().mockResolvedValue(undefined),
  deleteItemAsync: jest.fn().mockResolvedValue(undefined),
}));

jest.mock(
  "@react-native-async-storage/async-storage",
  () =>
    // biome-ignore lint/suspicious/noExplicitAny: jest mock factory
    require("@react-native-async-storage/async-storage/jest/async-storage-mock") as any,
);
