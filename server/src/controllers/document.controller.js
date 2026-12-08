
import { uploadWorkerDocument } from '../services/document.service.js'

const uploadMyDocument = async (req, res, next) => {
  try {
    const document = await uploadWorkerDocument({
      workerId: req.auth.workerId,
      mobileNumber: req.auth.mobileNumber,
      documentType: req.validatedBody.documentType,
      file: req.file,
    })

    return res.status(201).json({
      success: true,
      message: 'Document uploaded successfully',
      data: {
        document,
      },
    })
  } catch (error) {
    next(error)
  }
}

export {
  uploadMyDocument,
}
