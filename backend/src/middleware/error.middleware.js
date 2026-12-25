export function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// Express identifies error handlers by their four parameters.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode ?? err.status ?? 500;
  let message = err.message || "Something went wrong.";
  let errors = err.errors ?? null;

  if (err.name === "ValidationError" && err.errors) {
    statusCode = 422;
    message = "Validation failed. Please check the highlighted fields.";
    errors = Object.fromEntries(
      Object.entries(err.errors).map(([field, detail]) => [field, detail.message]),
    );
  } else if (err.name === "CastError") {
    statusCode = 400;
    message = "Invalid identifier.";
    errors = null;
  } else if (err.code === 11000) {
    statusCode = 409;
    message = "An account with these details already exists.";

    const duplicateFields = Object.keys(err.keyPattern ?? err.keyValue ?? {});
    const duplicateMessages = {
      email: "An account with this email already exists.",
      phone: "An account with this phone number already exists.",
    };
    const duplicateErrors = Object.fromEntries(
      duplicateFields
        .filter((field) => duplicateMessages[field])
        .map((field) => [field, duplicateMessages[field]]),
    );

    errors = Object.keys(duplicateErrors).length > 0 ? duplicateErrors : null;
  } else if (err.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON request body.";
    errors = null;
  } else if (err.type === "entity.too.large") {
    const isImageUpload = /^\/api\/(?:events\/poster|auth\/me\/profile-image)(?:\?|$)/.test(
      req.originalUrl ?? "",
    );
    statusCode = isImageUpload ? 400 : 413;
    message = isImageUpload
      ? "Image is too large. Maximum size is 2 MB."
      : "Request body is too large.";
    errors = null;
  }

  if (statusCode >= 500) {
    // Intentionally thrown 5xx ApiErrors carry safe, user-facing messages
    // (for example OTP delivery not configured or unavailable).
    if (err.name !== "ApiError") {
      console.error(err);
      statusCode = 500;
      message = "Internal server error.";
      errors = null;
    } else {
      console.error(`API error ${statusCode}: ${message}`);
    }
  }

  const payload = { success: false, message };
  if (errors) payload.errors = errors;

  res.status(statusCode).json(payload);
}
