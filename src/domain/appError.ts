export class AppError extends Error {
  statusCode: number;
  error: string;
  details: Array<{ field: string; issue: string }>;

  constructor(
    statusCode: number,
    error: string,
    message: string,
    details: Array<{ field: string; issue: string }> = []
  ) {
    super(message);
    this.statusCode = statusCode;
    this.error = error;
    this.details = details;
  }
}
