import OpenAI from 'openai';
import env from '../../config/env.js';
import logger from '../../utils/logger.js';
import { withRetry } from '../../utils/retry.js';

export const hasOpenAIConfig = () => Boolean(env.geminiApiKey || env.openaiApiKey);

const createAiClient = () => {
  const apiKey = env.geminiApiKey || env.openaiApiKey;
  const isGemini =
    Boolean(env.geminiApiKey) ||
    apiKey.startsWith('AIza') ||
    (env.openaiModel || '').toLowerCase().startsWith('gemini');

  if (isGemini) {
    const model =
      env.geminiModel ||
      ((env.openaiModel || '').toLowerCase().startsWith('gemini')
        ? env.openaiModel
        : 'gemini-2.5-flash');
    return {
      client: new OpenAI({
        apiKey,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
      }),
      model,
    };
  }

  return {
    client: new OpenAI({ apiKey }),
    model: env.openaiModel || 'gpt-4o-mini',
  };
};

const notFoundField = () => ({
  value: 'Not publicly found',
  sourceId: null,
  confidence: 'Not Found',
});

const notFoundListField = () => ({
  items: [],
  sourceId: null,
  confidence: 'Not Found',
});

const buildEvidenceContext = (sources = []) =>
  sources
    .map(
      (s) =>
        `[${s.sourceId}] (${s.isOfficial ? 'OFFICIAL' : 'EXTERNAL'}) Title: ${s.title}\nURL: ${s.url}\nPublishedDate: ${s.publishedDate || 'Unknown'}\nSnippet: ${s.snippet}\nContent: ${(s.extractedText || '').slice(0, 1800)}`
    )
    .join('\n\n---\n\n');

const SYSTEM_PROMPT = `You are CompanyIQ, an enterprise B2B/B2C Company Research & Qualification Analyst.
STRICT GROUNDING & ANTI-HALLUCINATION RULES:
1. You MUST rely ONLY on the provided Evidence Pool ([S1], [S2], ...).
2. NEVER invent URLs, employee names, emails, phone numbers, revenue figures, employee counts, or founding years.
3. Every factual claim must reference a valid sourceId (e.g. "S1") from the Evidence Pool.
4. Confidence values MUST be one of: "Verified", "Inferred", "Not Found".
   - "Verified": Directly stated in the cited source text.
   - "Inferred": Reasonable analytical conclusion grounded in cited evidence.
   - "Not Found": Information could not be located in the evidence pool (set value to "Not publicly found" and sourceId to null).
5. Classification rules:
   - Choose category: "B2B", "B2C", "Both", or "Unknown".
   - Do NOT classify based solely on company name or industry. Cite concrete B2B indicators (enterprise pricing, APIs, corporate clients, business workflows) and/or B2C indicators (consumer retail pricing, individual plans, consumer mobile apps, individual testimonials).
   - If evidence is insufficient, return "Unknown" with confidence "Insufficient Evidence".
6. Decision-makers:
   - ONLY list people explicitly named in the Evidence Pool with their role/title.
   - NEVER fabricate people, emails, or phone numbers. Set publicContact to "Not publicly found" unless explicitly published in a source.
   - If none are found in the sources, return an empty array [].
7. News:
   - Include only news/announcements present in the Evidence Pool, distinguishing publicationDate from eventDate.
8. Meeting Preparation:
   - Generate 3 specific, non-generic discovery questions tailored to the company's actual business model, audience, and products.
   - Predict 2 realistic sales objections clearly framed as analytical predictions (not confirmed company statements) with whyRaised, suggestedResponse, and supportingInsight.
   - Provide a concrete meetingStrategy (suggestedOpening, potentialOpportunity, valueProposition, recommendedDiscussionPoints, suggestedNextStep).

Return strictly valid JSON matching this exact structure:
{
  "classification": {
    "category": "B2B | B2C | Both | Unknown",
    "confidence": "High | Medium | Low | Insufficient Evidence",
    "evidence": [
      { "indicator": "string", "type": "B2B | B2C | Neutral", "sourceId": "S1", "confidence": "Verified | Inferred" }
    ],
    "explanation": "string"
  },
  "companyProfile": {
    "overview": {
      "companyName": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "officialWebsite": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "industry": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "description": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "foundedYear": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "headquarters": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "operatingLocations": { "items": ["string"], "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "employeeSize": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "businessModel": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "productsAndServices": { "items": ["string"], "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" }
    },
    "intelligence": {
      "targetAudience": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "primaryCustomerSegments": { "items": ["string"], "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "revenueModel": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "pricingModel": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "keyStrengths": { "items": ["string"], "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "marketPositioning": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" },
      "recentDevelopments": { "value": "string", "sourceId": "S1|null", "confidence": "Verified|Inferred|Not Found" }
    }
  },
  "competitors": [
    {
      "name": "string",
      "website": "string",
      "mainProductsServices": "string",
      "similarities": "string",
      "differences": "string",
      "competitivePositioning": "string",
      "rationale": "string",
      "sourceIds": ["S1"],
      "confidence": "Verified | Inferred"
    }
  ],
  "decisionMakers": [
    {
      "fullName": "string",
      "designation": "string",
      "company": "string",
      "profileUrl": "string|null",
      "publicContact": "string",
      "sourceId": "S1",
      "confidence": "Verified | Inferred"
    }
  ],
  "recentNews": [
    {
      "headline": "string",
      "summary": "string",
      "publicationDate": "string",
      "eventDate": "string",
      "publisher": "string",
      "sourceId": "S1",
      "relevance": "string"
    }
  ],
  "meetingPreparation": {
    "discoveryQuestions": [
      { "question": "string", "focusArea": "string", "rationale": "string" }
    ],
    "likelyObjections": [
      { "objection": "string", "whyRaised": "string", "suggestedResponse": "string", "supportingInsight": "string" }
    ],
    "meetingStrategy": {
      "suggestedOpening": "string",
      "potentialOpportunity": "string",
      "valueProposition": "string",
      "recommendedDiscussionPoints": ["string"],
      "suggestedNextStep": "string"
    }
  }
}`;

