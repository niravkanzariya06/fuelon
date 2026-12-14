import ResearchReport from '../models/ResearchReport.js';
import { AppError } from '../middleware/errorMiddleware.js';
import { generateReportPdfBuffer } from '../services/export/pdfExportService.js';
import { generateReportCsv } from '../services/export/csvExportService.js';
import { formatReportJsonExport } from '../services/export/jsonExportService.js';
import { isValidObjectId } from '../utils/validators.js';

const slugifyName = (name = 'company') =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'company';

const loadAuthorizedReport = async (id, userId) => {
  if (!isValidObjectId(id)) {
    throw new AppError('Invalid report ID.', 400);
  }
  const report = await ResearchReport.findOne({ _id: id, userId });
  if (!report) {
    throw new AppError('Research report not found.', 404);
  }
  return report;
};

export const exportPdf = async (req, res, next) => {
  try {
    const report = await loadAuthorizedReport(req.params.id, req.user._id);
    const pdfBuffer = await generateReportPdfBuffer(report);
    const filename = `companyiq-${slugifyName(report.companyName)}.pdf`;

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(pdfBuffer);
  } catch (error) {
    return next(error);
  }
};

export const exportCsv = async (req, res, next) => {
  try {
    const report = await loadAuthorizedReport(req.params.id, req.user._id);
    const csv = generateReportCsv(report);
    const filename = `companyiq-${slugifyName(report.companyName)}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(csv);
  } catch (error) {
    return next(error);
  }
};

export const exportJson = async (req, res, next) => {
  try {
    const report = await loadAuthorizedReport(req.params.id, req.user._id);
    const payload = formatReportJsonExport(report);
    const filename = `companyiq-${slugifyName(report.companyName)}.json`;

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(JSON.stringify(payload, null, 2));
  } catch (error) {
    return next(error);
  }
};
