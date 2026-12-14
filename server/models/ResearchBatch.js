import mongoose from 'mongoose';

const batchCompanySchema = new mongoose.Schema(
  {
    companyName: { type: String, required: true, trim: true },
    websiteUrl: { type: String, trim: true, default: '' },
    industry: { type: String, trim: true, default: '' },
    status: {
      type: String,
      enum: ['Pending', 'Searching', 'Extracting', 'Analyzing', 'Validating', 'Completed', 'Failed'],
      default: 'Pending',
    },
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ResearchReport',
      default: null,
    },
    error: { type: String, default: '' },
  },
  { _id: true }
);

const researchBatchSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    batchName: {
      type: String,
      required: true,
      trim: true,
      default: 'CSV Batch Research',
    },
    companies: {
      type: [batchCompanySchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0 && arr.length <= 5,
        message: 'A batch must contain between 1 and 5 companies.',
      },
    },
    status: {
      type: String,
      enum: ['Pending', 'Processing', 'Completed', 'Partial', 'Failed'],
      default: 'Pending',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

researchBatchSchema.index({ userId: 1, createdAt: -1 });

const ResearchBatch = mongoose.model('ResearchBatch', researchBatchSchema);
export default ResearchBatch;
