export class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

export const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
};

const mapPostgresError = (err) => {
  switch (err.code) {
    case '23505':
      return { statusCode: 409, message: 'A record with this value already exists.' };
    case '22P02':
      return { statusCode: 400, message: 'Invalid input format.' };
    case '23503':
      return { statusCode: 400, message: 'Referenced record does not exist.' };
    case '23502':
      return { statusCode: 400, message: 'A required field is missing.' };
    case 'ECONNREFUSED':
    case 'ETIMEDOUT':
    case '57P01':
    case '08006':
    case '08001':
      return { statusCode: 503, message: 'Database service is temporarily unavailable. Please try again.' };
    default:
      return null;
  }
};

export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let statusCode = err.statusCode || err.status || 500;
  let message = 'Internal server error';

  if (err.type === 'entity.parse.failed' || (err instanceof SyntaxError && err.status === 400 && 'body' in err)) {
    statusCode = 400;
    message = 'Invalid JSON payload in request body.';
  } else if (err.type === 'entity.too.large') {
    statusCode = 413;
    message = 'Request payload is too large.';
  } else if (err.name === 'MulterError') {
    statusCode = 400;
    if (err.code === 'LIMIT_FILE_SIZE') {
      message = 'Uploaded file exceeds the 10MB size limit.';
    } else {
      message = 'File upload error.';
    }
  } else if (err.code === 'INVALID_FILE_TYPE') {
    statusCode = 400;
    message = err.message;
  } else if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Session expired. Please log in again.';
  } else if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    message = 'Invalid authentication token.';
  } else if (err.isOperational) {
    statusCode = err.statusCode;
    message = err.message;
  } else {
    const pgMapped = mapPostgresError(err);
    if (pgMapped) {
      statusCode = pgMapped.statusCode;
      message = pgMapped.message;
    } else if (process.env.NODE_ENV !== 'production' && err.message) {
      message = err.message;
    }
  }

  // Log safe diagnostic metadata (never log request bodies, passwords, or auth tokens)
  const logPayload = {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    code: err.code || err.name || 'ERROR',
    message: err.message || message
  };

  if (statusCode >= 500) {
    console.error('[Server Error]', logPayload);
    if (err.stack && process.env.NODE_ENV !== 'production') {
      console.error(err.stack);
    }
  } else {
    console.warn('[Request Error]', logPayload);
  }

  const responseBody = {
    success: false,
    message
  };

  if (err.code && err.isOperational) {
    responseBody.code = err.code;
  }

  return res.status(statusCode).json(responseBody);
};
