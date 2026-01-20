// src/api/auth.ts
import api from "./http";

const ACCESS_TOKEN_KEY = "econtrol_access_token";

export function getAccessToken() {
  return localStorage.getItem(ACCESS_TOKEN_KEY);
}

export function setAccessToken(token: string | null) {
  if (token) {
    localStorage.setItem(ACCESS_TOKEN_KEY, token);
  } else {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
  }
}

export async function login(username: string, password: string) {
  const { data } = await api.post<{
    access: string;
    refresh: string;
  }>("/api/auth/token/", { username, password });

  setAccessToken(data.access);

  // refresh пока можем не хранить, если тебе не критично
  return data;
}

export function logout() {
  try {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
  } catch (e) {
    // на всякий случай, если localStorage недоступен
    console.error("Logout storage error", e);
  }
}
