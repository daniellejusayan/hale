// An error that carries an HTTP status code. Throw it anywhere in a route
// (Express 5 forwards errors from async handlers to the error middleware).
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (msg, details) => new HttpError(400, msg, details);
/** 400 with per-field messages, shown next to the inputs: fieldError({ "profile.goal": "..." }). */
export const fieldError = (fields, msg = "Please check the highlighted fields.") => Object.assign(new HttpError(400, msg), { fields });
export const unauthorized = (msg = "Please log in to continue.") => new HttpError(401, msg);
export const forbidden = (msg = "You are not allowed to do that.") => new HttpError(403, msg);
export const notFound = (msg = "Not found.") => new HttpError(404, msg);
export const conflict = (msg) => new HttpError(409, msg);
