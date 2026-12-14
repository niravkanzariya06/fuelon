import mongoose from 'mongoose';

export const sanitizeText = (value = '', maxLength = 500) => {
  if (typeof value !== 'string') return '';
  return value.replace(/[<>]/g, '').trim().slice(0, maxLength);
};

export const normalizeUrl = (input = '') => {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(withProtocol);
    if (!['http:', 'https:'].includes(parsed.protocol)) return '';
    return parsed.toString();
  } catch {
    return '';
  }
};

export const extractDomain = (urlString = '') => {
  try {
    const parsed = new URL(urlString);
    return parsed.hostname.replace(/^www\./i, '').toLowerCase();
  } catch {
    return '';
  }
};

export const isValidPhoneNumber = (phone = '') => {
  const cleaned = String(phone).replace(/[\s\-()]/g, '');
  return /^\+?[1-9]\d{7,14}$/.test(cleaned);
};

export const normalizePhoneNumber = (phone = '') => {
  const cleaned = String(phone).replace(/[\s\-()]/g, '');
  return cleaned.startsWith('+') ? cleaned : `+${cleaned}`;
};

export const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);
