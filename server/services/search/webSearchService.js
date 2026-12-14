import axios from 'axios';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import { withRetry } from '../../utils/retry.js';
import { extractDomain, normalizeUrl } from '../../utils/validators.js';

export const hasLiveSearchProvider = () => Boolean(env.tavilyApiKey || env.serpApiKey);

const searchWithTavily = async (query, maxResults = 5, topic = 'general') => {
  return withRetry(
    async () => {
      const response = await axios.post(
        'https://api.tavily.com/search',
        {
          api_key: env.tavilyApiKey,
          query,
          search_depth: 'advanced',
          topic,
          max_results: maxResults,
          include_answer: false,
          include_raw_content: false,
        },
        { timeout: 15000 }
      );

      const results = response.data?.results || [];
      return results.map((item) => ({
        url: item.url,
        title: item.title || item.url,
        snippet: item.content || '',
        publishedDate: item.published_date || '',
        provider: 'tavily',
      }));
    },
    { retries: 2, delayMs: 800, label: `Tavily(${query.slice(0, 40)})` }
  );
};

const searchWithSerpApi = async (query, num = 5) => {
  return withRetry(
    async () => {
      const response = await axios.get('https://serpapi.com/search.json', {
        params: {
          api_key: env.serpApiKey,
          q: query,
          num,
          engine: 'google',
        },
        timeout: 15000,
      });

      const organic = response.data?.organic_results || [];
      return organic.map((item) => ({
        url: item.link,
        title: item.title || item.link,
        snippet: item.snippet || '',
        publishedDate: item.date || '',
        provider: 'serpapi',
      }));
    },
    { retries: 2, delayMs: 800, label: `SerpAPI(${query.slice(0, 40)})` }
  );
};

const runSearchQuery = async (query, maxResults = 5, topic = 'general') => {
  if (env.tavilyApiKey) {
    try {
      return await searchWithTavily(query, maxResults, topic);
    } catch (err) {
      logger.warn('Tavily search failed, checking SerpAPI fallback', { error: err.message });
      if (env.serpApiKey) {
        return await searchWithSerpApi(query, maxResults);
      }
      throw err;
    }
  }

  if (env.serpApiKey) {
    return await searchWithSerpApi(query, maxResults);
  }

  return [];
};

const pickOfficialDomain = (companyName, suppliedWebsite, discoveryResults) => {
  const suppliedNormalized = normalizeUrl(suppliedWebsite);
  if (suppliedNormalized) {
    return {
      officialUrl: suppliedNormalized,
      officialDomain: extractDomain(suppliedNormalized),
    };
  }

  const normalizedCompany = companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const directoryDomains = [
    'linkedin.com',
    'crunchbase.com',
    'wikipedia.org',
    'g2.com',
    'capterra.com',
    'glassdoor.com',
    'bloomberg.com',
    'forbes.com',
    'facebook.com',
    'twitter.com',
    'x.com',
    'youtube.com',
    'instagram.com',
  ];

  const candidate = discoveryResults.find((item) => {
    const domain = extractDomain(item.url);
    if (!domain) return false;
    if (directoryDomains.some((d) => domain.includes(d))) return false;
    const domainStem = domain.split('.')[0].replace(/[^a-z0-9]/g, '');
    return domainStem.includes(normalizedCompany) || normalizedCompany.includes(domainStem);
  });

  const fallback = discoveryResults.find((item) => {
    const domain = extractDomain(item.url);
    return domain && !directoryDomains.some((d) => domain.includes(d));
  });

  const chosen = candidate || fallback;
  if (!chosen) return { officialUrl: '', officialDomain: '' };

  try {
    const parsed = new URL(chosen.url);
    return {
      officialUrl: `${parsed.protocol}//${parsed.hostname}`,
      officialDomain: extractDomain(chosen.url),
    };
  } catch {
    return { officialUrl: '', officialDomain: '' };
  }
};

/**
 * Performs multi-step autonomous web discovery for a company.
 */
