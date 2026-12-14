import mongoose from 'mongoose';

const whatsAppMessageSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      index: true,
    },
    phoneNumber: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
    },
    message: {
      type: String,
      required: [true, 'Message text is required'],
    },
    direction: {
      type: String,
      enum: ['incoming', 'outgoing'],
      required: true,
    },
    status: {
      type: String,
      enum: ['queued', 'sent', 'delivered', 'received', 'failed', 'simulated'],
      default: 'queued',
    },
    mode: {
      type: String,
      enum: ['cloud_api', 'simulator'],
      default: 'simulator',
    },
    reportId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ResearchReport',
      default: null,
    },
    externalMessageId: {
      type: String,
      default: null,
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

whatsAppMessageSchema.index({ userId: 1, createdAt: -1 });

const WhatsAppMessage = mongoose.model('WhatsAppMessage', whatsAppMessageSchema);
export default WhatsAppMessage;
