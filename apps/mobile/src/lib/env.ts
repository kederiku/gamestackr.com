const apiUrl = process.env.EXPO_PUBLIC_API_URL;

if (!apiUrl) {
  throw new Error(
    "EXPO_PUBLIC_API_URL est manquant. Copiez .env.example vers .env et redémarrez Expo.",
  );
}

export const API_URL = apiUrl;
