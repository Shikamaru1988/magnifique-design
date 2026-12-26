import type { PublicSettings, SubmittedQuoteReceipt } from '../../../../../packages/shared/types.ts';
import { buildLegalFooterLine, drawPdfHeaderBand, formatMad } from './pdfPrimitives.ts';

export async function generateQuotePdf(
  receipt: SubmittedQuoteReceipt,
  settings: PublicSettings
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const brandTitle = settings.brandName === 'MAGNIFIQUE DESIGNE' ? 'MAGNIFIQUE DESIGN' : settings.brandName;
  const sigParam = receipt.approvedSnapshot
    ? `&sig=${encodeURIComponent(receipt.approvedSnapshot.integrityHash.slice(0, 16))}`
    : '';
  const quoteUrl = `${window.location.origin}/configurateur?quote=${encodeURIComponent(receipt.reference)}&token=${encodeURIComponent(receipt.publicToken)}${sigParam}`;

  const pageWidth = await drawPdfHeaderBand(doc, {
    title: brandTitle,
    titleSize: 16,
    subtitle: settings.taglineFr,
    contactLine: `${settings.city} · ${settings.phone} · ${settings.email}`,
    qrUrl: quoteUrl,
  });

  // Title & Metadata
  const isAmendment = receipt.quoteKind === 'amendment';
  const validityDays = receipt.validityDays ?? receipt.estimate.validityDays ?? 30;
  const validUntilDate = receipt.validUntil
    ? new Date(receipt.validUntil).toLocaleDateString('fr-MA')
    : `${validityDays} jours`;
  const kindTitle = isAmendment
    ? `AVENANT ESTIMATIF — ${receipt.reference}${receipt.parentQuoteRef ? ` (ref. ${receipt.parentQuoteRef})` : ''}`
    : `DEVIS ESTIMATIF — ${receipt.reference}`;

  doc.setTextColor(23, 24, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(isAmendment ? 11.5 : 13);
  doc.text(kindTitle, 14, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(80, 84, 92);
  doc.text(
    `Date: ${new Date(receipt.createdAt).toLocaleDateString('fr-MA')}  |  Validite: ${validUntilDate} (${validityDays}j)  |  Niveau: ${receipt.tier} (${receipt.estimate.reviewHours}h)  |  Mode: ${receipt.project.supplyMode === 'LABOR_ONLY' ? "Main-d'oeuvre (0,55)" : 'Fourniture & Pose'}`,
    14,
    53
  );

  // Client & Project Box
  doc.setDrawColor(220, 216, 208);
  doc.roundedRect(14, 58, pageWidth - 28, 28, 2, 2);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(23, 24, 28);
  doc.text('MAITRE D’OUVRAGE / CLIENT', 18, 65);
  doc.text('PROJET & CHANTIER', 110, 65);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(receipt.clientName, 18, 71);
  doc.text(`${receipt.clientRole}${receipt.clientCompany ? ` · ${receipt.clientCompany}` : ''}`, 18, 76);
  doc.text(`${receipt.clientPhone} · ${receipt.clientEmail}`, 18, 81);

  doc.text(`${receipt.project.buildingType} (${receipt.project.projectNature})`, 110, 71);
  doc.text(`Ville: ${receipt.project.city} · Surface: ${receipt.project.surfaceM2} m²`, 110, 76);
  doc.text(`Niveaux: ${receipt.project.floors} · Batiments: ${receipt.project.buildings}`, 110, 81);

  // Table header
  let y = 96;
  doc.setFillColor(244, 241, 236);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(23, 24, 28);
  doc.text('LOT DE FINITION', 17, y + 5.5);
  doc.text('QTE', 110, y + 5.5, { align: 'right' });
  doc.text('UNITE', 124, y + 5.5);
  doc.text('ESTIMATIF HT (MIN - MAX)', pageWidth - 17, y + 5.5, { align: 'right' });

  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  for (const line of receipt.estimate.lines) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    const rangeText =
      line.publicEstimateStatus === 'to_calculate'
        ? 'Sur etude technique'
        : `${formatMad(line.publicEstimateMin)} - ${formatMad(line.publicEstimateMax)}`;

    doc.setTextColor(23, 24, 28);
    doc.text(line.designationFr.slice(0, 50), 17, y);
    const qtyCell =
      line.wasteFactorPercent && line.estimatedWithWasteQuantity
        ? `${line.quantity} (${line.estimatedWithWasteQuantity}*)`
        : String(line.quantity);
    doc.text(qtyCell, 114, y, { align: 'right' });
    doc.text(line.unit, 124, y);
    doc.text(rangeText, pageWidth - 17, y, { align: 'right' });

    doc.setDrawColor(235, 232, 226);
    doc.line(14, y + 3, pageWidth - 14, y + 3);
    y += 9;
  }

  // Totals block
  y += 4;
  if (y > 245) {
    doc.addPage();
    y = 20;
  }
  doc.setDrawColor(156, 91, 37);
  doc.roundedRect(96, y, pageWidth - 110, settings.showEurEstimate === true ? 34 : 28, 2, 2);

  doc.setFont('helvetica', 'normal');
  const snapshot = receipt.approvedSnapshot;
  const effectiveTvaRate = snapshot?.tvaRatePercent ?? settings.tvaRatePercent ?? 20;

  doc.setFontSize(9);
  doc.text('Sous-total HT:', 100, y + 7);
  doc.text(
    snapshot
      ? formatMad(snapshot.subtotalHt)
      : `${formatMad(receipt.estimate.publicMinHt)} - ${formatMad(receipt.estimate.publicMaxHt)}`,
    pageWidth - 18,
    y + 7,
    { align: 'right' }
  );

  doc.text(`TVA (${effectiveTvaRate}%):`, 100, y + 14);
  doc.text(
    snapshot
      ? formatMad(snapshot.tva)
      : `${formatMad(receipt.estimate.tvaMin)} - ${formatMad(receipt.estimate.tvaMax)}`,
    pageWidth - 18,
    y + 14,
    { align: 'right' }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(snapshot ? 'TOTAL TTC APPROUVE:' : 'TOTAL TTC ESTIME:', 100, y + 22);
  doc.text(
    snapshot
      ? formatMad(snapshot.totalTtc)
      : `${formatMad(receipt.estimate.totalMinTtc)} - ${formatMad(receipt.estimate.totalMaxTtc)}`,
    pageWidth - 18,
    y + 22,
    { align: 'right' }
  );

  if (settings.showEurEstimate === true) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(92, 96, 107);
    doc.text(
      `Equivalent indicatif: ${receipt.estimate.eurMinTtc.toLocaleString('fr-FR')} - ${receipt.estimate.eurMaxTtc.toLocaleString('fr-FR')} EUR`,
      pageWidth - 18,
      y + 29,
      { align: 'right' }
    );
  }

  if (
    receipt.estimate.estimatedDurationWeeksMin &&
    receipt.estimate.estimatedDurationWeeksMax
  ) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 24, 28);
    doc.text('DUREE INDICATIVE DE CHANTIER', 14, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(
      `${receipt.estimate.estimatedDurationWeeksMin} a ${receipt.estimate.estimatedDurationWeeksMax} semaines`,
      14,
      y + 13
    );
    doc.setFontSize(7.5);
    doc.setTextColor(92, 96, 107);
    const wrappedNote = doc.splitTextToSize(
      'Estimation basee sur les lots et quantites declares (hors approvisionnement specifique). *Qte estimee avec chute.',
      76
    );
    doc.text(wrappedNote, 14, y + 19);
  }

  let infoY = y + 39;
  if (receipt.estimate.retentionPercent && receipt.estimate.retentionPercent > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(23, 24, 28);
    doc.text(
      `Retenue de garantie indicative (${receipt.estimate.retentionPercent}%): ${formatMad(receipt.estimate.retentionMinMad ?? 0)} - ${formatMad(receipt.estimate.retentionMaxMad ?? 0)} (bloquee jusqu'au PV de reception definitive)`,
      14,
      infoY
    );
    infoY += 6;
  }
  if (receipt.estimate.exposureWarningFr) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(120, 72, 24);
    const expLines = doc.splitTextToSize(`Avertissement exposition: ${receipt.estimate.exposureWarningFr}`, pageWidth - 28);
    doc.text(expLines, 14, infoY);
  }

  // Legal Footer
  doc.setFontSize(8);
  const legalSettings: PublicSettings = snapshot
    ? {
        ...settings,
        brandName: snapshot.legalMentions.brandTitle,
        founderName: snapshot.legalMentions.founderName ?? settings.founderName,
        ice: snapshot.legalMentions.ice ?? '',
        rc: snapshot.legalMentions.rc ?? '',
        taxId: snapshot.legalMentions.taxId ?? '',
        patente: snapshot.legalMentions.patente ?? '',
        decennale: snapshot.legalMentions.decennale ?? '',
        pdfFooterFr: snapshot.legalMentions.pdfFooterFr ?? '',
      }
    : settings;

  doc.setTextColor(110, 114, 122);
  doc.text(buildLegalFooterLine(legalSettings.brandName || brandTitle, legalSettings), 14, 284);
  doc.text(
    snapshot
      ? `Version approuvee (${snapshot.approvedAt.slice(0, 10)}) · Integrite SHA-256: ${snapshot.integrityHash.slice(0, 16)}`
      : settings.pdfFooterFr?.trim() ||
          'Estimation pre-audit avant metre / CPS — document non contractuel avant validation Diagnostic Chantier.',
    14,
    289
  );

  doc.save(`${receipt.reference}_Magnifique_Design.pdf`);
}
