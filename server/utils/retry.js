import logger from './logger.js';

/**
 * Retries an async operation with exponential backoff for transient errors.
 */
export const withRetry = async (fn, options = {}) => {
  const { retries = 2, delayMs = 800, label = 'operation' } = options;
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await fn(attempt);
    } catch (error) {
      lastError = error;
      const status = error?.response?.status;
      const isNonRetryable = status && status >= 400 && status < 500 && status !== 429;
      if (attempt === retries || isNonRetryable) {
        break;
      }
      const waitMs = delayMs * Math.pow(2, attempt);
      logger.warn(`Retrying ${label} (attempt ${attempt + 1}/${retries}) in ${waitMs}ms`, {
        error: error.message,
      });
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }

  throw lastError;
};