/**
 * Deterministic evidence-only analyzer when OPENAI_API_KEY is absent or unavailable.
 * Never fabricates URLs, people, financials, or unsupported claims.
 */
const analyzeWithEvidenceHeuristic = ({
  companyName,
  website,
  industry,
  officialUrl,
  sources = [],
}) => {
  const officialSource = sources.find((s) => s.isOfficial) || sources[0] || null;
  const combinedText = sources
    .map((s) => `${s.title} ${s.snippet} ${s.extractedText}`)
    .join(' ')
    .toLowerCase();

  const b2bSignals = [
    { regex: /\b(enterprise|b2b|businesses|teams|organizations|api|sdk|saas|crm|erp|sla|soc\s?2|sso)\b/i, label: 'Mentions enterprise/business solutions, APIs, or B2B software capabilities' },
    { regex: /\b(request a demo|book a demo|talk to sales|contact sales|custom pricing|volume pricing)\b/i, label: 'Features enterprise sales motion (book demo / contact sales)' },
    { regex: /\b(corporate clients|integrations|workflow automation|for teams)\b/i, label: 'Targets business teams and corporate integrations' },
  ];

  const b2cSignals = [
    { regex: /\b(b2c|consumers|personal use|shop now|add to cart|free shipping|retail|app store|google play)\b/i, label: 'Mentions direct consumer purchases, retail flows, or consumer mobile apps' },
    { regex: /\b(individual plan|family plan|for individuals|home users|subscribers)\b/i, label: 'Offers individual or consumer-oriented subscription plans' },
  ];

  const matchedEvidence = [];
  let b2bScore = 0;
  let b2cScore = 0;

  for (const sig of b2bSignals) {
    const matchingSource = sources.find((s) =>
      sig.regex.test(`${s.title} ${s.snippet} ${s.extractedText}`)
    );
    if (matchingSource) {
      b2bScore += 1;
      matchedEvidence.push({
        indicator: sig.label,
        type: 'B2B',
        sourceId: matchingSource.sourceId,
        confidence: 'Verified',
      });
    }
  }

  for (const sig of b2cSignals) {
    const matchingSource = sources.find((s) =>
      sig.regex.test(`${s.title} ${s.snippet} ${s.extractedText}`)
    );
    if (matchingSource) {
      b2cScore += 1;
      matchedEvidence.push({
        indicator: sig.label,
        type: 'B2C',
        sourceId: matchingSource.sourceId,
        confidence: 'Verified',
      });
    }
  }

  let category = 'Unknown';
  let classConfidence = 'Insufficient Evidence';
  let explanation =
    'Insufficient verified web evidence was retrieved to determine a B2B or B2C classification without guessing.';

  if (sources.length > 0) {
    if (b2bScore > 0 && b2cScore > 0) {
      category = 'Both';
      classConfidence = b2bScore + b2cScore >= 3 ? 'High' : 'Medium';
      explanation = `Retrieved public sources contain both B2B indicators (${b2bScore}) and B2C indicators (${b2cScore}), suggesting a dual B2B/B2C model.`;
    } else if (b2bScore > 0) {
      category = 'B2B';
      classConfidence = b2bScore >= 2 ? 'High' : 'Medium';
      explanation = `Retrieved sources show ${b2bScore} B2B indicator(s) (enterprise/team workflows, integrations, or B2B sales motion) with no direct consumer retail signals.`;
    } else if (b2cScore > 0) {
      category = 'B2C';
      classConfidence = b2cScore >= 2 ? 'High' : 'Medium';
      explanation = `Retrieved sources show ${b2cScore} B2C indicator(s) (individual/retail consumer offering) without enterprise sales signals.`;
    }
  }

  const descriptionText = officialSource?.snippet || officialSource?.extractedText?.slice(0, 320);

  const newsSources = sources
    .filter((s) => s.category === 'news' || Boolean(s.publishedDate))
    .slice(0, 4)
    .map((s) => ({
      headline: s.title,
      summary: s.snippet || s.extractedText.slice(0, 220),
      publicationDate: s.publishedDate || 'Not specified',
      eventDate: 'Not specified',
      publisher: s.domain || 'Web Source',
      sourceId: s.sourceId,
      relevance: `Publicly indexed coverage referencing ${companyName}.`,
    }));

  const resolvedWebsite = officialUrl || website || (officialSource ? officialSource.url : '');

  return {
    classification: {
      category,
      confidence: classConfidence,
      evidence: matchedEvidence,
      explanation,
    },
    companyProfile: {
      overview: {
        companyName: {
          value: companyName,
          sourceId: officialSource ? officialSource.sourceId : null,
          confidence: officialSource ? 'Verified' : 'Inferred',
        },
        officialWebsite: resolvedWebsite
          ? {
              value: resolvedWebsite,
              sourceId: officialSource ? officialSource.sourceId : null,
              confidence: officialSource ? 'Verified' : 'Inferred',
            }
          : notFoundField(),
        industry: industry
          ? {
              value: industry,
              sourceId: officialSource ? officialSource.sourceId : null,
              confidence: officialSource ? 'Inferred' : 'Not Found',
            }
          : notFoundField(),
        description: descriptionText
          ? {
              value: descriptionText,
              sourceId: officialSource.sourceId,
              confidence: 'Verified',
            }
          : notFoundField(),
        foundedYear: notFoundField(),
        headquarters: notFoundField(),
        operatingLocations: notFoundListField(),
        employeeSize: notFoundField(),
        businessModel:
          category !== 'Unknown'
            ? {
                value: `${category} operating model inferred from retrieved public pages`,
                sourceId: matchedEvidence[0]?.sourceId || officialSource?.sourceId || null,
                confidence: 'Inferred',
              }
            : notFoundField(),
        productsAndServices: officialSource
          ? {
              items: [officialSource.title].filter(Boolean),
              sourceId: officialSource.sourceId,
              confidence: 'Inferred',
            }
          : notFoundListField(),
      },
      intelligence: {
        targetAudience:
          category !== 'Unknown'
            ? {
                value:
                  category === 'B2B'
                    ? 'Business teams and enterprise buyers'
                    : category === 'B2C'
                      ? 'Individual consumers'
                      : 'Both business organizations and individual consumers',
                sourceId: matchedEvidence[0]?.sourceId || officialSource?.sourceId || null,
                confidence: 'Inferred',
              }
            : notFoundField(),
        primaryCustomerSegments: notFoundListField(),
        revenueModel: notFoundField(),
        pricingModel: /pricing|plan|subscription|enterprise/i.test(combinedText) && officialSource
          ? {
              value: 'Public pages reference subscription or tiered pricing options',
              sourceId: officialSource.sourceId,
              confidence: 'Inferred',
            }
          : notFoundField(),
        keyStrengths: notFoundListField(),
        marketPositioning: notFoundField(),
        recentDevelopments:
          newsSources.length > 0
            ? {
                value: newsSources[0].headline,
                sourceId: newsSources[0].sourceId,
                confidence: 'Verified',
              }
            : notFoundField(),
      },
    },
    competitors: [],
    decisionMakers: [],
    recentNews: newsSources,
    meetingPreparation: {
      discoveryQuestions: [
        {
          question: `How is ${companyName} currently prioritizing customer acquisition and qualification across its ${category === 'Unknown' ? 'core' : category} channels?`,
          focusArea: 'Go-To-Market & Qualification',
          rationale: `Tailored to ${companyName}'s ${industry || 'operating'} positioning.`,
        },
        {
          question: `Which bottlenecks do your teams face when evaluating ${category === 'B2C' ? 'high-volume customer segments' : 'enterprise accounts and buying committees'}?`,
          focusArea: 'Operational Workflow',
          rationale: 'Surfaces workflow friction directly tied to sales readiness.',
        },
        {
          question: `What measurable outcomes would make a new ${industry || 'commercial'} initiative a clear win for ${companyName} over the next two quarters?`,
          focusArea: 'Success Metrics & ROI',
          rationale: 'Anchors value alignment before proposing a solution.',
        },
      ],
      likelyObjections: [
        {
          objection: 'We already rely on internal research workflows and existing tools.',
          whyRaised: `Established teams at ${companyName} often have existing CRM or research processes.`,
          suggestedResponse:
            'Focus on complementing existing tools with verified, source-backed account briefs and faster meeting prep rather than replacing their CRM.',
          supportingInsight: `Analytical prediction based on ${companyName}'s ${category} profile.`,
        },
        {
          objection: 'AI-generated research can introduce inaccurate or unverified company data.',
          whyRaised: 'Commercial teams are cautious about hallucinated contacts or wrong business classifications.',
          suggestedResponse:
            'Demonstrate source-linked confidence labels (Verified vs. Inferred vs. Not Found) so reps only act on auditable facts.',
          supportingInsight: 'Standard enterprise buyer concern for AI research workflows.',
        },
      ],
      meetingStrategy: {
        suggestedOpening: `Open by referencing ${companyName}'s public positioning${resolvedWebsite ? ` (${resolvedWebsite})` : ''} and confirming their current growth priorities.`,
        potentialOpportunity: `Aligning with ${companyName}'s ${category === 'Unknown' ? 'commercial' : category} expansion and account qualification needs.`,
        valueProposition:
          'Deliver verifiable account intelligence, structured qualification, and faster executive meeting preparation.',
        recommendedDiscussionPoints: [
          `Confirm ${companyName}'s current target segment priorities`,
          'Identify gaps in pre-meeting account intelligence',
          'Align on pilot criteria and measurable ROI metrics',
        ],
        suggestedNextStep:
          'Propose a focused 15-minute discovery follow-up with the relevant revenue or operations stakeholder.',
      },
    },
  };
};

