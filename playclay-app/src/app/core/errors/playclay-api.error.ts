/** Typed PlayClay / HTTP failure for UI (design.md §5.3). */
export class PlayClayApiError extends Error {
  constructor(
    message: string,
    readonly statusCode?: number | string,
    readonly httpStatus?: number,
  ) {
    super(message);
    this.name = 'PlayClayApiError';
  }
}
