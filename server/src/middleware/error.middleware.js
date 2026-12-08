
import multer from 'multer'

const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err)
  }

  // Handle Multer upload errors.
  if (err instanceof multer.MulterError) {
    const isFileTooLarge = err.code === 'LIMIT_FILE_SIZE'

    return res.status(isFileTooLarge ? 413 : 400).json({
      success: false,
      message: isFileTooLarge
        ? 'File size exceeds the maximum allowed limit of 5 MB'
        : 'Invalid document upload request',
    })
  }

  // Handle document validation errors.
  if (err.code === 'INVALID_DOCUMENT_UPLOAD') {
    return res.status(400).json({
      success: false,
      message: err.message || 'Invalid document upload',
    })
  }

  // Preserve explicitly assigned API error status codes.
  const statusCode =
    Number.isInteger(err.statusCode) &&
    err.statusCode >= 400 &&
    err.statusCode <= 599
      ? err.statusCode
      : 500

  // Log limited diagnostic information without exposing error details
  // to the client.
  console.error('API Error:', {
    name: err.name,
    code: err.code,
    statusCode,
    method: req.method,
    path: req.originalUrl,
  })

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? 'Internal server error'
        : err.message || 'Request failed',
  })
}

export default errorMiddleware
