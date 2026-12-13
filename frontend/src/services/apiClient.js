const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

function readCookie(name) {
  return document.cookie
    .split("; ")
    .find((entry) => entry.startsWith(`${name}=`)
    )?.slice(name.length + 1);
}

async function ensureCsrfToken() {
  let token = readCookie("classswap_csrf") ?? readCookie("__Host-classswap_csrf");
  if (token) return token;
  await fetch(`${API_BASE_URL}/health`, {
    credentials: "include",
  });
  token = readCookie("classswap_csrf") ?? readCookie("__Host-classswap_csrf");
  return token;
}

export async function apiRequest(path, options = {}) {
  if (!API_BASE_URL) throw new Error("VITE_API_BASE_URL is not configured.");

  let response;
  const method = String(options.method ?? "GET").toUpperCase();
  let csrfToken = null;
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    csrfToken = await ensureCsrfToken();
  }
  try {
    const isFormData = typeof FormData !== "undefined" && options.body instanceof FormData;
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers: {
        ...(!isFormData ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
        ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      },
      // Confirm cookie/session requirements with the backend before enabling this globally.
      credentials: options.credentials ?? "include",
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new Error("Could not reach the configured API. Check the server, network, and CORS configuration.");
    }
    throw error;
  }

  if (response.status === 204) return null;

  const contentType = response.headers.get("content-type") ?? "";
  const body = contentType.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const detail = typeof body === "object" ? body?.detail : null;
    const message = typeof detail === "string" && detail.trim()
      ? detail
      : typeof detail?.message === "string" && detail.message.trim()
        ? detail.message
      : `The API request failed with status ${response.status}.`;
    const error = new Error(message);
    error.validationErrors = Array.isArray(body?.errors)
      ? body.errors
      : Array.isArray(detail?.errors)
        ? detail.errors
        : [];
    throw error;
  }

  return body;
}
