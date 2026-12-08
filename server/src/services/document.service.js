
import { randomUUID } from 'node:crypto'
import { extname } from 'node:path'
import mongoose from 'mongoose'

import cloudinary from '../config/cloudinary.js'
import WorkerDocument from '../models/WorkerDocument.js'
import Worker from '../models/Worker.js'
import CorrectionRequest from '../models/CorrectionRequest.js'
import { recordAuditEvent } from './auditLog.service.js'
import { scanUploadedBuffer } from './malwareScan.service.js'

// ============================================
// DOCUMENT CONSTANTS
// ============================================

const DOCUMENT_FOLDER = 'workcred/documents'

const ALLOWED_APPLICATION_STATUSES = [
  'DRAFT',
  'ACTION_NEEDED',
]

const ALLOWED_DOCUMENT_REVIEW_STATUSES = [
  'PENDING',
  'UNDER_REVIEW',
]

const ALLOWED_PREVIEW_EXTENSIONS = [
  '.pdf',
  '.jpg',
  '.jpeg',
  '.png',
]

const PREVIEW_URL_VALIDITY_SECONDS = 60

const ALLOWED_REVIEW_DECISIONS = [
  'APPROVED',
  'REJECTED',
  'REUPLOAD_REQUIRED',
]

const ALLOWED_ADMIN_ROLES = [
  'SENIOR_REVIEWER',
  'COMPLIANCE_LEAD',
]

// ============================================
// ERROR HELPER
// ============================================

const createServiceError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

// ============================================
// ID VALIDATION
// ============================================

const validateObjectId = (id, label = 'ID') => {
  if (!mongoose.isValidObjectId(id)) {
    throw createServiceError(`Invalid ${label}`, 400)
  }
}

// ============================================
// ADMIN AUTHORIZATION
// ============================================

const validateAdminActor = (actor) => {
  if (!actor?.id) {
    throw createServiceError('Authenticated administrator is required', 401)
  }

  if (!mongoose.isValidObjectId(actor.id)) {
    throw createServiceError('Invalid administrator identity', 401)
  }

  if (!ALLOWED_ADMIN_ROLES.includes(actor.role)) {
    throw createServiceError(
      'You are not authorized to perform this operation',
      403
    )
  }
}

// ============================================
// SAFE DOCUMENT RESPONSE
// ============================================

// Never expose Cloudinary credentials, storage IDs,
// permanent delivery URLs or private internal metadata.

const toSafeDocumentResponse = (document) => ({
  id: document._id,
  documentType: document.documentType,
  originalFileName: document.originalFileName,
  mimeType: document.mimeType,
  fileSize: document.fileSize,
  reviewStatus: document.reviewStatus,
  reviewedAt: document.reviewedAt || null,
  uploadedAt: document.uploadedAt,
  createdAt: document.createdAt,
  updatedAt: document.updatedAt,
})

// ============================================
// CLOUDINARY UPLOAD HELPER
// ============================================

const uploadToCloudinary = (fileBuffer, publicId) => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        public_id: publicId,
        folder: DOCUMENT_FOLDER,
        resource_type: 'raw',
        type: 'authenticated',
        overwrite: false,
        unique_filename: false,
      },
      (error, result) => {
        if (error) {
          return reject(error)
        }

        if (!result?.public_id || !result?.asset_id) {
          return reject(
            new Error('Cloudinary returned an incomplete upload response')
          )
        }

        resolve(result)
      }
    )

    uploadStream.end(fileBuffer)
  })
}

// ============================================
// CLOUDINARY CLEANUP
// ============================================

const deleteCloudinaryAsset = async (publicId) => {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'raw',
      type: 'authenticated',
      invalidate: true,
    })

    if (!['ok', 'not found'].includes(result?.result)) {
      console.error(
        'WORKCRED document cleanup requires investigation:',
        result?.result || 'Unknown Cloudinary response'
      )
    }
  } catch (error) {
    console.error(
      'WORKCRED document cleanup failed:',
      error.message
    )
  }
}

// ============================================
// UPLOAD WORKER DOCUMENT
// ============================================

