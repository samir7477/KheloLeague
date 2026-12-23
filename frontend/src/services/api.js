const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000/api";

export class ApiError extends Error {
  constructor(message, { status = 0, errors = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Shared fetch wrapper for all frontend API services.
 * Sends the httpOnly auth cookie with every request, optionally attaches a
 * short-lived verification bearer token, and normalizes errors.
 */
export async function apiRequest(
  path,
  { body, headers, credentials = "include", token, ...options } = {},
) {
  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const isBlob = typeof Blob !== "undefined" && body instanceof Blob;
  const isJsonBody = body !== undefined && !isFormData && !isBlob;

  let response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      credentials,
      headers: {
        ...(isJsonBody ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...headers,
      },
      body:
        body === undefined
          ? undefined
          : isFormData || isBlob
            ? body
            : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(
      "Unable to connect to the server. Please check your connection and try again.",
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(data?.message ?? "Request failed. Please try again.", {
      status: response.status,
      errors: data?.errors ?? null,
    });
  }

  return data;
}
