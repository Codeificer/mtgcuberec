import type { Context } from "hono";

export function errorHandler(err: Error, c: Context): Response {
  console.error("[MTG API Error]", err);

  if (err.name === "ZodError") {
    return c.json(
      {
        code: "VALIDATION_ERROR",
        message: "Invalid request parameters",
        details: JSON.parse(err.message),
      },
      400
    );
  }

  if (err.message.includes("NOT_FOUND")) {
    return c.json({ code: "NOT_FOUND", message: err.message }, 404);
  }

  return c.json(
    {
      code: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
      request_id: c.get("requestId"),
    },
    500
  );
}
