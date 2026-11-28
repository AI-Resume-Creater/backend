// Success response
export const successResponse = (
  res,
  data = {},
  message = "Success",
  statusCode = 200
) =>
  res.status(statusCode).json({
    success: true,
    message,
    data,
  });

// Error response — never leaks internals for 5xx errors
export const errorResponse = (res, error, statusCode = 500) =>
  res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Something went wrong. Please try again."
        : typeof error === "string"
          ? error
          : error?.message || "Something went wrong",
  });

/** 400 with a readable message. */
export const badRequest = (res, message) =>
  res.status(400).json({ success: false, message });
