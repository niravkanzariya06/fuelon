import multer from 'multer';
import { AppError } from './errorMiddleware.js';

const storage = multer.memoryStorage();

const fileFilter = (_req, file, cb) => {
  const isCsvMime =
    file.mimetype === 'text/csv' ||
    file.mimetype === 'application/vnd.ms-excel' ||
    file.mimetype === 'application/csv' ||
    file.originalname.toLowerCase().endsWith('.csv');

  if (!isCsvMime) {
    return cb(new AppError('Invalid file type. Only .csv files are accepted.', 400), false);
  }
  return cb(null, true);
};

export const uploadCsv = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024, // 2 MB max
    files: 1,
  },
});
