export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  // 22P02: a malformed id in the URL or body.
  if (err.code === '22P02') return res.status(404).json({ error: 'לא נמצא' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'בקשה לא תקינה' });
  console.error(err);
  res.status(500).json({ error: 'משהו השתבש בשרת' });
}
