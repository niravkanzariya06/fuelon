const VALID_CONFIDENCE = new Set(['Verified', 'Inferred', 'Not Found']);

const isNotFoundValue = (val) => {
  if (!val) return true;
  const s = String(val).trim().toLowerCase();
  return (
    !s ||
    s === 'not found' ||
    s === 'not publicly found' ||
    s === 'unknown' ||
    s === 'n/a' ||
    s === 'unavailable'
  );
};

/**
 * Validates all factual claims, classifications, competitors, decision-makers, and news
 * against the actual retrieved sources pool. Rejects any hallucinated citations or people.
 */
export const validateCitationsAndGuardHallucinations = (rawAnalysis = {}, sources = []) => {
  const sourceById = new Map();
  const sourceByUrl = new Map();

  for (const s of sources) {
    sourceById.set(s.sourceId, s);
    sourceByUrl.set(s.url, s);
  }

  const stats = {
    totalClaimsChecked: 0,
    verifiedCount: 0,
    inferredCount: 0,
    notFoundCount: 0,
    rejectedClaimsCount: 0,
  };

  const resolveSource = (sourceId, fallbackUrl = null) => {
    if (sourceId && sourceById.has(sourceId)) {
      return sourceById.get(sourceId);
    }
    if (fallbackUrl && sourceByUrl.has(fallbackUrl)) {
      return sourceByUrl.get(fallbackUrl);
    }
    return null;
  };

  const validateScalarField = (field, { allowUnverifiedInferred = false } = {}) => {
    stats.totalClaimsChecked += 1;
    const rawVal = field?.value;
    const matchedSource = resolveSource(field?.sourceId, field?.sourceUrl);

    if (isNotFoundValue(rawVal)) {
      stats.notFoundCount += 1;
      return {
        value: 'Not publicly found',
        sourceId: null,
        sourceUrl: null,
        confidence: 'Not Found',
      };
    }

    if (!matchedSource) {
      if (allowUnverifiedInferred && sources.length > 0) {
        stats.inferredCount += 1;
        return {
          value: String(rawVal).trim(),
          sourceId: sources[0].sourceId,
          sourceUrl: sources[0].url,
          confidence: 'Inferred',
        };
      }
      // Reject ungrounded factual claim
      stats.rejectedClaimsCount += 1;
      stats.notFoundCount += 1;
      return {
        value: 'Not publicly found',
        sourceId: null,
        sourceUrl: null,
        confidence: 'Not Found',
      };
    }

    const confidence = VALID_CONFIDENCE.has(field?.confidence)
      ? field.confidence === 'Not Found'
        ? 'Inferred'
        : field.confidence
      : 'Inferred';

    if (confidence === 'Verified') stats.verifiedCount += 1;
    else stats.inferredCount += 1;

    return {
      value: String(rawVal).trim(),
      sourceId: matchedSource.sourceId,
      sourceUrl: matchedSource.url,
      confidence,
    };
  };

  const validateListField = (field) => {
    stats.totalClaimsChecked += 1;
    const items = Array.isArray(field?.items)
      ? field.items.map((x) => String(x).trim()).filter((x) => !isNotFoundValue(x))
      : [];
    const matchedSource = resolveSource(field?.sourceId, field?.sourceUrl);

    if (items.length === 0 || !matchedSource) {
      if (items.length > 0 && !matchedSource) {
        stats.rejectedClaimsCount += 1;
      }
      stats.notFoundCount += 1;
      return {
        items: [],
        sourceId: null,
        sourceUrl: null,
        confidence: 'Not Found',
      };
    }

    const confidence = VALID_CONFIDENCE.has(field?.confidence)
      ? field.confidence === 'Not Found'
        ? 'Inferred'
        : field.confidence
      : 'Inferred';

    if (confidence === 'Verified') stats.verifiedCount += 1;
    else stats.inferredCount += 1;

    return {
      items,
      sourceId: matchedSource.sourceId,
      sourceUrl: matchedSource.url,
      confidence,
    };
  };

  // 1. Validate Company Profile
  const rawOverview = rawAnalysis.companyProfile?.overview || {};
  const rawIntel = rawAnalysis.companyProfile?.intelligence || {};

  const companyProfile = {
    overview: {
      companyName: validateScalarField(rawOverview.companyName, { allowUnverifiedInferred: true }),
      officialWebsite: validateScalarField(rawOverview.officialWebsite),
      industry: validateScalarField(rawOverview.industry, { allowUnverifiedInferred: true }),
      description: validateScalarField(rawOverview.description),
      foundedYear: validateScalarField(rawOverview.foundedYear),
      headquarters: validateScalarField(rawOverview.headquarters),
      operatingLocations: validateListField(rawOverview.operatingLocations),
      employeeSize: validateScalarField(rawOverview.employeeSize),
      businessModel: validateScalarField(rawOverview.businessModel),
      productsAndServices: validateListField(rawOverview.productsAndServices),
    },
    intelligence: {
      targetAudience: validateScalarField(rawIntel.targetAudience),
      primaryCustomerSegments: validateListField(rawIntel.primaryCustomerSegments),
      revenueModel: validateScalarField(rawIntel.revenueModel),
      pricingModel: validateScalarField(rawIntel.pricingModel),
      keyStrengths: validateListField(rawIntel.keyStrengths),
      marketPositioning: validateScalarField(rawIntel.marketPositioning),
      recentDevelopments: validateScalarField(rawIntel.recentDevelopments),
    },
  };

  // 2. Validate Classification & Evidence
  const rawClass = rawAnalysis.classification || {};
  const validEvidence = (Array.isArray(rawClass.evidence) ? rawClass.evidence : [])
    .map((ev) => {
      stats.totalClaimsChecked += 1;
      const src = resolveSource(ev.sourceId, ev.sourceUrl);
      if (!src || !ev.indicator) {
        stats.rejectedClaimsCount += 1;
        return null;
      }
      const conf = ev.confidence === 'Verified' ? 'Verified' : 'Inferred';
      if (conf === 'Verified') stats.verifiedCount += 1;
      else stats.inferredCount += 1;
      return {
        indicator: String(ev.indicator).trim(),
        type: ['B2B', 'B2C', 'Neutral'].includes(ev.type) ? ev.type : 'Neutral',
        sourceId: src.sourceId,
        sourceUrl: src.url,
        confidence: conf,
      };
    })
    .filter(Boolean);

  const allowedCategories = ['B2B', 'B2C', 'Both', 'Unknown'];
  let category = allowedCategories.includes(rawClass.category) ? rawClass.category : 'Unknown';
  let classConfidence = ['High', 'Medium', 'Low', 'Insufficient Evidence'].includes(
    rawClass.confidence
  )
    ? rawClass.confidence
    : 'Insufficient Evidence';

  // Enforce: cannot return B2B/B2C/Both without at least one cited piece of evidence
  if (category !== 'Unknown' && validEvidence.length === 0) {
    category = 'Unknown';
    classConfidence = 'Insufficient Evidence';
  }

  const classification = {
    category,
    confidence: classConfidence,
    evidence: validEvidence,
    explanation:
      validEvidence.length > 0
        ? String(rawClass.explanation || '').trim()
        : rawClass.explanation ||
          'Insufficient verified source evidence to classify this company without guessing.',
  };

  // 3. Validate Competitors (max 3, must have >=1 valid retrieved source)
  const competitors = (Array.isArray(rawAnalysis.competitors) ? rawAnalysis.competitors : [])
    .slice(0, 3)
    .map((comp) => {
      stats.totalClaimsChecked += 1;
      const ids = Array.isArray(comp.sourceIds) ? comp.sourceIds : [];
      const matchedSources = ids.map((id) => resolveSource(id)).filter(Boolean);
      if (matchedSources.length === 0 || !comp.name) {
        stats.rejectedClaimsCount += 1;
        return null;
      }
      const conf = comp.confidence === 'Verified' ? 'Verified' : 'Inferred';
      if (conf === 'Verified') stats.verifiedCount += 1;
      else stats.inferredCount += 1;

      return {
        name: String(comp.name).trim(),
        website: String(comp.website || 'Not publicly found').trim(),
        mainProductsServices: String(comp.mainProductsServices || 'Not publicly found').trim(),
        similarities: String(comp.similarities || '').trim(),
        differences: String(comp.differences || '').trim(),
        competitivePositioning: String(comp.competitivePositioning || '').trim(),
        rationale: String(comp.rationale || '').trim(),
        sourceIds: matchedSources.map((s) => s.sourceId),
        sourceUrls: matchedSources.map((s) => s.url),
        confidence: conf,
      };
    })
    .filter(Boolean);

  // 4. Validate Decision Makers (strict guard: fullName MUST appear in cited source text!)
  const decisionMakers = (
    Array.isArray(rawAnalysis.decisionMakers) ? rawAnalysis.decisionMakers : []
  )
    .map((dm) => {
      stats.totalClaimsChecked += 1;
      const src = resolveSource(dm.sourceId, dm.sourceUrl);
      const fullName = String(dm.fullName || '').trim();
      if (!src || !fullName || isNotFoundValue(fullName)) {
        stats.rejectedClaimsCount += 1;
        return null;
      }

      const hay = `${src.title} ${src.snippet} ${src.extractedText}`.toLowerCase();
      const nameParts = fullName.toLowerCase().split(/\s+/).filter((p) => p.length > 1);
      const nameGrounded = nameParts.length > 0 && nameParts.every((p) => hay.includes(p));

      if (!nameGrounded) {
        // Prevent LLM from fabricating employee names
        stats.rejectedClaimsCount += 1;
        return null;
      }

      // Guard contact details: only keep email/phone if literally present in source text
      let publicContact = 'Not publicly found';
      if (dm.publicContact && !isNotFoundValue(dm.publicContact)) {
        const contactCandidate = String(dm.publicContact).trim();
        if (hay.includes(contactCandidate.toLowerCase())) {
          publicContact = contactCandidate;
        }
      }

      const conf = dm.confidence === 'Verified' ? 'Verified' : 'Inferred';
      if (conf === 'Verified') stats.verifiedCount += 1;
      else stats.inferredCount += 1;

      return {
        fullName,
        designation: String(dm.designation || 'Not publicly found').trim(),
        company: String(dm.company || '').trim(),
        profileUrl: dm.profileUrl && sourceByUrl.has(dm.profileUrl) ? dm.profileUrl : null,
        publicContact,
        sourceId: src.sourceId,
        sourceUrl: src.url,
        confidence: conf,
      };
    })
    .filter(Boolean);

  // 5. Validate Recent News (max 5, articleUrl must match a retrieved source)
  const recentNews = (Array.isArray(rawAnalysis.recentNews) ? rawAnalysis.recentNews : [])
    .slice(0, 5)
    .map((item) => {
      const src = resolveSource(item.sourceId, item.articleUrl);
      if (!src || !item.headline) {
        stats.rejectedClaimsCount += 1;
        return null;
      }
      return {
        headline: String(item.headline).trim(),
        summary: String(item.summary || src.snippet || '').trim(),
        publicationDate: String(item.publicationDate || src.publishedDate || 'Not specified').trim(),
        eventDate: String(item.eventDate || 'Not specified').trim(),
        publisher: String(item.publisher || src.domain || 'Web Source').trim(),
        articleUrl: src.url,
        sourceId: src.sourceId,
        relevance: String(item.relevance || '').trim(),
      };
    })
    .filter(Boolean);

  // 6. Validate Meeting Preparation
  const rawPrep = rawAnalysis.meetingPreparation || {};
  const meetingPreparation = {
    discoveryQuestions: (
      Array.isArray(rawPrep.discoveryQuestions) ? rawPrep.discoveryQuestions : []
    )
      .slice(0, 3)
      .map((q) => ({
        question: String(q.question || '').trim(),
        focusArea: String(q.focusArea || '').trim(),
        rationale: String(q.rationale || '').trim(),
      }))
      .filter((q) => q.question),
    likelyObjections: (Array.isArray(rawPrep.likelyObjections) ? rawPrep.likelyObjections : [])
      .slice(0, 2)
      .map((o) => ({
        objection: String(o.objection || '').trim(),
        whyRaised: String(o.whyRaised || '').trim(),
        suggestedResponse: String(o.suggestedResponse || '').trim(),
        supportingInsight: String(o.supportingInsight || '').trim(),
      }))
      .filter((o) => o.objection),
    meetingStrategy: {
      suggestedOpening: String(rawPrep.meetingStrategy?.suggestedOpening || '').trim(),
      potentialOpportunity: String(rawPrep.meetingStrategy?.potentialOpportunity || '').trim(),
      valueProposition: String(rawPrep.meetingStrategy?.valueProposition || '').trim(),
      recommendedDiscussionPoints: Array.isArray(
        rawPrep.meetingStrategy?.recommendedDiscussionPoints
      )
        ? rawPrep.meetingStrategy.recommendedDiscussionPoints.map((p) => String(p).trim()).filter(Boolean)
        : [],
      suggestedNextStep: String(rawPrep.meetingStrategy?.suggestedNextStep || '').trim(),
    },
  };

  return {
    classification,
    companyProfile,
    competitors,
    decisionMakers,
    recentNews,
    meetingPreparation,
    citationStats: stats,
  };
};
