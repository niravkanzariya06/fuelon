import crypto from 'crypto';
import axios from 'axios';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import ResearchReport from '../../models/ResearchReport.js';
import WhatsAppMessage from '../../models/WhatsAppMessage.js';
import { executeResearchPipeline } from '../research/researchOrchestrator.js';
import { isValidPhoneNumber, normalizePhoneNumber, sanitizeText } from '../../utils/validators.js';

export const hasWhatsAppCloudCredentials = () =>
  Boolean(env.whatsappAccessToken && env.whatsappPhoneNumberId);

export const formatWhatsAppBrief = (report) => {
  const overview =
    report.companyProfile?.overview?.description?.value ||
    'Overview not publicly found in retrieved sources.';
  const shortOverview =
    overview.length > 260 ? `${overview.slice(0, 257).trim()}...` : overview;

  const questions = (report.meetingPreparation?.discoveryQuestions || [])
    .slice(0, 3)
    .map((q, idx) => `${idx + 1}. ${q.question}`)
    .join('\n');

  const objections = (report.meetingPreparation?.likelyObjections || [])
    .slice(0, 2)
    .map((o, idx) => `${idx + 1}. ${o.objection}\n   Response: ${o.suggestedResponse}`)
    .join('\n');

  const reportUrl = `${env.publicAppUrl.replace(/\/$/, '')}/reports/${report._id}`;

  return [
    `*CompanyIQ Brief: ${report.companyName}*`,
    `Classification: ${report.classification?.category || 'Unknown'} (${report.classification?.confidence || 'Insufficient Evidence'})`,
    report.mode === 'demo' ? '_Mode: Demo / Evidence-Only Fallback_' : '_Mode: Live Verified Research_',
    '',
    `*Overview:* ${shortOverview}`,
    '',
    '*Top 3 Discovery Questions:*',
    questions || '1. Confirm current growth and qualification priorities.',
    '',
    '*2 Likely Objections:*',
    objections || '1. Existing internal workflow coverage.',
    '',
    `Report Link: ${reportUrl}`,
  ].join('\n');
};

const deliverViaMetaCloudApi = async (toPhone, messageBody) => {
  const version = env.whatsappApiVersion || 'v20.0';
  const endpoint = `https://graph.facebook.com/${version}/${env.whatsappPhoneNumberId}/messages`;

  const response = await axios.post(
    endpoint,
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: toPhone.replace(/^\+/, ''),
      type: 'text',
      text: {
        preview_url: false,
        body: messageBody,
      },
    },
    {
      headers: {
        Authorization: `Bearer ${env.whatsappAccessToken}`,
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    }
  );

  return response.data?.messages?.[0]?.id || null;
};

export const sendResearchSummaryToWhatsApp = async ({
  userId,
  phoneNumber,
  report,
  customMessage = '',
}) => {
  if (!isValidPhoneNumber(phoneNumber)) {
    throw new Error('Invalid phone number. Please provide a valid E.164 phone number (e.g. +14155552671).');
  }

  const normalizedPhone = normalizePhoneNumber(phoneNumber);
  const messageText = customMessage.trim() || formatWhatsAppBrief(report);
  const isCloudLive = hasWhatsAppCloudCredentials();

  if (isCloudLive) {
    try {
      const externalMessageId = await deliverViaMetaCloudApi(normalizedPhone, messageText);
      const saved = await WhatsAppMessage.create({
        userId,
        phoneNumber: normalizedPhone,
        message: messageText,
        direction: 'outgoing',
        status: 'sent',
        mode: 'cloud_api',
        reportId: report._id,
        externalMessageId,
      });
      return saved;
    } catch (error) {
      const apiErr = error.response?.data?.error?.message || error.message;
      logger.error('Meta WhatsApp Cloud API error', { apiErr });
      await WhatsAppMessage.create({
        userId,
        phoneNumber: normalizedPhone,
        message: messageText,
        direction: 'outgoing',
        status: 'failed',
        mode: 'cloud_api',
        reportId: report._id,
        errorMessage: apiErr,
      });
      throw new Error(`WhatsApp Cloud API delivery failed: ${apiErr}`);
    }
  }

  // Simulator fallback when Meta credentials are not configured
  const simulated = await WhatsAppMessage.create({
    userId,
    phoneNumber: normalizedPhone,
    message: messageText,
    direction: 'outgoing',
    status: 'simulated',
    mode: 'simulator',
    reportId: report._id,
  });

  return simulated;
};

