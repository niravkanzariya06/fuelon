import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../models/User.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { sanitizeText } from '../utils/validators.js';

const signToken = (userId) => {
  if (!env.jwtSecret) {
    throw new AppError('JWT_SECRET is not configured.', 500);
  }
  return jwt.sign({ id: userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
};

const formatUserPayload = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  company: user.company,
  role: user.role,
  whatsappOptIn: user.whatsappOptIn,
  createdAt: user.createdAt,
});

export const register = async (req, res, next) => {
  try {
    const name = sanitizeText(req.body.name, 80);
    const email = sanitizeText(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || '');
    const company = sanitizeText(req.body.company || '', 120);
    const role = sanitizeText(req.body.role || 'Sales & Research Professional', 80);

    if (!name || !email || !password) {
      return next(new AppError('Name, email, and password are required.', 400));
    }
    if (password.length < 6) {
      return next(new AppError('Password must be at least 6 characters long.', 400));
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return next(new AppError('An account with this email already exists.', 409));
    }

    const user = await User.create({ name, email, password, company, role });
    const token = signToken(user._id);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      token,
      user: formatUserPayload(user),
    });
  } catch (error) {
    if (error.name === 'ValidationError') {
      const msg = Object.values(error.errors)
        .map((e) => e.message)
        .join(', ');
      return next(new AppError(msg, 400));
    }
    return next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const email = sanitizeText(req.body.email, 120).toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return next(new AppError('Email and password are required.', 400));
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return next(new AppError('Invalid email or password.', 401));
    }

    const token = signToken(user._id);
    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: formatUserPayload(user),
    });
  } catch (error) {
    return next(error);
  }
};

export const getMe = async (req, res) => {
  return res.status(200).json({
    success: true,
    user: formatUserPayload(req.user),
  });
};

export const updateProfile = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) {
      const cleanName = sanitizeText(req.body.name, 80);
      if (cleanName.length < 2) {
        return next(new AppError('Name must be at least 2 characters.', 400));
      }
      updates.name = cleanName;
    }
    if (req.body.company !== undefined) {
      updates.company = sanitizeText(req.body.company, 120);
    }
    if (req.body.role !== undefined) {
      updates.role = sanitizeText(req.body.role, 80);
    }
    if (typeof req.body.whatsappOptIn === 'boolean') {
      updates.whatsappOptIn = req.body.whatsappOptIn;
    }

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      returnDocument: 'after',
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: 'Profile updated.',
      user: formatUserPayload(user),
    });
  } catch (error) {
    return next(error);
  }
};
