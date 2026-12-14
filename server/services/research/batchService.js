import { parse } from 'csv-parse/sync';
import ResearchBatch from '../../models/ResearchBatch.js';
import ResearchReport from '../../models/ResearchReport.js';
import logger from '../../utils/logger.js';
import { normalizeUrl, sanitizeText } from '../../utils/validators.js';
import { executeResearchPipeline } from './researchOrchestrator.js';

export const parseAndValidateBatchCsv = (csvBuffer) => {
  if (!csvBuffer || !csvBuffer.length) {
    throw new Error('CSV file is empty.');
  }

  let records;
  try {
    records = parse(csvBuffer.toString('utf8'), {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      bom: true,
    });
  } catch (err) {
    throw new Error(`Invalid CSV format: ${err.message}`);
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new Error('CSV file contains no company rows.');
  }

  if (records.length > 5) {
    throw new Error(
      `Batch limit exceeded: found ${records.length} companies. Maximum allowed is 5 companies per CSV.`
    );
  }

  const normalizedRows = records.map((row, index) => {
    const lowerMap = {};
    for (const [k, v] of Object.entries(row)) {
      lowerMap[String(k).trim().toLowerCase()] = v;
    }

    const companyName = sanitizeText(
      lowerMap.company_name || lowerMap.company || lowerMap.name || '',
      140
    );
    const websiteRaw = lowerMap.website_url || lowerMap.website || lowerMap.url || '';
    const websiteUrl = websiteRaw ? normalizeUrl(websiteRaw) : '';
    const industry = sanitizeText(lowerMap.industry || '', 100);

    if (!companyName) {
      throw new Error(`Row ${index + 2} is missing required column value: company_name.`);
    }

    return {
      companyName,
      websiteUrl,
      industry,
    };
  });

  return normalizedRows;
};

const processBatchCompany = async (batchId, companyItem, userId) => {
  await ResearchBatch.updateOne(
    { _id: batchId, 'companies._id': companyItem._id },
    { $set: { 'companies.$.status': 'Searching', 'companies.$.error': '' } }
  );

  try {
    const report = await ResearchReport.create({
      userId,
      batchId,
      companyName: companyItem.companyName,
      website: companyItem.websiteUrl,
      industry: companyItem.industry,
      researchStatus: 'Pending',
      statusHistory: [
        {
          status: 'Pending',
          message: 'Queued from CSV batch research.',
          timestamp: new Date(),
        },
      ],
    });

    await ResearchBatch.updateOne(
      { _id: batchId, 'companies._id': companyItem._id },
      { $set: { 'companies.$.reportId': report._id } }
    );

    const completed = await executeResearchPipeline(report._id);

    await ResearchBatch.updateOne(
      { _id: batchId, 'companies._id': companyItem._id },
      { $set: { 'companies.$.status': completed.researchStatus } }
    );
    return true;
  } catch (error) {
    logger.error('Batch item failed', {
      batchId: String(batchId),
      companyName: companyItem.companyName,
      error: error.message,
    });
    await ResearchBatch.updateOne(
      { _id: batchId, 'companies._id': companyItem._id },
      {
        $set: {
          'companies.$.status': 'Failed',
          'companies.$.error': error.message,
        },
      }
    );
    return false;
  }
};

const updateBatchOverallStatus = async (batchId) => {
  const batch = await ResearchBatch.findById(batchId);
  if (!batch) return null;

  const statuses = batch.companies.map((c) => c.status);
  const completedCount = statuses.filter((s) => s === 'Completed').length;
  const failedCount = statuses.filter((s) => s === 'Failed').length;

  let nextStatus = 'Processing';
  if (completedCount === batch.companies.length) {
    nextStatus = 'Completed';
  } else if (failedCount === batch.companies.length) {
    nextStatus = 'Failed';
  } else if (completedCount + failedCount === batch.companies.length) {
    nextStatus = 'Partial';
  }

  batch.status = nextStatus;
  await batch.save();
  return batch;
};

/**
 * Processes a batch with controlled concurrency (max 2 concurrent companies) and rate-limit spacing.
 */
export const runBatchResearch = async (batchId) => {
  const batch = await ResearchBatch.findById(batchId);
  if (!batch) return;

  batch.status = 'Processing';
  await batch.save();

  const pendingItems = batch.companies.filter((c) => c.status === 'Pending' || c.status === 'Failed');
  const concurrency = 2;

  for (let i = 0; i < pendingItems.length; i += concurrency) {
    const chunk = pendingItems.slice(i, i + concurrency);
    await Promise.all(chunk.map((item) => processBatchCompany(batchId, item, batch.userId)));
    if (i + concurrency < pendingItems.length) {
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
  }

  await updateBatchOverallStatus(batchId);
};

export const retryBatchItem = async (batchId, itemId) => {
  const batch = await ResearchBatch.findById(batchId);
  if (!batch) throw new Error('Batch not found.');

  const item = batch.companies.id(itemId);
  if (!item) throw new Error('Batch company entry not found.');

  batch.status = 'Processing';
  await batch.save();

  await processBatchCompany(batchId, item, batch.userId);
  return updateBatchOverallStatus(batchId);
};