export const verifyMetaWebhookSignature = (rawBodyBuffer, signatureHeader) => {
  if (!env.whatsappAppSecret) {
    return true;
  }
  if (!signatureHeader || !signatureHeader.startsWith('sha256=')) {
    return false;
  }

  const expected = `sha256=${crypto
    .createHmac('sha256', env.whatsappAppSecret)
    .update(rawBodyBuffer)
    .digest('hex')}`;

  try {
    return crypto.timingSafeEqual(Buffer.from(signatureHeader), Buffer.from(expected));
  } catch {
    return false;
  }
};

/**
 * Processes an incoming WhatsApp message (company name) through the real backend research workflow.
 */
export const processIncomingCompanyMessage = async ({
  userId = null,
  phoneNumber,
  companyQuery,
  mode = 'simulator',
  externalMessageId = null,
}) => {
  const cleanCompany = sanitizeText(companyQuery, 140);
  if (!cleanCompany) {
    throw new Error('Incoming message must contain a company name.');
  }

  const normalizedPhone = isValidPhoneNumber(phoneNumber)
    ? normalizePhoneNumber(phoneNumber)
    : '+15550000000';

  const incomingMsg = await WhatsAppMessage.create({
    userId,
    phoneNumber: normalizedPhone,
    message: cleanCompany,
    direction: 'incoming',
    status: mode === 'cloud_api' ? 'received' : 'simulated',
    mode,
    externalMessageId,
  });

  let report = null;
  let replyText = '';

  if (userId) {
    report = await ResearchReport.create({
      userId,
      companyName: cleanCompany,
      researchStatus: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          message: `Triggered via WhatsApp ${mode === 'cloud_api' ? 'Webhook' : 'Simulator'}.`,
          timestamp: new Date(),
        },
      ],
    });

    report = await executeResearchPipeline(report._id);
    replyText = formatWhatsAppBrief(report);
  } else {
    // Public webhook without authenticated userId: run pipeline only if fallback system user exists or return brief
    const User = (await import('../../models/User.js')).default;
    const owner = await User.findOne().sort({ createdAt: 1 });
    if (owner) {
      report = await ResearchReport.create({
        userId: owner._id,
        companyName: cleanCompany,
        researchStatus: 'Pending',
        statusHistory: [
          {
            status: 'Pending',
            message: 'Triggered via Meta WhatsApp Webhook.',
            timestamp: new Date(),
          },
        ],
      });
      report = await executeResearchPipeline(report._id);
      replyText = formatWhatsAppBrief(report);
    } else {
      replyText = `CompanyIQ received "${cleanCompany}". Please register an account in CompanyIQ before triggering automated webhook research.`;
    }
  }

  let outgoingStatus = mode === 'cloud_api' ? 'sent' : 'simulated';
  let outgoingExternalId = null;
  let errorMessage = '';

  if (mode === 'cloud_api' && hasWhatsAppCloudCredentials()) {
    try {
      outgoingExternalId = await deliverViaMetaCloudApi(normalizedPhone, replyText);
    } catch (err) {
      outgoingStatus = 'failed';
      errorMessage = err.response?.data?.error?.message || err.message;
      logger.error('Failed to send WhatsApp webhook reply', { errorMessage });
    }
  }

  const outgoingMsg = await WhatsAppMessage.create({
    userId: report?.userId || userId,
    phoneNumber: normalizedPhone,
    message: replyText,
    direction: 'outgoing',
    status: outgoingStatus,
    mode,
    reportId: report?._id || null,
    externalMessageId: outgoingExternalId,
    errorMessage,
  });

  return {
    incomingMsg,
    outgoingMsg,
    report,
  };
};
