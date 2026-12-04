export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function jsonSuccess<T>(data: T, status = 200) {
  return Response.json(
    { data, error: null },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export function jsonError(error: unknown) {
  if (error instanceof ApiError) {
    return Response.json(
      { data: null, error: { code: error.code, message: error.message } },
      { status: error.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof SyntaxError) {
    return Response.json(
      {
        data: null,
        error: { code: "INVALID_JSON", message: "Body JSON tidak valid." },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (error instanceof Error && error.name === "ZodError") {
    const issues =
      "issues" in error && Array.isArray(error.issues)
        ? error.issues.map((issue) => ({
            path: Array.isArray(issue.path) ? issue.path.join(".") : "",
            message: typeof issue.message === "string" ? issue.message : "",
          }))
        : [];
    return Response.json(
      {
        data: null,
        error: {
          code: "VALIDATION_ERROR",
          message: "Periksa kembali data yang dikirim.",
          issues,
        },
      },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }

  console.error("API request failed", {
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return Response.json(
    {
      data: null,
      error: {
        code: "INTERNAL_ERROR",
        message: "Terjadi kesalahan pada server.",
      },
    },
    { status: 500, headers: { "Cache-Control": "no-store" } },
  );
}
