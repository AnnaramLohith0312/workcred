
import mongoose from 'mongoose'
import Worker from '../models/Worker.js'
import CorrectionRequest from '../models/CorrectionRequest.js'
import { recordAuditEvent } from './auditLog.service.js'
import { createWorkerNotification } from './notification.service.js'

// ============================================
// APPLICATION DECISION CONFIGURATION
// ============================================

const DECISION_STATUS_MAP = {
  APPROVE: 'APPROVED',
  REJECT: 'REJECTED',
  REQUEST_CORRECTION: 'ACTION_NEEDED',
  ESCALATE: 'ESCALATED',
}

const BASE_REVIEW_STATUSES = [
  'SUBMITTED',
  'AUTO_CHECKED',
  'IN_REVIEW',
]

const VALID_ADMIN_ROLES = [
  'SENIOR_REVIEWER',
  'COMPLIANCE_LEAD',
]

// ============================================
// ERROR HELPER
// ============================================

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

// ============================================
// APPLICATION DECISION SERVICE
// ============================================

const decideApplication = async ({
  workerId,
  decision,
  reason,
  correctionCategory = null,
  affectedField = null,
  affectedDocumentType = null,
  internalNote = null,
  actor,
  req = null,
}) => {
  // Validate worker ID.
  if (!mongoose.isValidObjectId(workerId)) {
    throw createHttpError('Invalid worker ID', 400)
  }

  // Validate administrator identity and role.
  if (
    !actor ||
    !mongoose.isValidObjectId(actor.id) ||
    !actor.name ||
    !actor.email ||
    !VALID_ADMIN_ROLES.includes(actor.role)
  ) {
    throw createHttpError(
      'Unauthorized administrator identity',
      403
    )
  }

  // Validate decision.
  if (!Object.prototype.hasOwnProperty.call(
    DECISION_STATUS_MAP,
    decision
  )) {
    throw createHttpError(
      'Invalid application decision',
      400
    )
  }

  // Validate reason independently of request validation.
  if (
    typeof reason !== 'string' ||
    reason.trim().length < 10 ||
    reason.trim().length > 1000
  ) {
    throw createHttpError(
      'Decision reason must contain between 10 and 1000 characters',
      400
    )
  }

  const normalizedReason = reason.trim()
  const newStatus = DECISION_STATUS_MAP[decision]

  const session = await mongoose.startSession()

  let decisionResult = null

  try {
    await session.withTransaction(async () => {
      // Retrieve the current application state inside the transaction.
      const worker = await Worker.findById(workerId)
        .select('_id applicationId applicationStatus')
        .session(session)
        .lean()

      if (!worker) {
        throw createHttpError(
          'Worker application not found',
          404
        )
      }

      const previousStatus = worker.applicationStatus

      // Applications already escalated can only be resolved
      // by a Compliance Lead.
      if (previousStatus === 'ESCALATED') {
        if (actor.role !== 'COMPLIANCE_LEAD') {
          throw createHttpError(
            'Only a Compliance Lead can resolve an escalated application',
            403
          )
        }

        if (decision === 'ESCALATE') {
          throw createHttpError(
            'An already escalated application cannot be escalated again',
            409
          )
        }
      } else if (!BASE_REVIEW_STATUSES.includes(previousStatus)) {
        throw createHttpError(
          `Application cannot be reviewed while its status is ${previousStatus}`,
          409
        )
      }

      const changedAt = new Date()

      // Update the application only if its status has not changed
      // since it was read. This prevents competing decisions.
      const updatedWorker = await Worker.findOneAndUpdate(
        {
          _id: workerId,
          applicationStatus: previousStatus,
        },
        {
          $set: {
            applicationStatus: newStatus,
          },

          $push: {
            applicationStatusHistory: {
              previousStatus,
              newStatus,
              changedByType: 'ADMIN',
              adminId: new mongoose.Types.ObjectId(actor.id),
              adminName: actor.name,
              adminRole: actor.role,
              reason: normalizedReason,
              changedAt,
            },
          },
        },
        {
          new: true,
          runValidators: true,
          session,
        }
      )

      if (!updatedWorker) {
        throw createHttpError(
          'Application status changed during review. Refresh and try again.',
          409
        )
      }

      // Select the appropriate audit action.
      let auditAction = 'APPLICATION_STATUS_CHANGED'

      if (decision === 'REQUEST_CORRECTION') {
        auditAction = 'CORRECTION_REQUESTED'

        await CorrectionRequest.create(
          [
            {
              workerId: updatedWorker._id,
              applicationId: updatedWorker.applicationId,
              category:
                correctionCategory ||
                (affectedDocumentType
                  ? 'DOCUMENT_REUPLOAD'
                  : affectedField
                    ? 'PROFILE_CORRECTION'
                    : 'GENERAL_CORRECTION'),
              affectedField: affectedField || null,
              affectedDocumentType: affectedDocumentType || null,
              instructions: normalizedReason,
              internalReviewerNote: internalNote || null,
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
      } else if (decision === 'ESCALATE') {
        auditAction = 'APPLICATION_ESCALATED'
      }

      // Record the audit event inside the same transaction.
      await recordAuditEvent({
        actor,
        action: auditAction,
        targetType: 'WORKER',
        targetId: updatedWorker._id.toString(),
        targetReference: updatedWorker.applicationId,
        summary: `Application ${decision.toLowerCase().replaceAll('_', ' ')} by administrator`,
        outcome: 'SUCCESS',

        metadata: {
          decision,
          previousStatus,
          newStatus,
          adminRole: actor.role,
        },

        req,
        session,
      })

      // Notify worker inside the same transaction (respects statusAlerts consent).
      const notificationMap = {
        APPROVE: {
          category: 'APPLICATION_STATUS',
          title: 'Application Approved',
          message: `Your application (${updatedWorker.applicationId}) has been approved.`,
        },
        REJECT: {
          category: 'APPLICATION_STATUS',
          title: 'Application Decision Recorded',
          message: `Your application (${updatedWorker.applicationId}) was not approved.`,
        },
        REQUEST_CORRECTION: {
          category: 'CORRECTION_REQUEST',
          title: 'Action Required on Your Application',
          message: normalizedReason,
        },
        ESCALATE: {
          category: 'APPLICATION_STATUS',
          title: 'Application Under Additional Review',
          message: `Your application (${updatedWorker.applicationId}) has been routed for additional review.`,
        },
      }

      const notif = notificationMap[decision]
      if (notif) {
        await createWorkerNotification({
          workerId: updatedWorker._id,
          applicationId: updatedWorker.applicationId,
          eventKey: `DECISION:${decision}:${changedAt.toISOString()}`,
          category: notif.category,
          title: notif.title,
          message: notif.message,
          session,
        })
      }

      decisionResult = {
        workerId: updatedWorker._id.toString(),
        applicationId: updatedWorker.applicationId,
        decision,
        previousStatus,
        newStatus,
        changedAt,
      }
    })

    return decisionResult
  } finally {
    await session.endSession()
  }
}

// ============================================
// EXPORT
// ============================================

export {
  decideApplication,
}
