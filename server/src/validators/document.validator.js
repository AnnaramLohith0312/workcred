
import { z } from 'zod'

import { DOCUMENT_TYPES } from '../models/WorkerDocument.js'

// ============================================
// DOCUMENT UPLOAD VALIDATION
// ============================================

const documentUploadSchema = z
  .object({
    documentType: z.enum(DOCUMENT_TYPES, {
      error: 'Please select a valid document category',
    }),
  })
  .strict()

export {
  documentUploadSchema,
}