export const conductCompanySearch = async ({
  companyName,
  website = '',
  industry = '',
  additionalInstructions = '',
}) => {
  const normalizedInputUrl = normalizeUrl(website);

  if (!hasLiveSearchProvider()) {
    const seedResults = [];
    if (normalizedInputUrl) {
      seedResults.push({
        url: normalizedInputUrl,
        title: `${companyName} Official Website`,
        snippet: `User-provided official website for ${companyName}.`,
        publishedDate: '',
        provider: 'direct_url',
        category: 'official',
      });
    }

    return {
      officialUrl: normalizedInputUrl,
      officialDomain: extractDomain(normalizedInputUrl),
      searchResults: seedResults,
      mode: 'demo',
      modeNotice:
        'Demo Mode: Live search API keys (TAVILY_API_KEY / SERPAPI_API_KEY) are not configured. Only directly reachable provided URLs are inspected without fabricating search results.',
      searchErrors: [],
    };
  }

  const searchErrors = [];
  const collected = [];

  // Step 1: Identify official company website & domain
  let discoveryResults = [];
  try {
    const idQuery = normalizedInputUrl
      ? `"${companyName}" site:${extractDomain(normalizedInputUrl)}`
      : `"${companyName}" ${industry} official website`.trim();
    discoveryResults = await runSearchQuery(idQuery, 5);
    collected.push(...discoveryResults.map((r) => ({ ...r, category: 'identity' })));
  } catch (err) {
    searchErrors.push(`Identity search failed: ${err.message}`);
  }

  const { officialUrl, officialDomain } = pickOfficialDomain(
    companyName,
    normalizedInputUrl,
    discoveryResults
  );

  // Step 2: Gather official pages, directories, news, competitors, and decision-makers
  const queries = [
    {
      category: 'official',
      topic: 'general',
      q: officialDomain
        ? `site:${officialDomain} about OR products OR services OR pricing OR customers OR enterprise`
        : `"${companyName}" products services pricing business model customers`,
      max: 6,
    },
    {
      category: 'directory',
      topic: 'general',
      q: `"${companyName}" ${industry} company overview headquarters employees founded`,
      max: 5,
    },
    {
      category: 'competitors',
      topic: 'general',
      q: `"${companyName}" ${industry} competitors OR alternatives comparison`,
      max: 5,
    },
    {
      category: 'leadership',
      topic: 'general',
      q: `"${companyName}" CEO OR founder OR leadership team executive`,
      max: 5,
    },
    {
      category: 'news',
      topic: 'news',
      q: `"${companyName}" ${industry} recent news announcement`,
      max: 5,
    },
  ];

  if (additionalInstructions) {
    queries.push({
      category: 'custom',
      topic: 'general',
      q: `"${companyName}" ${additionalInstructions.slice(0, 120)}`,
      max: 4,
    });
  }

  for (const item of queries) {
    try {
      const res = await runSearchQuery(item.q, item.max, item.topic);
      collected.push(...res.map((r) => ({ ...r, category: item.category })));
    } catch (err) {
      searchErrors.push(`${item.category} search failed: ${err.message}`);
    }
  }

  // Ensure official homepage is always included if identified
  if (officialUrl) {
    collected.unshift({
      url: officialUrl,
      title: `${companyName} Official Website`,
      snippet: `Official domain discovered for ${companyName}`,
      publishedDate: '',
      provider: 'official_discovery',
      category: 'official',
    });
  }

  // Deduplicate by normalized URL
  const seenUrls = new Set();
  const deduped = [];
  for (const item of collected) {
    const norm = normalizeUrl(item.url);
    if (!norm || seenUrls.has(norm)) continue;
    seenUrls.add(norm);
    deduped.push({ ...item, url: norm });
  }

  return {
    officialUrl,
    officialDomain,
    searchResults: deduped,
    mode: 'live',
    modeNotice: searchErrors.length
      ? `Completed with ${searchErrors.length} partial search warning(s).`
      : '',
    searchErrors,
  };
};
