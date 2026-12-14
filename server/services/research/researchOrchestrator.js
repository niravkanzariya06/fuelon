import ResearchReport from '../../models/ResearchReport.js';
import logger from '../../utils/logger.js';
import { conductCompanySearch } from '../search/webSearchService.js';
import { extractEvidenceSources } from '../search/pageExtractorService.js';
import { analyzeCompanyEvidence } from '../ai/aiAnalysisService.js';
import { validateCitationsAndGuardHallucinations } from './citationValidator.js';

const updateStage = async (reportId, status, message) => {
  await ResearchReport.findByIdAndUpdate(reportId, {
    $set: { researchStatus: status },
    $push: {
      statusHistory: {
        status,
        message,
        timestamp: new Date(),
      },
    },
  });
};

/**
 * Runs the autonomous research pipeline for an existing ResearchReport document.
 */
export const executeResearchPipeline = async (reportId) => {
  const report = await ResearchReport.findById(reportId);
  if (!report) {
    throw new Error(`ResearchReport ${reportId} not found`);
  }

  try {
    // Stage 1: Searching
    await updateStage(reportId, 'Searching', `Searching web sources for ${report.companyName}...`);
    const searchResult = await conductCompanySearch({
      companyName: report.companyName,
      website: report.website,
      industry: report.industry,
      additionalInstructions: report.additionalInstructions,
    });

    // Stage 2: Extracting
    await updateStage(
      reportId,
      'Extracting',
      `Extracting accessible content from ${searchResult.searchResults.length} candidate URL(s)...`
    );
    const sources = await extractEvidenceSources({
      searchResults: searchResult.searchResults,
      officialUrl: searchResult.officialUrl,
      officialDomain: searchResult.officialDomain,
    });

    // Stage 3: Analyzing
    await updateStage(
      reportId,
      'Analyzing',
      `Analyzing ${sources.length} retrieved evidence source(s)...`
    );
    const { analysis, usedAI, aiNotice } = await analyzeCompanyEvidence({
      companyName: report.companyName,
      website: report.website,
      industry: report.industry,
      additionalInstructions: report.additionalInstructions,
      officialUrl: searchResult.officialUrl,
      sources,
    });

    // Stage 4: Validating
    await updateStage(
      reportId,
      'Validating',
      'Running citation guard and confidence verification...'
    );
    const validated = validateCitationsAndGuardHallucinations(analysis, sources);

    const isDemo = searchResult.mode === 'demo' || !usedAI;
    const notices = [searchResult.modeNotice, aiNotice].filter(Boolean).join(' ');

    const completedReport = await ResearchReport.findByIdAndUpdate(
      reportId,
      {
        $set: {
          website:
            searchResult.officialUrl ||
            report.website ||
            validated.companyProfile.overview.officialWebsite?.value ||
            '',
          classification: validated.classification,
          companyProfile: validated.companyProfile,
          competitors: validated.competitors,
          decisionMakers: validated.decisionMakers,
          recentNews: validated.recentNews,
          meetingPreparation: validated.meetingPreparation,
          sources: sources.map((s) => ({
            sourceId: s.sourceId,
            url: s.url,
            title: s.title,
            domain: s.domain,
            snippet: s.snippet,
            extractedText: s.extractedText,
            isOfficial: s.isOfficial,
            provider: s.provider,
            fetchedAt: s.fetchedAt,
          })),
          citationStats: validated.citationStats,
          mode: isDemo ? 'demo' : 'live',
          modeNotice: notices,
          researchStatus: 'Completed',
          errorMessage: '',
        },
        $push: {
          statusHistory: {
            status: 'Completed',
            message: `Research completed (${sources.length} sources, ${validated.citationStats.verifiedCount} verified facts).`,
            timestamp: new Date(),
          },
        },
      },
      { returnDocument: 'after' }
    );

    return completedReport;
  } catch (error) {
    logger.error('Research pipeline failed', {
      reportId: String(reportId),
      error: error.message,
    });

    await ResearchReport.findByIdAndUpdate(reportId, {
      $set: {
        researchStatus: 'Failed',
        errorMessage: error.message,
      },
      $push: {
        statusHistory: {
          status: 'Failed',
          message: `Pipeline error: ${error.message}`,
          timestamp: new Date(),
        },
      },
    });

    throw error;
  }
};
