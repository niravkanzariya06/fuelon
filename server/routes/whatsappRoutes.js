import { Router } from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  getMessages,
  getWhatsAppStatus,
  previewSummary,
  receiveWebhook,
  sendSummary,
  simulateIncomingMessage,
  verifyWebhook,
} from '../controllers/whatsappController.js';

const router = Router();

// Public Meta WhatsApp Cloud API Webhook endpoints
router.get('/webhook', verifyWebhook);
router.post('/webhook', receiveWebhook);

// Authenticated WhatsApp dashboard & simulator routes
router.use(protect);
router.get('/status', getWhatsAppStatus);
router.get('/messages', getMessages);
router.get('/preview/:reportId', previewSummary);
router.post('/send', sendSummary);
router.post('/simulator/message', simulateIncomingMessage);

export default router;
