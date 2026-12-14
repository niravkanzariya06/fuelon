import ResearchReport from '../models/ResearchReport.js';
import ResearchBatch from '../models/ResearchBatch.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { executeResearchPipeline } from '../services/research/researchOrchestrator.js';
import {
  parseAndValidateBatchCsv,
  retryBatchItem,
  runBatchResearch,
} from '../services/research/batchService.js';
import { generateBatchCsv } from '../services/export/csvExportService.js';
import { isValidObjectId, normalizeUrl, sanitizeText } from '../utils/validators.js';
import logger from '../utils/logger.js';

export const startSingleResearch = async (req, res, next) => {
  try {
    const companyName = sanitizeText(req.body.companyName, 140);
    const website = req.body.website ? normalizeUrl(req.body.website) : '';
    const industry = sanitizeText(req.body.industry || '', 100);
    const additionalInstructions = sanitizeText(req.body.additionalInstructions || '', 500);

    if (!companyName) {
      return next(new AppError('Company name is required.', 400));
    }
    if (req.body.website && !website) {
      return next(new AppError('Invalid website URL provided.', 400));
    }

    const report = await ResearchReport.create({
      userId: req.user._id,
      companyName,
      website,
      industry,
      additionalInstructions,
      researchStatus: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          message: 'Research job initialized.',
          timestamp: new Date(),
        },
      ],
    });

    // Run asynchronously so client can poll live research progress
    setImmediate(() => {
      executeResearchPipeline(report._id).catch((err) => {
        logger.error('Async single research failed', {
          reportId: String(report._id),
          error: err.message,
        });
      });
    });

    return res.status(202).json({
      success: true,
      message: 'Autonomous company research started.',
      report,
    });
  } catch (error) {
    return next(error);
  }
};

export const getResearchById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError('Invalid report ID.', 400));
    }

    const report = await ResearchReport.findOne({ _id: id, userId: req.user._id });
    if (!report) {
      return next(new AppError('Research report not found.', 404));
    }

    return res.status(200).json({
      success: true,
      report,
    });
  } catch (error) {
    return next(error);
  }
};

export const getResearchHistory = async (req, res, next) => {
  try {
    const search = sanitizeText(req.query.search || '', 100);
    const classification = sanitizeText(req.query.classification || '', 30);
    const status = sanitizeText(req.query.status || '', 30);
    const sortOrder = req.query.sort === 'asc' ? 1 : -1;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

    const filter = { userId: req.user._id };
    if (search) {
      filter.companyName = { $regex: search, $options: 'i' };
    }
    if (classification && ['B2B', 'B2C', 'Both', 'Unknown'].includes(classification)) {
      filter['classification.category'] = classification;
    }
    if (
      status &&
      ['Pending', 'Searching', 'Extracting', 'Analyzing', 'Validating', 'Completed', 'Failed'].includes(
        status
      )
    ) {
      filter.researchStatus = status;
    }

    const [reports, total] = await Promise.all([
      ResearchReport.find(filter)
        .select(
          'companyName website industry classification.category classification.confidence researchStatus mode citationStats createdAt updatedAt'
        )
        .sort({ createdAt: sortOrder })
        .skip((page - 1) * limit)
        .limit(limit),
      ResearchReport.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reports,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteResearchById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError('Invalid report ID.', 400));
    }

    const deleted = await ResearchReport.findOneAndDelete({ _id: id, userId: req.user._id });
    if (!deleted) {
      return next(new AppError('Research report not found.', 404));
    }

    return res.status(200).json({
      success: true,
      message: 'Research report deleted.',
    });
  } catch (error) {
    return next(error);
  }
};

export const rerunResearchById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!isValidObjectId(id)) {
      return next(new AppError('Invalid report ID.', 400));
    }

    const report = await ResearchReport.findOne({ _id: id, userId: req.user._id });
    if (!report) {
      return next(new AppError('Research report not found.', 404));
    }

    report.researchStatus = 'Pending';
    report.errorMessage = '';
    report.statusHistory.push({
      status: 'Pending',
      message: 'Re-run triggered by user.',
      timestamp: new Date(),
    });
    await report.save();

    setImmediate(() => {
      executeResearchPipeline(report._id).catch((err) => {
        logger.error('Async rerun failed', { reportId: String(report._id), error: err.message });
      });
    });

    return res.status(202).json({
      success: true,
      message: 'Research re-run started.',
      report,
    });
  } catch (error) {
    return next(error);
  }
};

