import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import WorkerDocument from '../models/WorkerDocument.js'
import CorrectionRequest from '../models/CorrectionRequest.js'
import { validateApplicationReadiness } from './worker.service.js'
import { createWorkerNotification } from './notification.service.js'
import { validateWorkerTradeAndSkills } from './taxonomy.service.js'

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const PERMITTED_CORRECTION_PROFILE_FIELDS = [
  'fullName',
  'email',
  'yearOfBirth',
  'preferredLanguage',
  'workAffiliation',
  'primaryTrade',
  'skills',
  'yearsOfExperience',
  'workSummary',
  'workingLocality',
]

const toSafeCorrectionItem = (item) => ({
  id: item._id?.toString?.() || item.id,
  applicationId: item.applicationId,
  category: item.category,
  affectedField: item.affectedField || null,
  affectedDocumentType: item.affectedDocumentType || null,
  documentId: item.documentId?.toString?.() || null,
  instructions: item.instructions,
  requestedByName: item.requestedBy?.name || 'WORKCRED Reviewer',
  requestedByRole: item.requestedBy?.role || null,
  status: item.status,
  workerResponseNote: item.workerResponseNote || null,
  replacementDocumentId: item.replacementDocumentId?.toString?.() || null,
  addressedAt: item.addressedAt || null,
  resolvedAt: item.resolvedAt || null,
  createdAt: item.createdAt,
})

const getWorkerCorrections = async (workerId, mobileNumber) => {
  const worker = await Worker.findById(workerId)
    .select(
      [
        'applicationId',
        'fullName',
        'yearOfBirth',
        'mobileNumber',
        'email',
        'preferredLanguage',
        'workAffiliation',
        'primaryTrade',
        'skills',
        'yearsOfExperience',
        'workSummary',
        'workingLocality',
        'applicationStatus',
        'verificationTier',
        'passStatus',
      ].join(' ')
    )
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }

  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const [corrections, documents] = await Promise.all([
    CorrectionRequest.find({ workerId })
      .select(
        'applicationId category affectedField affectedDocumentType documentId instructions requestedBy.name requestedBy.role status workerResponseNote replacementDocumentId addressedAt resolvedAt createdAt'
      )
      .sort({ createdAt: -1 })
      .lean(),
    WorkerDocument.find({ workerId })
      .select('documentType originalFileName mimeType fileSize reviewStatus reviewNote reviewedAt uploadedAt')
      .sort({ uploadedAt: -1 })
      .lean(),
  ])

  return {
    worker: {
      applicationId: worker.applicationId,
      fullName: worker.fullName,
      yearOfBirth: worker.yearOfBirth,
      email: worker.email || '',
      preferredLanguage: worker.preferredLanguage,
      workAffiliation: worker.workAffiliation,
      primaryTrade: worker.primaryTrade,
      skills: worker.skills || [],
      yearsOfExperience: worker.yearsOfExperience,
      workSummary: worker.workSummary || '',
      workingLocality: worker.workingLocality,
      applicationStatus: worker.applicationStatus,
      verificationTier: worker.verificationTier,
      passStatus: worker.passStatus,
    },
    corrections: corrections.map(toSafeCorrectionItem),
    documents: documents.map((doc) => ({
      id: doc._id?.toString?.() || doc.id,
      documentType: doc.documentType,
      originalFileName: doc.originalFileName,
      mimeType: doc.mimeType,
      fileSize: doc.fileSize,
      reviewStatus: doc.reviewStatus,
      reviewNote: doc.reviewNote || null,
      reviewedAt: doc.reviewedAt || null,
      uploadedAt: doc.uploadedAt,
    })),
  }
}

const updateWorkerCorrectionProfile = async (
  workerId,
  mobileNumber,
  profileData
) => {
  const updateData = {}

  for (const field of PERMITTED_CORRECTION_PROFILE_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(profileData, field)) {
      updateData[field] = profileData[field]
    }
  }

  if (updateData.email === '') {
    updateData.email = null
  }

  if (Object.keys(updateData).length === 0) {
    throw createHttpError('No valid permitted profile fields were provided', 400)
  }

  if (updateData.primaryTrade || updateData.skills) {
    const existingForTaxonomy = await Worker.findById(workerId)
      .select('primaryTrade skills')
      .lean()
    const targetTrade = updateData.primaryTrade || existingForTaxonomy?.primaryTrade
    const targetSkills = updateData.skills || existingForTaxonomy?.skills
    if (targetTrade && Array.isArray(targetSkills) && targetSkills.length > 0) {
      const validated = await validateWorkerTradeAndSkills({
        primaryTrade: targetTrade,
        skills: targetSkills,
      })
      updateData.primaryTrade = validated.primaryTrade
      updateData.skills = validated.skills
      updateData.skillIds = validated.skillIds
    }
  }

  const worker = await Worker.findOneAndUpdate(
    {
      _id: workerId,
      mobileNumber,
      applicationStatus: 'ACTION_NEEDED',
    },
    { $set: updateData },
    { new: true, runValidators: true }
  ).select(
    [
      'applicationId',
      'fullName',
      'yearOfBirth',
      'email',
      'preferredLanguage',
      'workAffiliation',
      'primaryTrade',
      'skills',
      'yearsOfExperience',
      'workSummary',
      'workingLocality',
      'applicationStatus',
      'verificationTier',
      'passStatus',
    ].join(' ')
  )

  if (!worker) {
    const existing = await Worker.findById(workerId)
      .select('mobileNumber applicationStatus')
      .lean()

    if (!existing) {
      throw createHttpError('Worker account was not found', 404)
    }

    if (existing.mobileNumber !== mobileNumber) {
      throw createHttpError('Worker identity verification failed', 403)
    }

    throw createHttpError(
      `Corrections can only be saved when application status is ACTION_NEEDED (current: ${existing.applicationStatus})`,
      409
    )
  }

  // Mark open profile/general correction requests as addressed.
  await CorrectionRequest.updateMany(
    {
      workerId,
      category: { $in: ['PROFILE_CORRECTION', 'GENERAL_CORRECTION'] },
      status: 'OPEN',
    },
    {
      $set: {
        status: 'ADDRESSED',
        addressedAt: new Date(),
      },
    }
  )

  return worker
}

