import env from '../config/env.js';
import ResearchReport from '../models/ResearchReport.js';
import WhatsAppMessage from '../models/WhatsAppMessage.js';
import { AppError } from '../middleware/errorMiddleware.js';
import {
  formatWhatsAppBrief,
  hasWhatsAppCloudCredentials,
  processIncomingCompanyMessage,
  sendResearchSummaryToWhatsApp,
  verifyMetaWebhookSignature,
} from '../services/whatsapp/whatsappService.js';
import { isValidObjectId } from '../utils/validators.js';

export const getWhatsAppStatus = async (_req, res) => {
  return res.status(200).json({
    success: true,
    cloudApiConfigured: hasWhatsAppCloudCredentials(),
    mode: hasWhatsAppCloudCredentials() ? 'cloud_api' : 'simulator',
  });
};

export const sendSummary = async (req, res, next) => {
  try {
    const { phoneNumber, reportId, customMessage } = req.body;
    if (!phoneNumber || !reportId) {
      return next(new AppError('phoneNumber and reportId are required.', 400));
    }
    if (!isValidObjectId(reportId)) {
      return next(new AppError('Invalid reportId.', 400));
    }
    if (req.user.whatsappOptIn === false) {
      return next(
        new AppError('WhatsApp messaging is disabled in your account opt-in settings.', 403)
      );
    }

    const report = await ResearchReport.findOne({ _id: reportId, userId: req.user._id });
    if (!report) {
      return next(new AppError('Research report not found.', 404));
    }

    const savedMessage = await sendResearchSummaryToWhatsApp({
      userId: req.user._id,
      phoneNumber,
      report,
      customMessage,
    });

    return res.status(201).json({
      success: true,
      message:
        savedMessage.mode === 'cloud_api'
          ? 'WhatsApp summary sent via Meta Cloud API.'
          : 'WhatsApp summary delivered in Simulator mode (Meta credentials not configured).',
      record: savedMessage,
      preview: formatWhatsAppBrief(report),
    });
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

export const previewSummary = async (req, res, next) => {
  try {
    const { reportId } = req.params;
    if (!isValidObjectId(reportId)) {
      return next(new AppError('Invalid reportId.', 400));
    }

    const report = await ResearchReport.findOne({ _id: reportId, userId: req.user._id });
    if (!report) {
      return next(new AppError('Research report not found.', 404));
    }

    return res.status(200).json({
      success: true,
      preview: formatWhatsAppBrief(report),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMessages = async (req, res, next) => {
  try {
    const messages = await WhatsAppMessage.find({ userId: req.user._id })
      .populate('reportId', 'companyName classification.category mode researchStatus')
      .sort({ createdAt: 1 })
      .limit(100);

    return res.status(200).json({
      success: true,
      cloudApiConfigured: hasWhatsAppCloudCredentials(),
      messages,
    });
  } catch (error) {
    return next(error);
  }
};

export const simulateIncomingMessage = async (req, res, next) => {
  try {
    const { phoneNumber = '+14155550199', message } = req.body;
    if (!message || !String(message).trim()) {
      return next(new AppError('Simulated incoming company name message is required.', 400));
    }

    const result = await processIncomingCompanyMessage({
      userId: req.user._id,
      phoneNumber,
      companyQuery: message,
      mode: 'simulator',
    });

    return res.status(201).json({
      success: true,
      message: 'Simulated WhatsApp inquiry researched and replied.',
      ...result,
    });
  } catch (error) {
    return next(new AppError(error.message, 400));
  }
};

// Meta Webhook Verification (GET /api/whatsapp/webhook)
export const verifyWebhook = (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token && token === env.whatsappVerifyToken) {
    return res.status(200).send(challenge);
  }

  return res.status(403).json({
    success: false,
    message: 'Webhook verification failed.',
  });
};

// Meta Webhook Receiver (POST /api/whatsapp/webhook)
export const receiveWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-hub-signature-256'];
    if (env.whatsappAppSecret && !verifyMetaWebhookSignature(req.rawBody || Buffer.from(''), signature)) {
      return res.status(401).json({
        success: false,
        message: 'Invalid webhook signature.',
      });
    }

    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0]?.value;
    const incoming = change?.messages?.[0];

    if (!incoming || incoming.type !== 'text') {
      return res.status(200).json({ success: true, ignored: true });
    }

    const fromPhone = incoming.from;
    const textBody = incoming.text?.body || '';
    const externalId = incoming.id || null;

    if (!textBody.trim()) {
      return res.status(200).json({ success: true, ignored: true });
    }

    const result = await processIncomingCompanyMessage({
      userId: null,
      phoneNumber: fromPhone,
      companyQuery: textBody,
      mode: hasWhatsAppCloudCredentials() ? 'cloud_api' : 'simulator',
      externalMessageId: externalId,
    });

    return res.status(200).json({
      success: true,
      reportId: result.report?._id || null,
      outgoingMessageId: result.outgoingMsg?._id || null,
    });
  } catch (error) {
    return next(error);
  }
};
