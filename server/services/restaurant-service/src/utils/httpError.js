/** An error with an HTTP status code; the error middleware turns it into `{ error }`. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
