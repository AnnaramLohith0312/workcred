
import {
  getPublicPassById,
} from '../services/publicPass.service.js'

// Public WORKCRED Pass verification.
const verifyPublicPass = async (req, res, next) => {
  try {
    const passId = req.params.passId?.trim()

    // Basic Pass ID validation.
    if (
      !passId ||
      passId.length < 5 ||
      passId.length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: 'A valid Pass ID is required',
      })
    }

    const verification = await getPublicPassById(passId)

    return res.status(200).json({
      success: true,
      message: 'WORKCRED Pass verification completed',
      data: verification,
    })
  } catch (error) {
    next(error)
  }
}

export {
  verifyPublicPass,
}
