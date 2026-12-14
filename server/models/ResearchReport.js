import mongoose from 'mongoose';

const confidenceEnum = ['Verified', 'Inferred', 'Not Found'];

const citedFieldSchema = new mongoose.Schema(
  {
    value: { type: String, default: 'Not publicly found' },
    sourceId: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    confidence: { type: String, enum: confidenceEnum, default: 'Not Found' },
  },
  { _id: false }
);

const citedListFieldSchema = new mongoose.Schema(
  {
    items: { type: [String], default: [] },
    sourceId: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    confidence: { type: String, enum: confidenceEnum, default: 'Not Found' },
  },
  { _id: false }
);

const sourceSchema = new mongoose.Schema(
  {
    sourceId: { type: String, required: true },
    url: { type: String, required: true },
    title: { type: String, default: 'Untitled Source' },
    domain: { type: String, default: '' },
    snippet: { type: String, default: '' },
    extractedText: { type: String, default: '' },
    isOfficial: { type: Boolean, default: false },
    provider: { type: String, default: 'web' },
    fetchedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const evidenceItemSchema = new mongoose.Schema(
  {
    indicator: { type: String, required: true },
    type: { type: String, enum: ['B2B', 'B2C', 'Neutral'], default: 'Neutral' },
    sourceId: { type: String, default: null },
    sourceUrl: { type: String, default: null },
    confidence: { type: String, enum: confidenceEnum, default: 'Inferred' },
  },
  { _id: false }
);

const competitorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    website: { type: String, default: 'Not publicly found' },
    mainProductsServices: { type: String, default: 'Not publicly found' },
    similarities: { type: String, default: '' },
    differences: { type: String, default: '' },
    competitivePositioning: { type: String, default: '' },
    rationale: { type: String, default: '' },
    sourceUrls: { type: [String], default: [] },
    sourceIds: { type: [String], default: [] },
    confidence: { type: String, enum: confidenceEnum, default: 'Inferred' },
  },
  { _id: false }
);

const decisionMakerSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    designation: { type: String, default: 'Not publicly found' },
    company: { type: String, default: '' },
    profileUrl: { type: String, default: null },
    publicContact: { type: String, default: 'Not publicly found' },
    sourceUrl: { type: String, default: null },
    sourceId: { type: String, default: null },
    confidence: { type: String, enum: confidenceEnum, default: 'Not Found' },
  },
  { _id: false }
);

const newsItemSchema = new mongoose.Schema(
  {
    headline: { type: String, required: true },
    summary: { type: String, default: '' },
    publicationDate: { type: String, default: 'Not specified' },
    eventDate: { type: String, default: 'Not specified' },
    publisher: { type: String, default: 'Unknown Publisher' },
    articleUrl: { type: String, required: true },
    sourceId: { type: String, default: null },
    relevance: { type: String, default: '' },
  },
  { _id: false }
);

const discoveryQuestionSchema = new mongoose.Schema(
  {
    question: { type: String, required: true },
    focusArea: { type: String, default: '' },
    rationale: { type: String, default: '' },
  },
  { _id: false }
);

const objectionSchema = new mongoose.Schema(
  {
    objection: { type: String, required: true },
    whyRaised: { type: String, default: '' },
    suggestedResponse: { type: String, default: '' },
    supportingInsight: { type: String, default: '' },
  },
  { _id: false }
);

const researchReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ResearchBatch',
      default: null,
      index: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      index: true,
    },
    website: {
      type: String,
      trim: true,
      default: '',
    },
    industry: {
      type: String,
      trim: true,
      default: '',
    },
    additionalInstructions: {
      type: String,
      trim: true,
      default: '',
    },
    classification: {
      category: {
        type: String,
        enum: ['B2B', 'B2C', 'Both', 'Unknown'],
        default: 'Unknown',
        index: true,
      },
      confidence: {
        type: String,
        enum: ['High', 'Medium', 'Low', 'Insufficient Evidence'],
        default: 'Insufficient Evidence',
      },
      evidence: { type: [evidenceItemSchema], default: [] },
      explanation: { type: String, default: '' },
    },
    companyProfile: {
      overview: {
        companyName: { type: citedFieldSchema, default: () => ({}) },
        officialWebsite: { type: citedFieldSchema, default: () => ({}) },
        industry: { type: citedFieldSchema, default: () => ({}) },
        description: { type: citedFieldSchema, default: () => ({}) },
        foundedYear: { type: citedFieldSchema, default: () => ({}) },
        headquarters: { type: citedFieldSchema, default: () => ({}) },
        operatingLocations: { type: citedListFieldSchema, default: () => ({}) },
        employeeSize: { type: citedFieldSchema, default: () => ({}) },
        businessModel: { type: citedFieldSchema, default: () => ({}) },
        productsAndServices: { type: citedListFieldSchema, default: () => ({}) },
      },
      intelligence: {
        targetAudience: { type: citedFieldSchema, default: () => ({}) },
        primaryCustomerSegments: { type: citedListFieldSchema, default: () => ({}) },
        revenueModel: { type: citedFieldSchema, default: () => ({}) },
        pricingModel: { type: citedFieldSchema, default: () => ({}) },
        keyStrengths: { type: citedListFieldSchema, default: () => ({}) },
        marketPositioning: { type: citedFieldSchema, default: () => ({}) },
        recentDevelopments: { type: citedFieldSchema, default: () => ({}) },
      },
    },
    competitors: { type: [competitorSchema], default: [] },
    decisionMakers: { type: [decisionMakerSchema], default: [] },
    recentNews: { type: [newsItemSchema], default: [] },
    meetingPreparation: {
      discoveryQuestions: { type: [discoveryQuestionSchema], default: [] },
      likelyObjections: { type: [objectionSchema], default: [] },
      meetingStrategy: {
        suggestedOpening: { type: String, default: '' },
        potentialOpportunity: { type: String, default: '' },
        valueProposition: { type: String, default: '' },
        recommendedDiscussionPoints: { type: [String], default: [] },
        suggestedNextStep: { type: String, default: '' },
      },
    },
    sources: { type: [sourceSchema], default: [] },
    researchStatus: {
      type: String,
      enum: ['Pending', 'Searching', 'Extracting', 'Analyzing', 'Validating', 'Completed', 'Failed'],
      default: 'Pending',
      index: true,
    },
    statusHistory: {
      type: [
        {
          status: String,
          message: String,
          timestamp: { type: Date, default: Date.now },
        },
      ],
      default: [],
    },
    mode: {
      type: String,
      enum: ['live', 'demo'],
      default: 'live',
    },
    modeNotice: {
      type: String,
      default: '',
    },
    citationStats: {
      totalClaimsChecked: { type: Number, default: 0 },
      verifiedCount: { type: Number, default: 0 },
      inferredCount: { type: Number, default: 0 },
      notFoundCount: { type: Number, default: 0 },
      rejectedClaimsCount: { type: Number, default: 0 },
    },
    errorMessage: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

researchReportSchema.index({ userId: 1, createdAt: -1 });
researchReportSchema.index({ userId: 1, companyName: 'text' });

const ResearchReport = mongoose.model('ResearchReport', researchReportSchema);
export default ResearchReport;