/**
 * Generates structured intelligence from retrieved sources using OpenAI or honest evidence heuristic fallback.
 */
export const analyzeCompanyEvidence = async ({
  companyName,
  website,
  industry,
  additionalInstructions,
  officialUrl,
  sources,
}) => {
  if (!hasOpenAIConfig() || sources.length === 0) {
    const heuristicResult = analyzeWithEvidenceHeuristic({
      companyName,
      website,
      industry,
      officialUrl,
      sources,
    });
    return {
      analysis: heuristicResult,
      usedAI: false,
      aiNotice: !hasOpenAIConfig()
        ? 'Demo Analysis: OPENAI_API_KEY is not configured. Structured fields were extracted strictly from retrieved metadata without AI synthesis or fabricated data.'
        : 'Limited Evidence: No external sources were available to analyze.',
    };
  }

  const { client, model } = createAiClient();
  const evidenceContext = buildEvidenceContext(sources);

  const userPrompt = `Research Target:
- Company Name: ${companyName}
- Provided Website: ${website || officialUrl || 'Not provided'}
- Provided Industry: ${industry || 'Not provided'}
- Additional Instructions: ${additionalInstructions || 'None'}

Evidence Pool (ONLY cite sourceIds from this list):
${evidenceContext}`;

  try {
    const completion = await withRetry(
      () =>
        client.chat.completions.create({
          model,
          temperature: 0.15,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            { role: 'user', content: userPrompt },
          ],
        }),
      { retries: 2, delayMs: 1000, label: `OpenAI(${companyName})` }
    );

    const rawContent = completion.choices?.[0]?.message?.content || '{}';
    const parsed = JSON.parse(rawContent);

    return {
      analysis: parsed,
      usedAI: true,
      aiNotice: '',
    };
  } catch (error) {
    logger.error('OpenAI analysis failed, falling back to evidence heuristic', {
      companyName,
      error: error.message,
    });

    const fallback = analyzeWithEvidenceHeuristic({
      companyName,
      website,
      industry,
      officialUrl,
      sources,
    });

    return {
      analysis: fallback,
      usedAI: false,
      aiNotice: `AI synthesis unavailable (${error.message}). Showing evidence-only fallback analysis.`,
    };
  }
};
