import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import env from '../config/env.js';
import app from '../app.js';
import { validateCitationsAndGuardHallucinations } from '../services/research/citationValidator.js';
import { parseAndValidateBatchCsv } from '../services/research/batchService.js';
import { analyzeCompanyEvidence } from '../services/ai/aiAnalysisService.js';

let server;
let baseUrl;
let token;
let otherToken;
let createdReportId;

const apiRequest = async (path, { method = 'GET', body = null, authToken = null, rawForm = null } = {}) => {
  const headers = {};
  if (authToken) headers.Authorization = `Bearer ${authToken}`;

  let payload = body;
  if (body && !rawForm) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(body);
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: rawForm || payload,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    return { status: res.status, headers: res.headers, data: await res.json() };
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer, text: buffer.toString('utf8') };
};

before(async () => {
  process.env.NODE_ENV = 'test';
  if (!env.jwtSecret) {
    env.jwtSecret = 'test_jwt_secret_key_for_companyiq_suite';
  }
  // Keep automated test suite deterministic & offline without burning live API quota
  env.tavilyApiKey = '';
  env.serpApiKey = '';
  env.openaiApiKey = '';
  env.geminiApiKey = '';
  const testUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/companyiq_test';
  await mongoose.connect(testUri);
  await mongoose.connection.db.dropDatabase();

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}/api`;
      resolve();
    });
  });
});

after(async () => {
  if (mongoose.connection.readyState === 1) {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

describe('CompanyIQ End-to-End & Agent Verification Suite', () => {
  it('1. Registers and logs in a user, and enforces per-user auth', async () => {
    const reg = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Test Analyst',
        email: 'analyst@companyiq.test',
        password: 'password123',
        company: 'CompanyIQ QA',
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.data.token);
    token = reg.data.token;

    const login = await apiRequest('/auth/login', {
      method: 'POST',
      body: { email: 'analyst@companyiq.test', password: 'password123' },
    });
    assert.equal(login.status, 200);
    assert.ok(login.data.token);

    const me = await apiRequest('/auth/me', { authToken: token });
    assert.equal(me.status, 200);
    assert.equal(me.data.user.email, 'analyst@companyiq.test');

    const regOther = await apiRequest('/auth/register', {
      method: 'POST',
      body: {
        name: 'Other User',
        email: 'other@companyiq.test',
        password: 'password123',
      },
    });
    otherToken = regOther.data.token;
  });

  it('2 & 13 & 16. Researches one company, handles missing search keys gracefully, and persists to MongoDB history', async () => {
    const start = await apiRequest('/research/single', {
      method: 'POST',
      authToken: token,
      body: {
        companyName: 'Example Corp',
        website: 'https://example.com',
        industry: 'Software',
      },
    });
    assert.equal(start.status, 202);
    createdReportId = start.data.report._id;

    // Poll until Completed or Failed
    let report;
    for (let i = 0; i < 20; i += 1) {
      const res = await apiRequest(`/research/${createdReportId}`, { authToken: token });
      report = res.data.report;
      if (['Completed', 'Failed'].includes(report.researchStatus)) break;
      await new Promise((r) => setTimeout(r, 300));
    }

    assert.equal(report.researchStatus, 'Completed');
    assert.equal(report.companyName, 'Example Corp');
    assert.ok(Array.isArray(report.meetingPreparation.discoveryQuestions));
    assert.equal(report.meetingPreparation.discoveryQuestions.length, 3);
    assert.equal(report.meetingPreparation.likelyObjections.length, 2);

    // Per-user isolation check
    const forbidden = await apiRequest(`/research/${createdReportId}`, { authToken: otherToken });
    assert.equal(forbidden.status, 404);

    // History retrieval & dashboard stats
    const history = await apiRequest('/research/history?search=Example', { authToken: token });
    assert.equal(history.status, 200);
    assert.equal(history.data.reports.length, 1);

    const stats = await apiRequest('/dashboard/stats', { authToken: token });
    assert.equal(stats.status, 200);
    assert.equal(stats.data.stats.totalCompanies, 1);
    assert.equal(stats.data.stats.completedReports, 1);
  });

  it('3, 4, 5, 6. Classifies B2B, B2C, Both, and Unknown (insufficient evidence) accurately', async () => {
    const b2bSources = [
      {
        sourceId: 'S1',
        url: 'https://acme-b2b.example/enterprise',
        title: 'Acme Enterprise API & SaaS',
        snippet: 'Enterprise B2B workflow automation with SOC 2, SSO, and book a demo pricing.',
        extractedText: 'Built for enterprise teams and corporate clients. Request a demo or talk to sales.',
        isOfficial: true,
      },
    ];
    const b2bRes = await analyzeCompanyEvidence({
      companyName: 'Acme B2B',
      website: 'https://acme-b2b.example',
      industry: 'SaaS',
      officialUrl: 'https://acme-b2b.example',
      sources: b2bSources,
    });
    assert.equal(b2bRes.analysis.classification.category, 'B2B');

    const b2cSources = [
      {
        sourceId: 'S1',
        url: 'https://shop-b2c.example',
        title: 'FreshStyle Consumer Store',
        snippet: 'Shop now for individual plans and personal use with free shipping and App Store app.',
        extractedText: 'Retail consumer shopping on App Store and Google Play for home users.',
        isOfficial: true,
      },
    ];
    const b2cRes = await analyzeCompanyEvidence({
      companyName: 'FreshStyle',
      website: 'https://shop-b2c.example',
      industry: 'Retail',
      officialUrl: 'https://shop-b2c.example',
      sources: b2cSources,
    });
    assert.equal(b2cRes.analysis.classification.category, 'B2C');

    const bothSources = [
      {
        sourceId: 'S1',
        url: 'https://hybrid.example',
        title: 'HybridPay Platform',
        snippet: 'Enterprise API integrations for corporate clients and individual plans on App Store.',
        extractedText: 'Book a demo for B2B enterprise teams or download our consumer mobile app for personal use.',
        isOfficial: true,
      },
    ];
    const bothRes = await analyzeCompanyEvidence({
      companyName: 'HybridPay',
      website: 'https://hybrid.example',
      industry: 'Fintech',
      officialUrl: 'https://hybrid.example',
      sources: bothSources,
    });
    assert.equal(bothRes.analysis.classification.category, 'Both');

    const unknownRes = await analyzeCompanyEvidence({
      companyName: 'Mystery Entity',
      website: '',
      industry: '',
      officialUrl: '',
      sources: [],
    });
    assert.equal(unknownRes.analysis.classification.category, 'Unknown');
    assert.equal(unknownRes.analysis.classification.confidence, 'Insufficient Evidence');
  });

  it('7 & 8. Enforces citation validation & hallucination guard for fake URLs and fabricated decision-makers', () => {
    const sources = [
      {
        sourceId: 'S1',
        url: 'https://verified-company.example/about',
        title: 'About Verified Co',
        domain: 'verified-company.example',
        snippet: 'Verified Co is headquartered in Austin, TX. Jane Doe serves as Chief Executive Officer.',
        extractedText: 'Verified Co builds cloud analytics in Austin, TX. CEO Jane Doe founded the firm.',
      },
    ];

    const unvalidated = {
      classification: {
        category: 'B2B',
        confidence: 'High',
        evidence: [
          { indicator: 'Enterprise SaaS', type: 'B2B', sourceId: 'S1', confidence: 'Verified' },
          { indicator: 'Hallucinated source', type: 'B2B', sourceId: 'S99', confidence: 'Verified' },
        ],
        explanation: 'Has B2B SaaS evidence.',
      },
      companyProfile: {
        overview: {
          companyName: { value: 'Verified Co', sourceId: 'S1', confidence: 'Verified' },
          headquarters: { value: 'Austin, TX', sourceId: 'S1', confidence: 'Verified' },
          foundedYear: { value: '1999', sourceId: 'S999', confidence: 'Verified' },
        },
        intelligence: {},
      },
      decisionMakers: [
        {
          fullName: 'Jane Doe',
          designation: 'CEO',
          publicContact: 'jane@fake-invented-email.com',
          sourceId: 'S1',
          confidence: 'Verified',
        },
        {
          fullName: 'Hallucinated Person',
          designation: 'CTO',
          publicContact: 'cto@example.com',
          sourceId: 'S1',
          confidence: 'Verified',
        },
      ],
      competitors: [],
      recentNews: [],
      meetingPreparation: {},
    };

    const guarded = validateCitationsAndGuardHallucinations(unvalidated, sources);
    assert.equal(guarded.companyProfile.overview.headquarters.confidence, 'Verified');
    assert.equal(guarded.companyProfile.overview.foundedYear.confidence, 'Not Found');
    assert.equal(guarded.companyProfile.overview.foundedYear.value, 'Not publicly found');
    assert.equal(guarded.classification.evidence.length, 1);
    assert.equal(guarded.decisionMakers.length, 1);
    assert.equal(guarded.decisionMakers[0].fullName, 'Jane Doe');
    assert.equal(guarded.decisionMakers[0].publicContact, 'Not publicly found');
    assert.ok(guarded.citationStats.rejectedClaimsCount >= 3);
  });

  it('9, 10, 11. Validates 5-company CSV, rejects >5 companies, and rejects invalid CSVs', async () => {
    const validFiveCsv = Buffer.from(
      [
        'company_name,website_url,industry',
        'Alpha,https://alpha.example,SaaS',
        'Beta,https://beta.example,AI',
        'Gamma,https://gamma.example,FinTech',
        'Delta,https://delta.example,Cloud',
        'Epsilon,https://epsilon.example,Security',
      ].join('\n')
    );
    const parsed = parseAndValidateBatchCsv(validFiveCsv);
    assert.equal(parsed.length, 5);

    const sixCsv = Buffer.from(
      [
        'company_name,website_url,industry',
        '1,https://1.example,SaaS',
        '2,https://2.example,SaaS',
        '3,https://3.example,SaaS',
        '4,https://4.example,SaaS',
        '5,https://5.example,SaaS',
        '6,https://6.example,SaaS',
      ].join('\n')
    );
    assert.throws(() => parseAndValidateBatchCsv(sixCsv), /Maximum allowed is 5/);

    const missingNameCsv = Buffer.from('company_name,website_url\n,https://noname.example');
    assert.throws(() => parseAndValidateBatchCsv(missingNameCsv), /missing required column value/);

    const form = new FormData();
    form.append('batchName', 'Five Co Test Batch');
    form.append('file', new Blob([validFiveCsv], { type: 'text/csv' }), 'five.csv');

    const batchRes = await apiRequest('/research/batch', {
      method: 'POST',
      authToken: token,
      rawForm: form,
    });
    assert.equal(batchRes.status, 202);
    assert.equal(batchRes.data.batch.companies.length, 5);

    const batchId = batchRes.data.batch._id;
    let batchState;
    for (let i = 0; i < 30; i += 1) {
      const check = await apiRequest(`/research/batch/${batchId}`, { authToken: token });
      batchState = check.data.batch;
      if (!['Pending', 'Processing'].includes(batchState.status)) break;
      await new Promise((r) => setTimeout(r, 250));
    }
    assert.ok(['Completed', 'Partial', 'Failed'].includes(batchState.status));
  });

  it('12. Generates PDF, CSV, and JSON exports matching the MongoDB report', async () => {
    const pdf = await apiRequest(`/export/${createdReportId}/pdf`, { authToken: token });
    assert.equal(pdf.status, 200);
    assert.ok(pdf.headers.get('content-type').includes('application/pdf'));
    assert.equal(pdf.buffer.subarray(0, 4).toString(), '%PDF');

    const csv = await apiRequest(`/export/${createdReportId}/csv`, { authToken: token });
    assert.equal(csv.status, 200);
    assert.ok(csv.text.includes('Example Corp'));

    const json = await apiRequest(`/export/${createdReportId}/json`, { authToken: token });
    assert.equal(json.status, 200);
    assert.equal(json.data.companyName, 'Example Corp');
    assert.equal(String(json.data.reportId), String(createdReportId));
  });

  it('14 & 15. Simulates incoming WhatsApp message, sends summary via simulator, and verifies webhook', async () => {
    const sendSim = await apiRequest('/whatsapp/send', {
      method: 'POST',
      authToken: token,
      body: {
        phoneNumber: '+14155552671',
        reportId: createdReportId,
      },
    });
    assert.equal(sendSim.status, 201);
    assert.equal(sendSim.data.record.mode, 'simulator');
    assert.equal(sendSim.data.record.status, 'simulated');

    const simIncoming = await apiRequest('/whatsapp/simulator/message', {
      method: 'POST',
      authToken: token,
      body: {
        phoneNumber: '+14155550199',
        message: 'TestWidget Inc',
      },
    });
    assert.equal(simIncoming.status, 201);
    assert.equal(simIncoming.data.incomingMsg.direction, 'incoming');
    assert.equal(simIncoming.data.outgoingMsg.direction, 'outgoing');
    assert.ok(simIncoming.data.report._id);

    const verifyChallenge = await apiRequest(
      `/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=${encodeURIComponent(env.whatsappVerifyToken)}&hub.challenge=challenge_ok`
    );
    assert.equal(verifyChallenge.status, 200);
    assert.equal(verifyChallenge.text, 'challenge_ok');
  });

  it('17. Allows Vercel origin in CORS preflight and normalizes paths missing /api prefix', async () => {
    const serverRoot = baseUrl.replace(/\/api$/, '');
    const preflight = await fetch(`${serverRoot}/auth/register`, {
      method: 'OPTIONS',
      headers: {
        Origin: 'https://fuelon-nu.vercel.app',
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'Content-Type,Authorization',
      },
    });
    assert.equal(preflight.status, 204);
    assert.equal(
      preflight.headers.get('access-control-allow-origin'),
      'https://fuelon-nu.vercel.app'
    );

    const loginNoApiPrefix = await fetch(`${serverRoot}/auth/login`, {
      method: 'POST',
      headers: {
        Origin: 'https://fuelon-nu.vercel.app',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: 'analyst@companyiq.test', password: 'password123' }),
    });
    assert.equal(loginNoApiPrefix.status, 200);
    assert.equal(
      loginNoApiPrefix.headers.get('access-control-allow-origin'),
      'https://fuelon-nu.vercel.app'
    );
  });
});