const uploadWorkerDocument = async ({
  workerId,
  mobileNumber,
  documentType,
  file,
}) => {
  if (!workerId) {
    throw createServiceError(
      'Authenticated worker is required',
      401
    )
  }

  if (
    !file?.buffer ||
    !file.verifiedMimeType ||
    !file.size
  ) {
    throw createServiceError(
      'A validated document file is required',
      400
    )
  }

  if (file.size > 5 * 1024 * 1024) {
    throw createServiceError(
      'File size exceeds the maximum allowed limit of 5 MB',
      413
    )
  }

  if (!documentType) {
    throw createServiceError(
      'Document category is required',
      400
    )
  }

  const worker = await Worker.findById(workerId)
    .select('_id mobileNumber applicationStatus')

  if (!worker) {
    throw createServiceError(
      'Worker account was not found',
      404
    )
  }

  if (mobileNumber && worker.mobileNumber !== mobileNumber) {
    throw createServiceError(
      'Worker identity verification failed',
      403
    )
  }

  if (
    !ALLOWED_APPLICATION_STATUSES.includes(
      worker.applicationStatus
    )
  ) {
    throw createServiceError(
      'Documents cannot be uploaded for the current application status',
      409
    )
  }

  // Prevent duplicate active uploads for the same category while
  // preserving previous REJECTED or REUPLOAD_REQUIRED history.
  const existingActiveDocument = await WorkerDocument.findOne({
    workerId,
    documentType,
    reviewStatus: {
      $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'],
    },
  }).select('_id reviewStatus')

  if (existingActiveDocument) {
    throw createServiceError(
      'A document of this category has already been uploaded and is active',
      409
    )
  }

  const scanResult = await scanUploadedBuffer(
    file.buffer,
    file.verifiedMimeType
  )

  if (scanResult.status === 'INFECTED') {
    await recordAuditEvent({
      actor: {
        name: worker.applicationId || 'Worker',
        role: 'WORKER',
      },
      action: 'DOCUMENT_MALWARE_BLOCKED',
      targetType: 'WORKER',
      targetId: worker._id,
      targetReference: worker.applicationId,
      summary: `Blocked infected ${documentType} upload (${scanResult.engine})`,
      outcome: 'FAILURE',
      metadata: {
        documentType,
        engine: scanResult.engine,
        sha256: scanResult.sha256,
      },
    })

    throw createServiceError(
      'Uploaded document failed malware screening and was rejected',
      422
    )
  }

  const publicId = `worker_${workerId}_${randomUUID()}`

  const cloudinaryResult = await uploadToCloudinary(
    file.buffer,
    publicId
  )

  try {
    const document = await WorkerDocument.create({
      workerId,
      documentType,
      originalFileName: file.originalname,
      mimeType: file.verifiedMimeType,
      fileSize: file.size,
      storageProvider: 'CLOUDINARY',
      cloudinaryPublicId: cloudinaryResult.public_id,
      cloudinaryAssetId: cloudinaryResult.asset_id,
      resourceType: 'raw',
      deliveryType: 'authenticated',
      malwareScanStatus: scanResult.status,
      malwareScanEngine: scanResult.engine,
      malwareScannedAt: scanResult.scannedAt,
      malwareScanDetails: scanResult.details,
      fileSha256: scanResult.sha256,
      reviewStatus: 'PENDING',
      uploadedAt: new Date(),
    })

    // Mark matching open document-reupload correction requests as addressed.
    if (worker.applicationStatus === 'ACTION_NEEDED') {
      await CorrectionRequest.updateMany(
        {
          workerId,
          category: 'DOCUMENT_REUPLOAD',
          affectedDocumentType: documentType,
          status: 'OPEN',
        },
        {
          $set: {
            status: 'ADDRESSED',
            replacementDocumentId: document._id,
            addressedAt: new Date(),
          },
        }
      )
    }

    return toSafeDocumentResponse(document)
  } catch (databaseError) {
    await deleteCloudinaryAsset(
      cloudinaryResult.public_id
    )

    throw databaseError
  }
}

// ============================================
// ADMIN: GET PROVIDER DOCUMENTS
// ============================================

const getWorkerDocumentsForAdmin = async ({
  workerId,
  actor,
}) => {
  validateAdminActor(actor)
  validateObjectId(workerId, 'Worker ID')

  const worker = await Worker.findById(workerId)
    .select('_id applicationId')

  if (!worker) {
    throw createServiceError(
      'Worker account was not found',
      404
    )
  }

  const documents = await WorkerDocument.find({
    workerId: worker._id,
  })
    .select(
      'documentType originalFileName mimeType fileSize reviewStatus reviewedAt uploadedAt createdAt updatedAt'
    )
    .sort({ uploadedAt: -1 })

  return {
    workerId: worker._id,
    applicationId: worker.applicationId,
    total: documents.length,
    documents: documents.map(toSafeDocumentResponse),
  }
}

// ============================================
// ADMIN: GENERATE SECURE DOCUMENT PREVIEW
// ============================================

