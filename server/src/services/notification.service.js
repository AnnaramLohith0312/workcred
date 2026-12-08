import mongoose from 'mongoose'
import Notification from '../models/Notification.js'
import Worker from '../models/Worker.js'

const createHttpError = (message, statusCode) => {
  const error = new Error(message)
  error.statusCode = statusCode
  return error
}

const toSafeNotification = (item) => ({
  id: item._id?.toString?.() || item.id,
  applicationId: item.applicationId,
  category: item.category,
  title: item.title,
  message: item.message,
  channel: item.channel || 'IN_APP',
  isRead: Boolean(item.isRead),
  readAt: item.readAt || null,
  createdAt: item.createdAt,
})

const createWorkerNotification = async ({
  workerId,
  applicationId,
  eventKey,
  category,
  title,
  message,
  session = null,
}) => {
  if (!workerId || !eventKey || !title || !message) {
    return null
  }

  // Respect the worker's statusAlerts consent preference.
  const workerQuery = Worker.findById(workerId).select('consent.statusAlerts applicationId')
  if (session) workerQuery.session(session)
  const worker = await workerQuery.lean()

  if (!worker || worker.consent?.statusAlerts !== true) {
    return null
  }

  try {
    const doc = await Notification.findOneAndUpdate(
      { workerId, eventKey },
      {
        $setOnInsert: {
          workerId,
          applicationId: applicationId || worker.applicationId || 'WORKCRED',
          eventKey,
          category,
          title: String(title).slice(0, 120),
          message: String(message).slice(0, 500),
          channel: 'IN_APP',
          isRead: false,
          readAt: null,
        },
      },
      {
        upsert: true,
        new: true,
        setDefaultsOnInsert: true,
        ...(session ? { session } : {}),
      }
    )

    return doc ? toSafeNotification(doc) : null
  } catch (error) {
    if (error.code === 11000) {
      return null
    }
    throw error
  }
}

const getWorkerNotifications = async (
  workerId,
  mobileNumber,
  { page = 1, limit = 10, unreadOnly = false } = {}
) => {
  const worker = await Worker.findById(workerId)
    .select('mobileNumber consent.statusAlerts')
    .lean()

  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }

  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const safePage = Math.max(1, Number.parseInt(page, 10) || 1)
  const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 10))
  const skip = (safePage - 1) * safeLimit

  const filter = { workerId }
  if (unreadOnly === true || unreadOnly === 'true') {
    filter.isRead = false
  }

  const [items, totalRecords, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ workerId, isRead: false }),
  ])

  const totalPages = Math.max(1, Math.ceil(totalRecords / safeLimit))

  return {
    notifications: items.map(toSafeNotification),
    unreadCount,
    statusAlertsEnabled: worker.consent?.statusAlerts === true,
    pagination: {
      currentPage: safePage,
      pageSize: safeLimit,
      totalRecords,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPreviousPage: safePage > 1 && totalRecords > 0,
    },
  }
}

const markNotificationAsRead = async (workerId, mobileNumber, notificationId) => {
  if (!mongoose.isValidObjectId(notificationId)) {
    throw createHttpError('Invalid notification ID', 400)
  }

  const worker = await Worker.findById(workerId).select('mobileNumber').lean()
  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  const updated = await Notification.findOneAndUpdate(
    { _id: notificationId, workerId },
    { $set: { isRead: true, readAt: new Date() } },
    { new: true }
  ).lean()

  if (!updated) {
    throw createHttpError('Notification was not found', 404)
  }

  return toSafeNotification(updated)
}

const markAllNotificationsAsRead = async (workerId, mobileNumber) => {
  const worker = await Worker.findById(workerId).select('mobileNumber').lean()
  if (!worker) {
    throw createHttpError('Worker account was not found', 404)
  }
  if (worker.mobileNumber !== mobileNumber) {
    throw createHttpError('Worker identity verification failed', 403)
  }

  await Notification.updateMany(
    { workerId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  )

  return { markedAllRead: true }
}

export {
  createWorkerNotification,
  getWorkerNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
}
