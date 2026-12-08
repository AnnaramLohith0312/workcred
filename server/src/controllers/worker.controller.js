
import {
  createWorker,
  getWorkerById,
  updateWorkerDraftProfile,
  submitWorkerApplication,
} from '../services/worker.service.js'

import {
  generateWorkerAccessToken,
} from '../services/token.service.js'

import {
  getWorkerCorrections,
  updateWorkerCorrectionProfile,
  resubmitWorkerApplication,
} from '../services/correction.service.js'

import {
  getWorkerNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
} from '../services/notification.service.js'

import {
  getWorkerVerificationProgress,
} from '../services/verification.service.js'

import {
  getWorkerPassWallet,
} from '../services/pass.service.js'

import {
  createWorkerWorkLog,
  updateWorkerWorkLog,
  getWorkerWorkLogs,
} from '../services/workLog.service.js'
import {
  requestWorkLogAttestation,
} from '../services/workLogAttestation.service.js'
import {
  getWorkerAgencyLinks,
  respondToAgencyLink,
} from '../services/agency.service.js'

// Register a worker using the verified mobile identity.
const registerWorker = async (req, res, next) => {
  try {
    const workerData = {
      ...req.validatedBody,
      mobileNumber: req.auth.mobileNumber,
    }

    const worker = await createWorker(workerData)

    // Issue account access only after successful worker creation.
    const accessToken = generateWorkerAccessToken({
      _id: worker.id,
      mobileNumber: worker.mobileNumber,
    })

    return res.status(201).json({
      success: true,
      message: 'Worker application created successfully',
      data: {
        ...worker,
        accessToken,
        tokenType: 'Bearer',
        tokenExpiresIn: '1 hour',
      },
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's own profile.
const getMyWorkerProfile = async (req, res, next) => {
  try {
    const worker = await getWorkerById(req.auth.workerId, {
      historyPage: req.query?.historyPage,
      historyLimit: req.query?.historyLimit,
    })

    // Additional identity binding check.
    if (worker.mobileNumber !== req.auth.mobileNumber) {
      return res.status(403).json({
        success: false,
        message: 'Worker identity verification failed',
      })
    }

    return res.status(200).json({
      success: true,
      message: 'Worker profile retrieved successfully',
      data: worker,
    })
  } catch (error) {
    next(error)
  }
}
// Update the authenticated worker's DRAFT profile.
const updateMyWorkerProfile = async (req, res, next) => {
  try {
    const worker = await updateWorkerDraftProfile(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.validatedBody
    )

    return res.status(200).json({
      success: true,
      message: 'Worker profile updated successfully',
      data: worker,
    })
  } catch (error) {
    next(error)
  }
}

// Submit the authenticated worker's application for review.
const submitMyWorkerApplication = async (req, res, next) => {
  try {
    const worker = await submitWorkerApplication(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Your application has been submitted successfully',
      data: {
        applicationId: worker.applicationId,
        fullName: worker.fullName,
        applicationStatus: worker.applicationStatus,
        applicationSubmittedAt: worker.applicationSubmittedAt,
        verificationTier: worker.verificationTier,
        passStatus: worker.passStatus,
      },
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's correction requests.
const getMyCorrections = async (req, res, next) => {
  try {
    const data = await getWorkerCorrections(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Correction requests retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

// Update permitted profile fields during ACTION_NEEDED.
const updateMyCorrectionProfile = async (req, res, next) => {
  try {
    const worker = await updateWorkerCorrectionProfile(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.validatedBody
    )

    return res.status(200).json({
      success: true,
      message: 'Correction details saved successfully',
      data: worker,
    })
  } catch (error) {
    next(error)
  }
}

// Resubmit an ACTION_NEEDED application after completing corrections.
const resubmitMyApplication = async (req, res, next) => {
  try {
    const result = await resubmitWorkerApplication(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.validatedBody
    )

    return res.status(200).json({
      success: true,
      message: 'Your application has been resubmitted for review',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's in-app notifications.
const getMyNotifications = async (req, res, next) => {
  try {
    const data = await getWorkerNotifications(
      req.auth.workerId,
      req.auth.mobileNumber,
      {
        page: req.query?.page,
        limit: req.query?.limit,
        unreadOnly: req.query?.unreadOnly,
      }
    )

    return res.status(200).json({
      success: true,
      message: 'Notifications retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

// Mark a single notification as read.
const readMyNotification = async (req, res, next) => {
  try {
    const notification = await markNotificationAsRead(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.params.notificationId
    )

    return res.status(200).json({
      success: true,
      message: 'Notification marked as read',
      data: { notification },
    })
  } catch (error) {
    next(error)
  }
}

// Mark all notifications as read.
const readAllMyNotifications = async (req, res, next) => {
  try {
    const result = await markAllNotificationsAsRead(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'All notifications marked as read',
      data: result,
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's verification progress.
const getMyVerificationProgress = async (req, res, next) => {
  try {
    const data = await getWorkerVerificationProgress(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'Verification progress retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's Pass wallet.
const getMyPassWallet = async (req, res, next) => {
  try {
    const data = await getWorkerPassWallet(
      req.auth.workerId,
      req.auth.mobileNumber
    )

    return res.status(200).json({
      success: true,
      message: 'WORKCRED Pass wallet retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's work logs.
const getMyWorkLogs = async (req, res, next) => {
  try {
    const data = await getWorkerWorkLogs(
      req.auth.workerId,
      req.auth.mobileNumber,
      { page: req.query?.page, limit: req.query?.limit }
    )
    return res.status(200).json({
      success: true,
      message: 'Work logs retrieved successfully',
      data,
    })
  } catch (error) {
    next(error)
  }
}

// Create a self-recorded L1 work log.
const createMyWorkLog = async (req, res, next) => {
  try {
    const workLog = await createWorkerWorkLog(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.validatedBody
    )
    return res.status(201).json({
      success: true,
      message: 'Work log created successfully',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

// Update permitted fields of an L1 work log.
const updateMyWorkLog = async (req, res, next) => {
  try {
    const workLog = await updateWorkerWorkLog(
      req.auth.workerId,
      req.auth.mobileNumber,
      req.params.workLogId,
      req.validatedBody
    )
    return res.status(200).json({
      success: true,
      message: 'Work log updated successfully',
      data: { workLog },
    })
  } catch (error) {
    next(error)
  }
}

// Request L2 Client/RWA OTP attestation for an L1 work log.
const requestMyWorkLogAttestation = async (req, res, next) => {
  try {
    const attestationRequest = await requestWorkLogAttestation({
      workerId: req.auth.workerId,
      mobileNumber: req.auth.mobileNumber,
      workLogId: req.params.workLogId,
      attestorType: req.validatedBody.attestorType,
      attestorName: req.validatedBody.attestorName,
      attestorOrg: req.validatedBody.attestorOrg,
      attestorMobile: req.validatedBody.attestorMobile,
      req,
    })

    return res.status(201).json({
      success: true,
      message: 'Attestation OTP challenge created and dispatched',
      data: { attestationRequest },
    })
  } catch (error) {
    next(error)
  }
}

// Retrieve the authenticated worker's agency links.
const getMyAgencyLinks = async (req, res, next) => {
  try {
    const links = await getWorkerAgencyLinks(req.auth.workerId)
    return res.status(200).json({
      success: true,
      message: 'Agency links retrieved successfully',
      data: { links },
    })
  } catch (error) {
    next(error)
  }
}

// Worker confirms or declines a pending agency link request.
const respondMyAgencyLink = async (req, res, next) => {
  try {
    const link = await respondToAgencyLink({
      workerId: req.auth.workerId,
      linkId: req.params.linkId,
      decision: req.validatedBody.decision,
    })
    return res.status(200).json({
      success: true,
      message:
        link.status === 'ACTIVE'
          ? 'Agency relationship confirmed'
          : 'Agency link request declined',
      data: { link },
    })
  } catch (error) {
    next(error)
  }
}

export {
  registerWorker,
  getMyWorkerProfile,
  updateMyWorkerProfile,
  submitMyWorkerApplication,
  getMyCorrections,
  updateMyCorrectionProfile,
  resubmitMyApplication,
  getMyNotifications,
  readMyNotification,
  readAllMyNotifications,
  getMyVerificationProgress,
  getMyPassWallet,
  getMyWorkLogs,
  createMyWorkLog,
  updateMyWorkLog,
  requestMyWorkLogAttestation,
  getMyAgencyLinks,
  respondMyAgencyLink,
}
