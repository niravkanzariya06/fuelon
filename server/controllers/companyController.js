import ResearchReport from '../models/ResearchReport.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { isValidObjectId } from '../utils/validators.js';

export const getCompanyProfile = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError('Invalid company report ID.', 400));
    }

    const report = await ResearchReport.findOne({ _id: id, userId: req.user._id }).select(
      'companyName website industry classification companyProfile decisionMakers recentNews sources researchStatus mode createdAt'
    );

    if (!report) {
      return next(new AppError('Company report not found.', 404));
    }

    return res.status(200).json({
      success: true,
      company: report,
    });
  } catch (error) {
    return next(error);
  }
};

export const getCompanyCompetitors = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError('Invalid company report ID.', 400));
    }

    const report = await ResearchReport.findOne({ _id: id, userId: req.user._id }).select(
      'companyName competitors sources'
    );

    if (!report) {
      return next(new AppError('Company report not found.', 404));
    }

    return res.status(200).json({
      success: true,
      companyName: report.companyName,
      competitors: report.competitors,
    });
  } catch (error) {
    return next(error);
  }
};
