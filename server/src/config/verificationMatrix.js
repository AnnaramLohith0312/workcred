const VERIFICATION_MATRIX = {
  TIER_0: {
    tier: 'TIER_0',
    label: 'Registered Profile',
    requiredPreviousTier: null,
    requiredApplicationStatus: null,
    requiredApprovedDocuments: [],
    requiredVerificationTypes: [],
    authorisedRoles: ['SYSTEM'],
    validityDays: null,
    revalidationConditions: ['Initial OTP-verified mobile registration and consent.'],
  },

  TIER_1: {
    tier: 'TIER_1',
    label: 'ID & Document Verified',
    requiredPreviousTier: 'TIER_0',
    requiredApplicationStatus: 'APPROVED',
    requiredApprovedDocuments: ['IDENTITY_PROOF'],
    requiredVerificationTypes: ['IDENTITY_DOCUMENT_CHECK'],
    authorisedRoles: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'],
    validityDays: 365,
    revalidationConditions: [
      'Annual revalidation (365 days).',
      'Revalidation required if identity document is revoked or superseded.',
    ],
  },

  TIER_2: {
    tier: 'TIER_2',
    label: 'Verified Pro',
    requiredPreviousTier: 'TIER_1',
    requiredApplicationStatus: 'APPROVED',
    requiredApprovedDocuments: ['IDENTITY_PROOF'],
    requiredVerificationTypes: [
      'IDENTITY_DOCUMENT_CHECK',
      'SKILL_EXPERIENCE_REVIEW',
    ],
    authorisedRoles: ['SENIOR_REVIEWER', 'COMPLIANCE_LEAD'],
    validityDays: 365,
    revalidationConditions: [
      'Annual revalidation (365 days).',
      'Revalidation required if skill/experience evidence is disputed or revoked.',
    ],
  },

  TIER_3: {
    tier: 'TIER_3',
    label: 'High-Trust',
    requiredPreviousTier: 'TIER_2',
    requiredApplicationStatus: 'APPROVED',
    requiredApprovedDocuments: ['IDENTITY_PROOF'],
    requiredVerificationTypes: [
      'IDENTITY_DOCUMENT_CHECK',
      'SKILL_EXPERIENCE_REVIEW',
      'POLICE_BACKGROUND_CHECK',
    ],
    authorisedRoles: ['COMPLIANCE_LEAD'],
    validityDays: 365,
    revalidationConditions: [
      'Annual revalidation (365 days).',
      'Immediate revalidation required upon compliance escalation or adverse finding.',
    ],
  },
}

const TIER_ORDER = ['TIER_0', 'TIER_1', 'TIER_2', 'TIER_3']

const EVIDENCE_CLASSIFICATIONS = {
  SELF_DECLARED: {
    code: 'SELF_DECLARED',
    label: 'Self-Declared Information',
    description: 'Information entered by the worker (profile, skills, summary). Not independently verified.',
  },
  UPLOADED_EVIDENCE: {
    code: 'UPLOADED_EVIDENCE',
    label: 'Uploaded Evidence',
    description: 'Document uploaded by the worker awaiting administrator review.',
  },
  REVIEWED_EVIDENCE: {
    code: 'REVIEWED_EVIDENCE',
    label: 'Reviewed Evidence',
    description: 'Evidence evaluated by an authorised WORKCRED human reviewer.',
  },
  INDEPENDENTLY_VERIFIED: {
    code: 'INDEPENDENTLY_VERIFIED',
    label: 'Independently Verified Information',
    description: 'Evidence backed by an authorised external check or independent attestation.',
  },
}

const SOURCE_TO_CLASSIFICATION = {
  DOCUMENT_REVIEW: 'REVIEWED_EVIDENCE',
  HUMAN_REVIEW: 'REVIEWED_EVIDENCE',
  ATTESTATION: 'INDEPENDENTLY_VERIFIED',
  AUTHORISED_EXTERNAL_CHECK: 'INDEPENDENTLY_VERIFIED',
}

export {
  VERIFICATION_MATRIX,
  TIER_ORDER,
  EVIDENCE_CLASSIFICATIONS,
  SOURCE_TO_CLASSIFICATION,
}
