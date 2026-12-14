import { Parser } from 'json2csv';

const flattenReportForCsv = (report) => {
  const ov = report.companyProfile?.overview || {};
  const intel = report.companyProfile?.intelligence || {};

  return {
    reportId: String(report._id),
    companyName: report.companyName,
    officialWebsite: ov.officialWebsite?.value || report.website || 'Not publicly found',
    industry: ov.industry?.value || report.industry || 'Not publicly found',
    classification: report.classification?.category || 'Unknown',
    classificationConfidence: report.classification?.confidence || 'Insufficient Evidence',
    description: ov.description?.value || 'Not publicly found',
    headquarters: ov.headquarters?.value || 'Not publicly found',
    employeeSize: ov.employeeSize?.value || 'Not publicly found',
    businessModel: ov.businessModel?.value || 'Not publicly found',
    productsAndServices: ov.productsAndServices?.items?.join(' | ') || 'Not publicly found',
    targetAudience: intel.targetAudience?.value || 'Not publicly found',
    pricingModel: intel.pricingModel?.value || 'Not publicly found',
    competitors:
      report.competitors?.map((c) => `${c.name} (${c.website})`).join(' | ') || 'None identified',
    decisionMakers:
      report.decisionMakers?.map((d) => `${d.fullName} - ${d.designation}`).join(' | ') ||
      'Not publicly found',
    discoveryQuestions:
      report.meetingPreparation?.discoveryQuestions?.map((q) => q.question).join(' | ') || '',
    sourceUrls: report.sources?.map((s) => s.url).join(' | ') || '',
    researchStatus: report.researchStatus,
    mode: report.mode,
    researchDate: report.createdAt ? new Date(report.createdAt).toISOString() : '',
  };
};

export const generateReportCsv = (report) => {
  const row = flattenReportForCsv(report);
  const parser = new Parser({ fields: Object.keys(row) });
  return parser.parse([row]);
};

export const generateBatchCsv = (reports = []) => {
  if (!reports.length) {
    return 'reportId,companyName,classification,researchStatus\n';
  }
  const rows = reports.map(flattenReportForCsv);
  const parser = new Parser({ fields: Object.keys(rows[0]) });
  return parser.parse(rows);
};
