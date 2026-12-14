import PDFDocument from 'pdfkit';

const NAVY = '#0f1c36';
const SLATE = '#334155';
const MUTED = '#64748b';
const BORDER = '#cbd5e1';

const drawSectionHeader = (doc, title) => {
  doc.moveDown(0.8);
  if (doc.y > 700) doc.addPage();
  doc.fontSize(13).fillColor(NAVY).font('Helvetica-Bold').text(title);
  doc
    .moveTo(doc.page.margins.left, doc.y + 2)
    .lineTo(doc.page.width - doc.page.margins.right, doc.y + 2)
    .strokeColor(BORDER)
    .lineWidth(1)
    .stroke();
  doc.moveDown(0.5);
};

const drawField = (doc, label, fieldObj) => {
  const value = fieldObj?.value || (fieldObj?.items?.length ? fieldObj.items.join(', ') : 'Not publicly found');
  const confidence = fieldObj?.confidence || 'Not Found';
  const sourceUrl = fieldObj?.sourceUrl ? ` (${fieldObj.sourceUrl})` : '';

  doc.fontSize(9.5).fillColor(NAVY).font('Helvetica-Bold').text(`${label}: `, { continued: true });
  doc
    .fillColor(SLATE)
    .font('Helvetica')
    .text(`${value} `, { continued: true });
  doc.fillColor(MUTED).fontSize(8.5).text(`[${confidence}]${sourceUrl}`);
  doc.moveDown(0.2);
};

