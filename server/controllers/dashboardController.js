import ResearchReport from '../models/ResearchReport.js';
import ResearchBatch from '../models/ResearchBatch.js';
import WhatsAppMessage from '../models/WhatsAppMessage.js';
import { getDbStatus } from '../config/db.js';
import { hasLiveSearchProvider } from '../services/search/webSearchService.js';
import { hasOpenAIConfig } from '../services/ai/aiAnalysisService.js';
import { hasWhatsAppCloudCredentials } from '../services/whatsapp/whatsappService.js';

export const getDashboardStats = async (req, res, next) => {
  try {
    const userId = req.user._id;

    const [
      totalCompanies,
      completedReports,
      classificationAgg,
      statusAgg,
      weeklyAgg,
      totalBatches,
      totalWhatsAppMessages,
    ] = await Promise.all([
      ResearchReport.countDocuments({ userId }),
      ResearchReport.countDocuments({ userId, researchStatus: 'Completed' }),
      ResearchReport.aggregate([
        { $match: { userId } },
        { $group: { _id: '$classification.category', count: { $sum: 1 } } },
      ]),
      ResearchReport.aggregate([
        { $match: { userId } },
        { $group: { _id: '$researchStatus', count: { $sum: 1 } } },
      ]),
      ResearchReport.aggregate([
        {
          $match: {
            userId,
            createdAt: { $gte: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000) },
          },
        },
        {
          $group: {
            _id: {
              $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
            },
            researched: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ['$researchStatus', 'Completed'] }, 1, 0] },
            },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      ResearchBatch.countDocuments({ userId }),
      WhatsAppMessage.countDocuments({ userId }),
    ]);

    const classificationCounts = {
      B2B: 0,
      B2C: 0,
      Both: 0,
      Unknown: 0,
    };
    classificationAgg.forEach((item) => {
      if (item._id && Object.prototype.hasOwnProperty.call(classificationCounts, item._id)) {
        classificationCounts[item._id] = item.count;
      }
    });

    const statusOverview = {};
    statusAgg.forEach((item) => {
      if (item._id) statusOverview[item._id] = item.count;
    });

    // Build continuous 7-day series for Recharts
    const weeklyMap = new Map(weeklyAgg.map((w) => [w._id, w]));
    const weeklyActivity = [];
    for (let i = 6; i >= 0; i -= 1) {
      const date = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const isoDay = date.toISOString().slice(0, 10);
      const label = date.toLocaleDateString('en-US', { weekday: 'short' });
      const entry = weeklyMap.get(isoDay);
      weeklyActivity.push({
        date: isoDay,
        day: label,
        researched: entry ? entry.researched : 0,
        completed: entry ? entry.completed : 0,
      });
    }

    return res.status(200).json({
      success: true,
      stats: {
        totalCompanies,
        completedReports,
        b2bCount: classificationCounts.B2B,
        b2cCount: classificationCounts.B2C,
        bothCount: classificationCounts.Both,
        unknownCount: classificationCounts.Unknown,
        totalBatches,
        totalWhatsAppMessages,
        classificationBreakdown: [
          { name: 'B2B', value: classificationCounts.B2B },
          { name: 'B2C', value: classificationCounts.B2C },
          { name: 'Both', value: classificationCounts.Both },
          { name: 'Unknown', value: classificationCounts.Unknown },
        ],
        statusOverview,
        weeklyActivity,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getRecentDashboardActivity = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const latestReports = await ResearchReport.find({ userId })
      .select(
        'companyName website industry classification.category classification.confidence researchStatus mode createdAt updatedAt'
      )
      .sort({ createdAt: -1 })
      .limit(6);

    const recentActivities = latestReports.map((r) => ({
      id: r._id,
      companyName: r.companyName,
      classification: r.classification?.category || 'Unknown',
      status: r.researchStatus,
      mode: r.mode,
      timestamp: r.updatedAt || r.createdAt,
    }));

    return res.status(200).json({
      success: true,
      latestReports,
      recentActivities,
    });
  } catch (error) {
    return next(error);
  }
};

export const getSystemIntegrationsStatus = async (_req, res) => {
  return res.status(200).json({
    success: true,
    integrations: {
      mongodb: getDbStatus() === 'connected',
      openai: hasOpenAIConfig(),
      liveSearch: hasLiveSearchProvider(),
      whatsappCloud: hasWhatsAppCloudCredentials(),
    },
  });
};
