import mongoose from 'mongoose'

const subSkillSchema = new mongoose.Schema(
  {
    skillId: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      maxlength: 64,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
  },
  { _id: false }
)

const tradeTaxonomySchema = new mongoose.Schema(
  {
    tradeId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 64,
    },
    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    summary: {
      type: String,
      default: '',
      trim: true,
      maxlength: 250,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
      index: true,
    },
    skills: {
      type: [subSkillSchema],
      default: [],
    },
  },
  {
    timestamps: true,
    strict: true,
  }
)

const TradeTaxonomy = mongoose.model('TradeTaxonomy', tradeTaxonomySchema)

export default TradeTaxonomy
