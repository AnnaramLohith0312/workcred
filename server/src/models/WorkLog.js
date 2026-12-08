import mongoose from 'mongoose'

const EVIDENCE_LEVELS = ['L1', 'L2', 'L3']

const ATTESTATION_STATUSES = [
  'SELF_RECORDED',
  'PENDING_ATTESTATION',
  'ATTESTED',
  'DISPUTED',
  'REJECTED',
]

const workLogSchema = new mongoose.Schema(
  {
    workerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Worker',
      required: true,
      index: true,
    },

    applicationId: {
      type: String,
      required: true,
      trim: true,
    },

    workTitle: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 140,
    },

    workDescription: {
      type: String,
      required: true,
      trim: true,
      minlength: 10,
      maxlength: 1500,
    },

    trade: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },

    skills: {
      type: [String],
      required: true,
      default: [],
    },

    skillIds: {
      type: [String],
      default: [],
    },

    completionDate: {
      type: Date,
      required: true,
    },

    // Area/locality only (never precise private street addresses).
    locality: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    evidenceAttachments: {
      type: [
        {
          documentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'WorkerDocument',
            required: true,
          },
          label: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160,
          },
          attachedAt: {
            type: Date,
            default: Date.now,
            required: true,
          },
        },
      ],
      default: [],
    },

    evidenceLevel: {
      type: String,
      enum: EVIDENCE_LEVELS,
      default: 'L1',
      required: true,
      index: true,
    },

    attestationStatus: {
      type: String,
      enum: ATTESTATION_STATUSES,
      default: 'SELF_RECORDED',
      required: true,
    },

    provenance: {
      sourceType: {
        type: String,
        enum: ['WORKER_SELF_DECLARED', 'CLIENT_RWA_OTP', 'AGENCY_VERIFIED', 'ADMIN_REVIEWED'],
        default: 'WORKER_SELF_DECLARED',
        required: true,
      },
      attestedByLabel: {
        type: String,
        default: null,
        maxlength: 120,
      },
      recordedAt: {
        type: Date,
        default: Date.now,
        required: true,
      },
    },

    adminReviewStatus: {
      type: String,
      enum: ['NOT_REVIEWED', 'REVIEWED', 'FLAGGED'],
      default: 'NOT_REVIEWED',
      required: true,
    },

    attestation: {
      challengeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'OtpChallenge',
        default: null,
      },
      attestorType: {
        type: String,
        enum: ['CLIENT', 'RWA', null],
        default: null,
      },
      attestorName: {
        type: String,
        default: null,
        maxlength: 100,
      },
      attestorOrg: {
        type: String,
        default: null,
        maxlength: 120,
      },
      maskedAttestorMobile: {
        type: String,
        default: null,
        maxlength: 30,
      },
      attestorMobileHash: {
        type: String,
        default: null,
        select: false,
      },
      outcome: {
        type: String,
        enum: ['PENDING', 'ATTESTED', 'DISPUTED', null],
        default: null,
      },
      remarks: {
        type: String,
        default: null,
        maxlength: 400,
      },
      requestedAt: {
        type: Date,
        default: null,
      },
      attestedAt: {
        type: Date,
        default: null,
      },
      deliveryProvider: {
        type: String,
        default: null,
        maxlength: 40,
      },
    },

    agencyAttestation: {
      agencyId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Agency',
        default: null,
        index: true,
      },
      agencyCode: {
        type: String,
        default: null,
        maxlength: 40,
      },
      agencyName: {
        type: String,
        default: null,
        maxlength: 140,
      },
      signedByUserId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'AgencyUser',
        default: null,
      },
      signedByName: {
        type: String,
        default: null,
        maxlength: 100,
      },
      signedByRole: {
        type: String,
        default: null,
        maxlength: 40,
      },
      evidenceReference: {
        type: String,
        default: null,
        maxlength: 200,
      },
      outcome: {
        type: String,
        enum: ['ATTESTED', 'CORRECTED', 'REVOKED', null],
        default: null,
      },
      remarks: {
        type: String,
        default: null,
        maxlength: 500,
      },
      attestedAt: {
        type: Date,
        default: null,
      },
      revokedAt: {
        type: Date,
        default: null,
      },
      revocationReason: {
        type: String,
        default: null,
        maxlength: 500,
      },
      history: {
        type: [
          {
            action: {
              type: String,
              enum: ['ATTESTED_L3', 'CORRECTED_L3', 'REVOKED_L3'],
              required: true,
            },
            agencyId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: 'Agency',
              required: true,
            },
            agencyName: {
              type: String,
              required: true,
              maxlength: 140,
            },
            signedByUserId: {
              type: mongoose.Schema.Types.ObjectId,
              ref: 'AgencyUser',
              required: true,
            },
            signedByName: {
              type: String,
              required: true,
              maxlength: 100,
            },
            evidenceReference: {
              type: String,
              default: null,
              maxlength: 200,
            },
            reason: {
              type: String,
              required: true,
              maxlength: 500,
            },
            previousEvidenceLevel: {
              type: String,
              enum: EVIDENCE_LEVELS,
              required: true,
            },
            newEvidenceLevel: {
              type: String,
              enum: EVIDENCE_LEVELS,
              required: true,
            },
            recordedAt: {
              type: Date,
              default: Date.now,
              required: true,
            },
          },
        ],
        default: [],
      },
    },

    adminReviewNote: {
      type: String,
      default: null,
      maxlength: 1000,
      select: false,
    },

    reviewedBy: {
      adminId: { type: mongoose.Schema.Types.ObjectId, ref: 'Admin', default: null },
      name: { type: String, default: null, maxlength: 100 },
      role: { type: String, enum: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD', null], default: null },
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    updateHistory: {
      type: [
        {
          action: { type: String, required: true, maxlength: 60 },
          changedFields: { type: [String], default: [] },
          previousEvidenceLevel: { type: String, enum: [...EVIDENCE_LEVELS, null], default: null },
          newEvidenceLevel: { type: String, enum: EVIDENCE_LEVELS, required: true },
          note: { type: String, default: null, maxlength: 500 },
          changedByType: { type: String, enum: ['WORKER', 'ADMIN', 'ATTESTOR', 'AGENCY_USER'], required: true },
          changedAt: { type: Date, default: Date.now, required: true },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

workLogSchema.index({ workerId: 1, completionDate: -1 })
workLogSchema.index({ workerId: 1, evidenceLevel: 1, createdAt: -1 })

const WorkLog = mongoose.model('WorkLog', workLogSchema)

export { EVIDENCE_LEVELS, ATTESTATION_STATUSES }
export default WorkLog
