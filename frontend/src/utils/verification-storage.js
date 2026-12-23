const VERIFICATION_TOKEN_KEY = "kl-otp-token";
const VERIFICATION_DELIVERY_KEY = "kl-otp-delivery";

/**
 * Stores the short-lived verification token and initial delivery result for
 * the current browser tab only. Never stored in localStorage or cookies.
 */
export function saveVerificationSession({ verificationToken, delivery }) {
  if (typeof window === "undefined") return;

  if (verificationToken) {
    window.sessionStorage.setItem(VERIFICATION_TOKEN_KEY, verificationToken);
  }
  window.sessionStorage.setItem(
    VERIFICATION_DELIVERY_KEY,
    JSON.stringify(
      delivery ?? {
        delivered: false,
        reason: null,
        message: null,
        failedChannels: [],
      },
    ),
  );
}

export function readVerificationSession() {
  if (typeof window === "undefined") {
    return { token: "", delivery: null, error: "" };
  }

  const token = window.sessionStorage.getItem(VERIFICATION_TOKEN_KEY) || "";
  const rawDelivery = window.sessionStorage.getItem(VERIFICATION_DELIVERY_KEY);

  if (!rawDelivery) {
    return { token, delivery: null, error: "" };
  }

  try {
    return { token, delivery: JSON.parse(rawDelivery), error: "" };
  } catch {
    window.sessionStorage.removeItem(VERIFICATION_DELIVERY_KEY);
    return {
      token,
      delivery: null,
      error: "The saved verification details could not be read. Please sign up again.",
    };
  }
}

export function clearVerificationSession() {
  if (typeof window === "undefined") return;

  window.sessionStorage.removeItem(VERIFICATION_TOKEN_KEY);
  window.sessionStorage.removeItem(VERIFICATION_DELIVERY_KEY);
}