export const startBatchResearch = async (req, res, next) => {
  try {
    let companies = [];
    const batchName = sanitizeText(req.body.batchName || 'CSV Batch Research', 120);

    if (req.file?.buffer) {
      try {
        companies = parseAndValidateBatchCsv(req.file.buffer);
      } catch (parseError) {
        return next(new AppError(parseError.message, 400));
      }
    } else if (Array.isArray(req.body.companies)) {
      if (req.body.companies.length === 0 || req.body.companies.length > 5) {
        return next(new AppError('Batch must contain between 1 and 5 companies.', 400));
      }
      companies = req.body.companies.map((c, idx) => {
        const companyName = sanitizeText(c.companyName || c.company_name || '', 140);
        if (!companyName) {
          throw new AppError(`Row ${idx + 1} is missing company_name.`, 400);
        }
        return {
          companyName,
          websiteUrl: c.websiteUrl || c.website_url ? normalizeUrl(c.websiteUrl || c.website_url) : '',
          industry: sanitizeText(c.industry || '', 100),
        };
      });
    } else {
      return next(new AppError('Please upload a CSV file or provide up to 5 companies.', 400));
    }

    const batch = await ResearchBatch.create({
      userId: req.user._id,
      batchName,
      companies: companies.map((c) => ({ ...c, status: 'Pending' })),
      status: 'Pending',
    });

    setImmediate(() => {
      runBatchResearch(batch._id).catch((err) => {
        logger.error('Batch execution error', { batchId: String(batch._id), error: err.message });
      });
    });

    return res.status(202).json({
      success: true,
      message: `Batch research queued for ${companies.length} companies.`,
      batch,
    });
  } catch (error) {
    return next(error);
  }
};

export const getBatches = async (req, res, next) => {
  try {
    const batches = await ResearchBatch.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(20);

    return res.status(200).json({
      success: true,
      batches,
    });
  } catch (error) {
    return next(error);
  }
};

export const getBatchById = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    if (!isValidObjectId(batchId)) {
      return next(new AppError('Invalid batch ID.', 400));
    }

    const batch = await ResearchBatch.findOne({ _id: batchId, userId: req.user._id });
    if (!batch) {
      return next(new AppError('Research batch not found.', 404));
    }

    return res.status(200).json({
      success: true,
      batch,
    });
  } catch (error) {
    return next(error);
  }
};

export const retryBatchCompany = async (req, res, next) => {
  try {
    const { batchId, itemId } = req.params;
    if (!isValidObjectId(batchId) || !isValidObjectId(itemId)) {
      return next(new AppError('Invalid batch or item ID.', 400));
    }

    const batch = await ResearchBatch.findOne({ _id: batchId, userId: req.user._id });
    if (!batch) {
      return next(new AppError('Research batch not found.', 404));
    }

    setImmediate(() => {
      retryBatchItem(batchId, itemId).catch((err) => {
        logger.error('Batch item retry error', { batchId, itemId, error: err.message });
      });
    });

    return res.status(202).json({
      success: true,
      message: 'Retry started for company.',
    });
  } catch (error) {
    return next(error);
  }
};

export const exportBatchCombinedCsv = async (req, res, next) => {
  try {
    const { batchId } = req.params;
    if (!isValidObjectId(batchId)) {
      return next(new AppError('Invalid batch ID.', 400));
    }

    const batch = await ResearchBatch.findOne({ _id: batchId, userId: req.user._id });
    if (!batch) {
      return next(new AppError('Research batch not found.', 404));
    }

    const reportIds = batch.companies.map((c) => c.reportId).filter(Boolean);
    const reports = await ResearchReport.find({ _id: { $in: reportIds }, userId: req.user._id });
    const csv = generateBatchCsv(reports);

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="companyiq-batch-${batchId}.csv"`
    );
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};
