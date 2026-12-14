import axios from 'axios';
import * as cheerio from 'cheerio';
import logger from '../../utils/logger.js';
import { extractDomain, normalizeUrl } from '../../utils/validators.js';

const BLOCKED_AUTH_DOMAINS = ['linkedin.com', 'facebook.com', 'instagram.com'];
const MAX_SOURCES = 14;
const MAX_TEXT_PER_PAGE = 3500;

const cleanText = (text = '') => text.replace(/\s+/g, ' ').trim();

const fetchSinglePage = async (url) => {
  const domain = extractDomain(url);
  if (BLOCKED_AUTH_DOMAINS.some((d) => domain.includes(d))) {
    // Respect login-gated platforms; rely only on public search snippets without scraping behind auth
    return null;
  }

  try {
    const response = await axios.get(url, {
      timeout: 7000,
      maxContentLength: 1024 * 1024 * 2,
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; CompanyIQResearchBot/1.0; +https://companyiq.local)',
        Accept: 'text/html,application/xhtml+xml',
      },
      validateStatus: (status) => status >= 200 && status < 400,
    });

    const contentType = String(response.headers['content-type'] || '');
    if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
      return null;
    }

    const $ = cheerio.load(response.data || '');
    $('script, style, noscript, svg, iframe').remove();

    const pageTitle = cleanText($('title').first().text());
    const metaDesc = cleanText(
      $('meta[name="description"]').attr('content') ||
        $('meta[property="og:description"]').attr('content') ||
        ''
    );

    const bodyText = cleanText($('main, article, body').first().text()).slice(0, MAX_TEXT_PER_PAGE);

    return {
      title: pageTitle,
      metaDescription: metaDesc,
      extractedText: bodyText,
    };
  } catch (error) {
    logger.warn(`Page extraction skipped for ${url}`, { reason: error.message });
    return null;
  }
};

/**
 * Enriches retrieved search results with accessible public page content and assigns Source IDs.
 */
export const extractEvidenceSources = async ({
  searchResults = [],
  officialUrl = '',
  officialDomain = '',
}) => {
  const candidates = [...searchResults];

  // Probe common public paths on the official domain when few results exist
  if (officialUrl && candidates.length < 6) {
    const base = officialUrl.replace(/\/$/, '');
    for (const path of ['/about', '/pricing', '/products', '/contact']) {
      const candidateUrl = normalizeUrl(`${base}${path}`);
      if (candidateUrl && !candidates.some((c) => c.url === candidateUrl)) {
        candidates.push({
          url: candidateUrl,
          title: `${officialDomain} ${path.replace('/', '')}`,
          snippet: '',
          publishedDate: '',
          provider: 'official_probe',
          category: 'official',
        });
      }
    }
  }

  const prioritized = candidates.slice(0, MAX_SOURCES);

  const fetched = await Promise.all(
    prioritized.map(async (item) => {
      const pageData = await fetchSinglePage(item.url);
      const domain = extractDomain(item.url);
      const isOfficial = Boolean(
        officialDomain && (domain === officialDomain || domain.endsWith(`.${officialDomain}`))
      );

      // Skip official_probe paths that returned 404/unreachable and had no snippet
      if (item.provider === 'official_probe' && !pageData) {
        return null;
      }

      const title = pageData?.title || item.title || domain || item.url;
      const snippet = item.snippet || pageData?.metaDescription || '';
      const extractedText = pageData?.extractedText || snippet;

      return {
        url: item.url,
        title: title.slice(0, 220),
        domain,
        snippet: snippet.slice(0, 800),
        extractedText: extractedText.slice(0, MAX_TEXT_PER_PAGE),
        isOfficial,
        provider: item.provider || 'web',
        category: item.category || 'general',
        publishedDate: item.publishedDate || '',
        fetchedAt: new Date(),
      };
    })
  );

  const validSources = fetched.filter(Boolean).map((source, idx) => ({
    ...source,
    sourceId: `S${idx + 1}`,
  }));

  return validSources;
};