const getAdminDocumentPreview = async ({
  documentId,
  actor,
  req,
}) => {
  validateAdminActor(actor)
  validateObjectId(documentId, 'Document ID')

  const document = await WorkerDocument.findById(documentId)

  if (!document) {
    throw createServiceError(
      'Document record was not found',
      404
    )
  }

  // Enforce pre-scan gating: files must be scanned CLEAN before preview access.
  if (document.malwareScanStatus !== 'CLEAN') {
    throw createServiceError(
      `Document cannot be previewed while malware scan status is ${document.malwareScanStatus || 'PENDING_SCAN'}`,
      403
    )
  }

  if (
    document.storageProvider !== 'CLOUDINARY' ||
    document.resourceType !== 'raw' ||
    document.deliveryType !== 'authenticated' ||
    !document.cloudinaryPublicId
  ) {
    throw createServiceError(
      'Document storage configuration is invalid',
      500
    )
  }

  const worker = await Worker.findById(document.workerId)
    .select('_id applicationId')

  if (!worker) {
    throw createServiceError(
      'Associated worker account was not found',
      404
    )
  }

  const extension = extname(
    document.originalFileName || ''
  ).toLowerCase()

  if (!ALLOWED_PREVIEW_EXTENSIONS.includes(extension)) {
    throw createServiceError(
      'This document format cannot be previewed',
      415
    )
  }

  // Cloudinary signs a private download URL.
  // The link expires after 60 seconds.
  const expiresAt =
    Math.floor(Date.now() / 1000) +
    PREVIEW_URL_VALIDITY_SECONDS

  const previewUrl = cloudinary.utils.private_download_url(
    document.cloudinaryPublicId,
    extension.slice(1),
    {
      resource_type: 'raw',
      type: 'authenticated',
      expires_at: expiresAt,
    }
  )

  if (!previewUrl) {
    throw createServiceError(
      'Unable to generate secure document preview',
      502
    )
  }

  // Record the preview event without storing the file URL,
  // filename, Cloudinary ID or other sensitive information.
  await recordAuditEvent({
    actor,
    action: 'DOCUMENT_PREVIEWED',
    targetType: 'WORKER',
    targetId: worker._id,
    targetReference: worker.applicationId,
    summary: 'Administrator generated a secure document preview',
    outcome: 'SUCCESS',
    metadata: {
      recordId: document._id.toString(),
    },
    req,
  })

  return {
    previewUrl,
    expiresAt: new Date(expiresAt * 1000),
    expiresInSeconds: PREVIEW_URL_VALIDITY_SECONDS,
    mimeType: document.mimeType,
  }
}

// ============================================
// ADMIN: REVIEW WORKER DOCUMENT
// ============================================

const reviewWorkerDocument = async ({
  documentId,
  decision,
  reason,
  actor,
  req,
}) => {
  validateAdminActor(actor)
  validateObjectId(documentId, 'Document ID')

  if (!ALLOWED_REVIEW_DECISIONS.includes(decision)) {
    throw createServiceError(
      'Invalid document review decision',
      400
    )
  }

  if (
    typeof reason !== 'string' ||
    reason.trim().length < 10 ||
    reason.trim().length > 1000
  ) {
    throw createServiceError(
      'Review reason must contain between 10 and 1000 characters',
      400
    )
  }

  const session = await mongoose.startSession()

  let reviewedDocument = null

  try {
    await session.withTransaction(async () => {
      const document = await WorkerDocument.findOne({
        _id: documentId,
        reviewStatus: {
          $in: ALLOWED_DOCUMENT_REVIEW_STATUSES,
        },
      }).session(session)

      if (!document) {
        const existingDocument = await WorkerDocument.findById(
          documentId
        ).session(session)

        if (!existingDocument) {
          throw createServiceError(
            'Document record was not found',
            404
          )
        }

        throw createServiceError(
          'This document has already been reviewed or is not available for review',
          409
        )
      }

      const worker = await Worker.findById(document.workerId)
        .select('_id applicationId')
        .session(session)

      if (!worker) {
        throw createServiceError(
          'Associated worker account was not found',
          404
        )
      }

      const updatedDocument = await WorkerDocument.findOneAndUpdate(
        {
          _id: document._id,
          reviewStatus: {
            $in: ALLOWED_DOCUMENT_REVIEW_STATUSES,
          },
        },
        {
          $set: {
            reviewStatus: decision,
            reviewedBy: actor.id,
            reviewedAt: new Date(),
            reviewNote: reason.trim(),
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      )

      if (!updatedDocument) {
        throw createServiceError(
          'Document review could not be completed because its status changed',
          409
        )
      }

      if (decision === 'REUPLOAD_REQUIRED') {
        await CorrectionRequest.create(
          [
            {
              workerId: worker._id,
              applicationId: worker.applicationId,
              category: 'DOCUMENT_REUPLOAD',
              affectedDocumentType: document.documentType,
              documentId: document._id,
              instructions: reason.trim(),
              requestedBy: {
                adminId: new mongoose.Types.ObjectId(actor.id),
                name: actor.name,
                role: actor.role,
              },
              status: 'OPEN',
            },
          ],
          { session }
        )
      }

      await recordAuditEvent({
        actor,
        action: 'DOCUMENT_REVIEWED',
        targetType: 'WORKER',
        targetId: worker._id,
        targetReference: worker.applicationId,
        summary: 'Administrator reviewed a worker document',
        outcome: 'SUCCESS',
        metadata: {
          recordId: document._id.toString(),
          reviewStatus: decision,
        },
        req,
        session,
      })

      reviewedDocument = toSafeDocumentResponse(
        updatedDocument
      )
    })

    return reviewedDocument
  } finally {
    await session.endSession()
  }
}

// ============================================
// EXPORT SERVICES
// ============================================

export {
  uploadWorkerDocument,
  getWorkerDocumentsForAdmin,
  getAdminDocumentPreview,
  reviewWorkerDocument,
}
