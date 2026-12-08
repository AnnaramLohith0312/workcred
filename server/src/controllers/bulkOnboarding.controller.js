import {
  getBulkOnboardingCsvTemplate,
  previewBulkOnboardingBatch,
  confirmBulkOnboardingBatch,
  listBulkOnboardingBatches,
} from '../services/bulkOnboarding.service.js'

const downloadCsvTemplateHandler = (req, res) => {
  const csv = getBulkOnboardingCsvTemplate()
  res.setHeader('Content-Type', 'text/csv; charset=utf-8')
  res.setHeader(
    'Content-Disposition',
    'attachment; filename="workcred-bulk-onboarding-template.csv"'
  )
  return res.status(200).send(csv)
}

const previewAgencyBulkOnboardingHandler = async (req, res, next) => {
  try {
    const batch = await previewBulkOnboardingBatch({
      csvContent: req.validatedBody.csvContent,
      fileName: req.validatedBody.fileName,
      sourceType: 'AGENCY',
      agency: req.agency,
      actor: req.agencyUser,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Bulk onboarding CSV preview generated',
      data: { batch },
    })
  } catch (error) {
    next(error)
  }
}

const confirmAgencyBulkOnboardingHandler = async (req, res, next) => {
  try {
    const batch = await confirmBulkOnboardingBatch({
      batchId: req.params.batchId,
      confirm: req.validatedBody.confirm,
      sourceType: 'AGENCY',
      agency: req.agency,
      actor: req.agencyUser,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Bulk onboarding batch confirmed (OTP and consent still required per worker)',
      data: { batch },
    })
  } catch (error) {
    next(error)
  }
}

const listAgencyBulkBatchesHandler = async (req, res, next) => {
  try {
    const batches = await listBulkOnboardingBatches({
      sourceType: 'AGENCY',
      agencyId: req.agency.id,
    })
    return res.status(200).json({
      success: true,
      message: 'Agency bulk onboarding batches retrieved',
      data: { batches },
    })
  } catch (error) {
    next(error)
  }
}

const previewAdminBulkOnboardingHandler = async (req, res, next) => {
  try {
    const batch = await previewBulkOnboardingBatch({
      csvContent: req.validatedBody.csvContent,
      fileName: req.validatedBody.fileName,
      sourceType: 'ADMIN',
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Admin bulk onboarding CSV preview generated',
      data: { batch },
    })
  } catch (error) {
    next(error)
  }
}

const confirmAdminBulkOnboardingHandler = async (req, res, next) => {
  try {
    const batch = await confirmBulkOnboardingBatch({
      batchId: req.params.batchId,
      confirm: req.validatedBody.confirm,
      sourceType: 'ADMIN',
      actor: req.admin,
      req,
    })
    return res.status(200).json({
      success: true,
      message: 'Bulk onboarding batch confirmed (OTP and consent still required per worker)',
      data: { batch },
    })
  } catch (error) {
    next(error)
  }
}

const listAdminBulkBatchesHandler = async (req, res, next) => {
  try {
    const batches = await listBulkOnboardingBatches({
      sourceType: 'ADMIN',
    })
    return res.status(200).json({
      success: true,
      message: 'Admin bulk onboarding batches retrieved',
      data: { batches },
    })
  } catch (error) {
    next(error)
  }
}

export {
  downloadCsvTemplateHandler,
  previewAgencyBulkOnboardingHandler,
  confirmAgencyBulkOnboardingHandler,
  listAgencyBulkBatchesHandler,
  previewAdminBulkOnboardingHandler,
  confirmAdminBulkOnboardingHandler,
  listAdminBulkBatchesHandler,
}