export const generateReportPdfBuffer = (report) =>
  new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 46, size: 'A4' });
      const chunks = [];

      doc.on('data', (chunk) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      // Header Banner
      doc.rect(0, 0, doc.page.width, 88).fill(NAVY);
      doc
        .fillColor('#ffffff')
        .fontSize(18)
        .font('Helvetica-Bold')
        .text(`CompanyIQ Intelligence Report: ${report.companyName}`, 46, 26);
      doc
        .fontSize(9.5)
        .font('Helvetica')
        .fillColor('#cbd5e1')
        .text(
          `Report ID: ${report._id} | Generated: ${new Date(report.createdAt).toLocaleString()} | Mode: ${report.mode?.toUpperCase() || 'LIVE'}`,
          46,
          54
        );

      doc.y = 104;

      if (report.mode === 'demo' && report.modeNotice) {
        doc
          .fontSize(9)
          .fillColor('#92400e')
          .font('Helvetica-Bold')
          .text(`Notice: ${report.modeNotice}`);
        doc.moveDown(0.5);
      }

      // Classification
      drawSectionHeader(doc, '1. B2B / B2C Classification');
      doc
        .fontSize(10.5)
        .fillColor(NAVY)
        .font('Helvetica-Bold')
        .text(
          `Classification: ${report.classification?.category || 'Unknown'} (Confidence: ${report.classification?.confidence || 'Insufficient Evidence'})`
        );
      if (report.classification?.explanation) {
        doc.fontSize(9.5).fillColor(SLATE).font('Helvetica').text(report.classification.explanation);
      }
      if (report.classification?.evidence?.length) {
        doc.moveDown(0.3);
        report.classification.evidence.forEach((ev) => {
          doc
            .fontSize(9)
            .fillColor(SLATE)
            .text(`• [${ev.type} | ${ev.confidence}] ${ev.indicator} (${ev.sourceUrl || 'No URL'})`);
        });
      }

      // Company Profile
      drawSectionHeader(doc, '2. Company Profile & Intelligence');
      const ov = report.companyProfile?.overview || {};
      const intel = report.companyProfile?.intelligence || {};
      drawField(doc, 'Company Name', ov.companyName);
      drawField(doc, 'Official Website', ov.officialWebsite);
      drawField(doc, 'Industry', ov.industry);
      drawField(doc, 'Description', ov.description);
      drawField(doc, 'Founded Year', ov.foundedYear);
      drawField(doc, 'Headquarters', ov.headquarters);
      drawField(doc, 'Operating Locations', ov.operatingLocations);
      drawField(doc, 'Employee Size', ov.employeeSize);
      drawField(doc, 'Business Model', ov.businessModel);
      drawField(doc, 'Products & Services', ov.productsAndServices);
      drawField(doc, 'Target Audience', intel.targetAudience);
      drawField(doc, 'Customer Segments', intel.primaryCustomerSegments);
      drawField(doc, 'Revenue Model', intel.revenueModel);
      drawField(doc, 'Pricing Model', intel.pricingModel);
      drawField(doc, 'Market Positioning', intel.marketPositioning);

      // Competitors
      drawSectionHeader(doc, '3. Competitor Analysis');
      if (report.competitors?.length) {
        report.competitors.forEach((c, idx) => {
          doc
            .fontSize(10)
            .fillColor(NAVY)
            .font('Helvetica-Bold')
            .text(`${idx + 1}. ${c.name} [${c.confidence}] — ${c.website}`);
          doc
            .fontSize(9)
            .fillColor(SLATE)
            .font('Helvetica')
            .text(`Products: ${c.mainProductsServices}`);
          if (c.similarities) doc.text(`Similarities: ${c.similarities}`);
          if (c.differences) doc.text(`Differences: ${c.differences}`);
          if (c.rationale) doc.text(`Why Competitor: ${c.rationale}`);
          if (c.sourceUrls?.length) doc.fillColor(MUTED).text(`Sources: ${c.sourceUrls.join(', ')}`);
          doc.moveDown(0.4);
        });
      } else {
        doc.fontSize(9.5).fillColor(MUTED).text('No verified competitors retrieved.');
      }

      // Decision Makers
      drawSectionHeader(doc, '4. Decision-Makers & Public Contacts');
      if (report.decisionMakers?.length) {
        report.decisionMakers.forEach((dm) => {
          doc
            .fontSize(9.5)
            .fillColor(NAVY)
            .font('Helvetica-Bold')
            .text(`${dm.fullName} — ${dm.designation} [${dm.confidence}]`);
          doc
            .fontSize(9)
            .fillColor(SLATE)
            .font('Helvetica')
            .text(`Public Contact: ${dm.publicContact} | Source: ${dm.sourceUrl || 'Not publicly found'}`);
          doc.moveDown(0.25);
        });
      } else {
        doc.fontSize(9.5).fillColor(MUTED).text('Not publicly found in retrieved sources.');
      }

      // Recent News
      drawSectionHeader(doc, '5. Recent Company News');
      if (report.recentNews?.length) {
        report.recentNews.forEach((news) => {
          doc
            .fontSize(9.5)
            .fillColor(NAVY)
            .font('Helvetica-Bold')
            .text(`• ${news.headline}`);
          doc
            .fontSize(8.5)
            .fillColor(MUTED)
            .font('Helvetica')
            .text(
              `Publisher: ${news.publisher} | Published: ${news.publicationDate} | Event Date: ${news.eventDate}`
            );
          if (news.summary) doc.fontSize(9).fillColor(SLATE).text(news.summary);
          doc.fontSize(8.5).fillColor(MUTED).text(`URL: ${news.articleUrl}`);
          doc.moveDown(0.3);
        });
      } else {
        doc.fontSize(9.5).fillColor(MUTED).text('No recent news articles retrieved.');
      }

      // Meeting Preparation
      drawSectionHeader(doc, '6. AI Meeting Preparation');
      const prep = report.meetingPreparation || {};
      if (prep.discoveryQuestions?.length) {
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Discovery Questions:');
        prep.discoveryQuestions.forEach((q, idx) => {
          doc.fontSize(9).fillColor(SLATE).font('Helvetica').text(`${idx + 1}. ${q.question}`);
        });
        doc.moveDown(0.4);
      }

      if (prep.likelyObjections?.length) {
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Predicted Objections & Responses:');
        prep.likelyObjections.forEach((o, idx) => {
          doc
            .fontSize(9)
            .fillColor(NAVY)
            .font('Helvetica-Bold')
            .text(`${idx + 1}. Objection: "${o.objection}"`);
          doc
            .fontSize(9)
            .fillColor(SLATE)
            .font('Helvetica')
            .text(`Suggested Response: ${o.suggestedResponse}`);
          doc.moveDown(0.2);
        });
      }

      if (prep.meetingStrategy?.suggestedOpening) {
        doc.moveDown(0.3);
        doc.fontSize(10).fillColor(NAVY).font('Helvetica-Bold').text('Meeting Strategy:');
        doc
          .fontSize(9)
          .fillColor(SLATE)
          .font('Helvetica')
          .text(`Opening: ${prep.meetingStrategy.suggestedOpening}`)
          .text(`Value Proposition: ${prep.meetingStrategy.valueProposition}`)
          .text(`Next Step: ${prep.meetingStrategy.suggestedNextStep}`);
      }

      // Source References
      drawSectionHeader(doc, '7. Verified Source References');
      if (report.sources?.length) {
        report.sources.forEach((s) => {
          doc
            .fontSize(8.5)
            .fillColor(SLATE)
            .font('Helvetica')
            .text(`[${s.sourceId}] ${s.title} — ${s.url}`);
        });
      } else {
        doc.fontSize(9).fillColor(MUTED).text('No external sources recorded.');
      }

      doc.end();
    } catch (error) {
      reject(error);
    }
  });
