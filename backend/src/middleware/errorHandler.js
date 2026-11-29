class AppError extends Error {
  constructor(statusCode, code, message, extra = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.extra = extra;
  }
}

function errorHandler(err, req, res, next) {
  // Handle AppError
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      error: {
        code: err.code,
        message: err.message,
        ...err.extra,
      },
    });
  }

  // Handle Zod validation errors
  if (err.name === 'ZodError') {
    const message = err.errors ? err.errors.map((e) => e.message).join(', ') : 'Validation error';
    return res.status(400).json({
      error: {
        code: 'VALIDATION_ERROR',
        message,
      },
    });
  }

  // Handle body-parser JSON syntax error
  if (err.type === 'entity.parse.failed' || err instanceof SyntaxError) {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Invalid JSON payload',
      },
    });
  }

  // Log unhandled server error
  console.error('Unhandled Server Error:', err);

  return res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Internal server error occurred',
    },
  });
}

module.exports = {
  AppError,
  errorHandler,
};
