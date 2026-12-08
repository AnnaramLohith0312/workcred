
import Worker from '../models/Worker.js'

// ============================================
// ADMIN OVERVIEW STATISTICS
// ============================================

const getAdminOverview = async () => {
  // Count application records by their actual lifecycle status.
  const [
    totalProviders,
    awaitingReview,
    actionNeeded,
    activePasses,
    rejectedApplications,
    revokedPasses,
    applicationsByTrade,
  ] = await Promise.all([
    Worker.countDocuments(),

    Worker.countDocuments({
      applicationStatus: {
        $in: [
          'SUBMITTED',
          'AUTO_CHECKED',
          'IN_REVIEW',
          'ESCALATED',
        ],
      },
    }),

    Worker.countDocuments({
      applicationStatus: 'ACTION_NEEDED',
    }),

    Worker.countDocuments({
      passStatus: 'ACTIVE',
    }),

    Worker.countDocuments({
      applicationStatus: 'REJECTED',
    }),

    Worker.countDocuments({
      passStatus: 'REVOKED',
    }),

    Worker.aggregate([
      {
        $match: {
          primaryTrade: {
            $exists: true,
            $nin: [null, ''],
          },
        },
      },
      {
        $group: {
          _id: '$primaryTrade',
          count: { $sum: 1 },
        },
      },
      {
        $sort: {
          count: -1,
        },
      },
    ]),
  ])

  return {
    statistics: {
      totalProviders,
      awaitingReview,
      actionNeeded,
      activePasses,
      rejectedApplications,
      revokedPasses,
    },

    applicationsByTrade: applicationsByTrade.map((item) => ({
      trade: item._id,
      count: item.count,
    })),

    generatedAt: new Date().toISOString(),
  }
}

export {
  getAdminOverview,
}
