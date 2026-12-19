import "server-only";
export class ServiceError extends Error {
  constructor(
    message: string,
    public readonly status: number
  ) {
    super(message);
    this.name = "ServiceError";
  }
}
export function publicError(error: unknown) {
  if (error instanceof ServiceError) return { status: error.status, message: error.message };
  if (error instanceof Error && (error.name.includes("Drizzle") || "query" in error))
    return { status: 500, message: "Database operation failed" };
  return { status: 400, message: error instanceof Error ? error.message : "Operation failed" };
}