const resubmitWorkerApplication = async (
  workerId,
  mobileNumber,
  { workerResponseNote = '' } = {}
) => {
  const trimmedNote = typeof workerResponseNote === 'string'
    ? workerResponseNote.trim()
    : ''

  const session = await mongoose.startSession()
  let result = null

  try {
    await session.withTransaction(async () => {
      const worker = await Worker.findOne({
        _id: workerId,
        mobileNumber,
        applicationStatus: 'ACTION_NEEDED',
      })
        .select(
          [
            'applicationId',
            'fullName',
            'yearOfBirth',
            'workAffiliation',
            'primaryTrade',
            'skills',
            'yearsOfExperience',
            'workingLocality',
            'applicationStatus',
            'consent',
            'verificationTier',
            'passStatus',
          ].join(' ')
        )
        .session(session)

      if (!worker) {
        const existing = await Worker.findById(workerId)
          .select('mobileNumber applicationStatus')
          .session(session)
          .lean()

        if (!existing) {
          throw createHttpError('Worker account was not found', 404)
        }

        if (existing.mobileNumber !== mobileNumber) {
          throw createHttpError('Worker identity verification failed', 403)
        }

        throw createHttpError(
          `Application cannot be resubmitted while its status is ${existing.applicationStatus}`,
          409
        )
      }

      validateApplicationReadiness(worker)

      const hasIdentityDocument = await WorkerDocument.exists({
        workerId,
        documentType: 'IDENTITY_PROOF',
        reviewStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
      }).session(session)

      if (!hasIdentityDocument) {
        throw createHttpError(
          'An active identity document is required before resubmitting your application',
          400
        )
      }

      const openCorrections = await CorrectionRequest.find({
        workerId,
        status: 'OPEN',
      }).session(session)

      for (const reqItem of openCorrections) {
        if (reqItem.category === 'DOCUMENT_REUPLOAD') {
          const replacement = await WorkerDocument.exists({
            workerId,
            documentType: reqItem.affectedDocumentType || 'IDENTITY_PROOF',
            reviewStatus: { $in: ['PENDING', 'UNDER_REVIEW', 'APPROVED'] },
            uploadedAt: { $gte: reqItem.createdAt },
          }).session(session)

          if (!replacement) {
            throw createHttpError(
              `Please upload a replacement ${reqItem.affectedDocumentType || 'document'} before resubmitting`,
              400
            )
          }
        } else if (reqItem.category === 'PROFILE_CORRECTION') {
          throw createHttpError(
            'Please save the requested profile correction before resubmitting',
            400
          )
        } else if (reqItem.category === 'GENERAL_CORRECTION' && trimmedNote.length < 5) {
          throw createHttpError(
            'Please save a correction update or provide a brief explanation (at least 5 characters) before resubmitting',
            400
          )
        }
      }

      const resubmittedAt = new Date()
      const historyReason =
        trimmedNote || 'Worker completed requested corrections and resubmitted application'

      const updatedWorker = await Worker.findOneAndUpdate(
        {
          _id: workerId,
          mobileNumber,
          applicationStatus: 'ACTION_NEEDED',
        },
        {
          $set: {
            applicationStatus: 'SUBMITTED',
          },
          $push: {
            applicationStatusHistory: {
              previousStatus: 'ACTION_NEEDED',
              newStatus: 'SUBMITTED',
              changedByType: 'WORKER',
              reason: historyReason,
              changedAt: resubmittedAt,
            },
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      ).select(
        'applicationId fullName applicationStatus verificationTier passStatus applicationSubmittedAt updatedAt'
      )

      if (!updatedWorker) {
        throw createHttpError(
          'Application status changed during resubmission. Please refresh and try again.',
          409
        )
      }

      await CorrectionRequest.updateMany(
        {
          workerId,
          status: { $in: ['OPEN', 'ADDRESSED'] },
        },
        {
          $set: {
            status: 'RESUBMITTED',
            workerResponseNote: trimmedNote || null,
            resolvedAt: resubmittedAt,
          },
        },
        { session }
      )

      await createWorkerNotification({
        workerId,
        applicationId: updatedWorker.applicationId,
        eventKey: `RESUBMITTED:${resubmittedAt.toISOString()}`,
        category: 'APPLICATION_STATUS',
        title: 'Corrections Resubmitted',
        message: `Your updated application (${updatedWorker.applicationId}) has been resubmitted for review.`,
        session,
      })

      result = {
        applicationId: updatedWorker.applicationId,
        fullName: updatedWorker.fullName,
        applicationStatus: updatedWorker.applicationStatus,
        verificationTier: updatedWorker.verificationTier,
        passStatus: updatedWorker.passStatus,
        resubmittedAt,
      }
    })

    return result
  } finally {
    await session.endSession()
  }
}

export {
  getWorkerCorrections,
  updateWorkerCorrectionProfile,
  resubmitWorkerApplication,
}
