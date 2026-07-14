export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly headers?: HeadersInit,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function apiJson(
  body: unknown,
  init: ResponseInit & { status?: number } = {},
): Response {
  const headers = new Headers(init.headers);
  headers.set("cache-control", "no-store");
  headers.set("content-type", "application/json; charset=utf-8");
  headers.set("x-content-type-options", "nosniff");

  return new Response(JSON.stringify(body), { ...init, headers });
}

export async function withApi(
  operation: () => Promise<Response>,
): Promise<Response> {
  try {
    return await operation();
  } catch (error: unknown) {
    if (error instanceof ApiError) {
      return apiJson(
        { error: { code: error.code, message: error.message } },
        { status: error.status, headers: error.headers },
      );
    }

    // Deliberately do not log or serialize the underlying error. Database and
    // platform exceptions can contain private runtime details.
    return apiJson(
      {
        error: {
          code: "internal_error",
          message: "The request could not be completed.",
        },
      },
      { status: 500 },
    );
  }
}
