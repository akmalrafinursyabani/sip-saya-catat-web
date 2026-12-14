import { apiRequest } from "./client.js";

export function registerAccount({ email, password }) {
  return apiRequest("/auth/register", {
    method: "POST",
    body: { email, password },
    token: null,
    context: "register",
  });
}

export function loginAccount({ email, password }) {
  return apiRequest("/auth/login", {
    method: "POST",
    body: { email, password },
    token: null,
    context: "login",
  });
}

export function fetchCurrentUser() {
  return apiRequest("/auth/me", {
    method: "GET",
    context: "session",
  });
}
