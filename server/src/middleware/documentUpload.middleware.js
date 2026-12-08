
import multer from 'multer'
import path from 'node:path'
import { fileTypeFromBuffer } from 'file-type'

// ============================================
// FILE UPLOAD CONFIGURATION
// ============================================

const MAX_FILE_SIZE = 5 * 1024 * 1024

const ALLOWED_FILE_TYPES = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
}

// ============================================
// CUSTOM DOCUMENT VALIDATION ERROR
// ============================================

const createDocumentError = (message) => {
  const error = new Error(message)
  error.code = 'INVALID_DOCUMENT_UPLOAD'
  return error
}

// ============================================
// MULTER CONFIGURATION
// ============================================

// Memory storage prevents uploaded documents from
// being written into a publicly accessible directory.
const storage = multer.memoryStorage()

const upload = multer({
  storage,

  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
    fields: 5,
    parts: 6,
  },

  fileFilter: (req, file, callback) => {
    const allowedExtensions =
      ALLOWED_FILE_TYPES[file.mimetype]

    const extension = path.extname(
      file.originalname
    ).toLowerCase()

    if (!allowedExtensions) {
      return callback(
        createDocumentError(
          'Only PDF, JPEG and PNG files are allowed'
        )
      )
    }

    if (!allowedExtensions.includes(extension)) {
      return callback(
        createDocumentError(
          'File extension does not match the declared file type'
        )
      )
    }

    callback(null, true)
  },
})

// ============================================
// SINGLE DOCUMENT UPLOAD
// ============================================

// The expected multipart/form-data field name is "document".
const receiveDocumentFile = upload.single('document')

// ============================================
// ACTUAL FILE SIGNATURE VALIDATION
// ============================================

const validateDocumentFile = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Please select a document to upload',
      })
    }

    // Detect the actual file format from its binary content.
    const detectedType = await fileTypeFromBuffer(
      req.file.buffer
    )

    if (!detectedType) {
      return res.status(400).json({
        success: false,
        message: 'Unable to identify the uploaded file type',
      })
    }

    // Check whether the detected format is supported.
    const allowedExtensions =
      ALLOWED_FILE_TYPES[detectedType.mime]

    if (!allowedExtensions) {
      return res.status(400).json({
        success: false,
        message: 'Unsupported document format',
      })
    }

    // Compare the actual file format with the declared MIME type.
    if (detectedType.mime !== req.file.mimetype) {
      return res.status(400).json({
        success: false,
        message: 'File content does not match the declared MIME type',
      })
    }

    // Verify that the original filename has the correct extension.
    const extension = path.extname(
      req.file.originalname
    ).toLowerCase()

    if (!allowedExtensions.includes(extension)) {
      return res.status(400).json({
        success: false,
        message: 'File extension does not match the actual file content',
      })
    }

    // Store the verified MIME type for the document service.
    req.file.verifiedMimeType = detectedType.mime

    return next()
  } catch (error) {
    return next(error)
  }
}

// ============================================
// EXPORT MIDDLEWARE
// ============================================

const uploadDocument = [
  receiveDocumentFile,
  validateDocumentFile,
]

export default uploadDocument
