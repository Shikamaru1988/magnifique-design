import type { jsPDF as JsPDF } from 'jspdf';
import type { PublicSettings, SubmittedQuoteReceipt } from '../../../../packages/shared/types.ts';

function formatMad(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} MAD`;
}

function buildLegalFooterLine(brandTitle: string, settings: PublicSettings): string {
  const parts: string[] = [brandTitle];
  if (settings.founderName?.trim()) parts.push(`Dirige par ${settings.founderName.trim()}`);
  if (settings.ice?.trim()) parts.push(`ICE: ${settings.ice.trim()}`);
  if (settings.rc?.trim()) parts.push(settings.rc.trim());
  if (settings.taxId?.trim()) parts.push(`IF: ${settings.taxId.trim()}`);
  if (settings.patente?.trim()) parts.push(`Patente: ${settings.patente.trim()}`);
  if (settings.decennale?.trim()) parts.push(`Decennale: ${settings.decennale.trim()}`);
  return parts.join(' · ');
}

function drawPdfMonogram(doc: JsPDF, x: number, y: number, sizeMm: number): void {
  const s = sizeMm / 64;

  // Architectural elevation corner brackets (#E09250)
  doc.setDrawColor(224, 146, 80);
  doc.setLineWidth(2.5 * s);
  // Top-left
  doc.line(x + 4 * s, y + 18 * s, x + 4 * s, y + 4 * s);
  doc.line(x + 4 * s, y + 4 * s, x + 18 * s, y + 4 * s);
  // Top-right
  doc.line(x + 46 * s, y + 4 * s, x + 60 * s, y + 4 * s);
  doc.line(x + 60 * s, y + 4 * s, x + 60 * s, y + 18 * s);
  // Bottom-right
  doc.line(x + 60 * s, y + 46 * s, x + 60 * s, y + 60 * s);
  doc.line(x + 60 * s, y + 60 * s, x + 46 * s, y + 60 * s);
  // Bottom-left
  doc.line(x + 18 * s, y + 60 * s, x + 4 * s, y + 60 * s);
  doc.line(x + 4 * s, y + 60 * s, x + 4 * s, y + 46 * s);

  // M letterform in crisp off-white (#F2F2F0)
  doc.setFillColor(242, 242, 240);
  doc.lines(
    [
      [0, -34 * s],
      [4.8 * s, 0],
      [4.7 * s, 13.5 * s],
      [4.7 * s, -13.5 * s],
      [4.8 * s, 0],
      [0, 34 * s],
      [-4.5 * s, 0],
      [0, -25.2 * s],
      [-5 * s, 13.4 * s],
      [-5 * s, -13.4 * s],
      [0, 25.2 * s],
    ],
    x + 11 * s,
    y + 49 * s,
    [1, 1],
    'F',
    true
  );

  // D outer arch in bright terracotta (#E09250)
  doc.setFillColor(224, 146, 80);
  doc.lines(
    [
      [6 * s, 0],
      [7.46 * s, 0, 13.5 * s, 7.61 * s, 13.5 * s, 17 * s],
      [0, 9.39 * s, -6.04 * s, 17 * s, -13.5 * s, 17 * s],
      [-6 * s, 0],
    ],
    x + 33.5 * s,
    y + 15 * s,
    [1, 1],
    'F',
    true
  );

  // D inner counter-hole punched in header dark ink (#17181C)
  doc.setFillColor(23, 24, 28);
  doc.lines(
    [
      [1.5 * s, 0],
      [4.97 * s, 0, 9 * s, 5.6 * s, 9 * s, 12.5 * s],
      [0, 6.9 * s, -4.03 * s, 12.5 * s, -9 * s, 12.5 * s],
      [-1.5 * s, 0],
    ],
    x + 38 * s,
    y + 19.5 * s,
    [1, 1],
    'F',
    true
  );
}

export async function generateQuotePdf(
  receipt: SubmittedQuoteReceipt,
  settings: PublicSettings
): Promise<void> {
  const [{ jsPDF }, QRCodeMod] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
  ]);
  const QRCode = QRCodeMod.default ?? QRCodeMod;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const brandTitle = settings.brandName === 'MAGNIFIQUE DESIGNE' ? 'MAGNIFIQUE DESIGN' : settings.brandName;

  // Header band
  doc.setFillColor(23, 24, 28);
  doc.rect(0, 0, pageWidth, 34, 'F');

  drawPdfMonogram(doc, 14, 7.5, 16);
  doc.setDrawColor(60, 64, 74);
  doc.line(32.5, 9, 32.5, 25);

  doc.setTextColor(242, 242, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text(brandTitle, 36, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 210, 200);
  doc.text(settings.taglineFr, 36, 21.5);
  doc.text(`${settings.city} · ${settings.phone} · ${settings.email}`, 36, 27);

  // Reference & QR Code
  const sigParam = receipt.approvedSnapshot
    ? `&sig=${encodeURIComponent(receipt.approvedSnapshot.integrityHash.slice(0, 16))}`
    : '';
  const quoteUrl = `${window.location.origin}/configurateur?quote=${encodeURIComponent(receipt.reference)}&token=${encodeURIComponent(receipt.publicToken)}${sigParam}`;
  const qrDataUrl = await QRCode.toDataURL(quoteUrl, { width: 120, margin: 1 });
  doc.addImage(qrDataUrl, 'PNG', pageWidth - 36, 5, 24, 24);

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

export async function generateReceptionPdf(
  project: import('../../../../packages/shared/types.ts').DiagnosticProject,
  settings: PublicSettings
): Promise<void> {
  const [{ jsPDF }, QRCodeMod] = await Promise.all([
    import('jspdf'),
    import('qrcode'),
  ]);
  const QRCode = QRCodeMod.default ?? QRCodeMod;
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const brandTitle = settings.brandName === 'MAGNIFIQUE DESIGNE' ? 'MAGNIFIQUE DESIGN' : settings.brandName;

  doc.setFillColor(23, 24, 28);
  doc.rect(0, 0, pageWidth, 34, 'F');

  drawPdfMonogram(doc, 14, 7.5, 16);
  doc.setDrawColor(60, 64, 74);
  doc.line(32.5, 9, 32.5, 25);

  doc.setTextColor(242, 242, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(`${brandTitle} — DIAGNOSTIC CHANTIER`, 36, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 210, 200);
  doc.text('Proces-Verbal de Reception & Suivi des Garanties', 36, 21.5);
  doc.text(`${settings.city} · ${settings.phone} · ${settings.email}`, 36, 27);

  const portalUrl = `${window.location.origin}/portal?ref=${encodeURIComponent(project.reference)}&token=${encodeURIComponent(project.publicPortalToken)}`;
  const qrDataUrl = await QRCode.toDataURL(portalUrl, { width: 120, margin: 1 });
  doc.addImage(qrDataUrl, 'PNG', pageWidth - 36, 5, 24, 24);

  doc.setTextColor(23, 24, 28);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`PV DE RECEPTION — ${project.reference}`, 14, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(80, 84, 92);
  doc.text(
    `Devis source: ${project.quoteReference} | Client: ${project.clientName} | Ville: ${project.city} | Surface: ${project.surfaceM2} m2`,
    14,
    53
  );

  const reception = project.reception;
  doc.setDrawColor(220, 216, 208);
  doc.roundedRect(14, 58, pageWidth - 28, 26, 2, 2);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(23, 24, 28);
  doc.text('SYNTHESE RECEPTION & GARANTIE', 18, 65);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  if (reception) {
    doc.text(
      `Date de reception: ${reception.receptionDate} | Avancement: ${project.progressPercent}%`,
      18,
      71
    );
    doc.text(
      `Garantie: ${reception.warrantyMonths} mois (jusqu'au ${reception.warrantyExpiresAt})`,
      18,
      76
    );
    doc.text(
      `Signataires: ${reception.signedByClientName} (MOA) / ${reception.signedByEngineer} (Direction Technique)`,
      18,
      81
    );
  } else {
    doc.text(`Statut: ${project.status} | Avancement constate: ${project.progressPercent}%`, 18, 73);
  }

  let y = 94;
  doc.setFillColor(244, 241, 236);
  doc.rect(14, y, pageWidth - 28, 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('METRE VALIDE PAR LOT', 17, y + 5.5);
  doc.text('QTE', 135, y + 5.5, { align: 'right' });
  doc.text('CONTROLE SITE', pageWidth - 17, y + 5.5, { align: 'right' });

  y += 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  for (const m of project.validatedMetres) {
    if (y > 245) {
      doc.addPage();
      y = 20;
    }
    doc.setTextColor(23, 24, 28);
    doc.text(m.designationFr.slice(0, 60), 17, y);
    doc.text(`${m.quantity} ${m.unit}`, 135, y, { align: 'right' });
    doc.text(m.verifiedOnSite ? 'Verifie sur site' : 'Standard', pageWidth - 17, y, {
      align: 'right',
    });
    doc.setDrawColor(235, 232, 226);
    doc.line(14, y + 3, pageWidth - 14, y + 3);
    y += 9;
  }

  y += 4;
  if (reception && reception.reserves.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 20;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('LISTE DES RESERVES', 14, y);
    y += 7;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    for (const r of reception.reserves) {
      if (y > 265) {
        doc.addPage();
        y = 20;
      }
      doc.text(
        `[${r.status === 'RESOLVED' ? 'LEVEE' : 'OUVERTE'}] (${r.lotId}) ${r.description.slice(0, 75)}`,
        16,
        y
      );
      y += 6.5;
    }
  }

  doc.setFontSize(8);
  doc.setTextColor(110, 114, 122);
  doc.text(buildLegalFooterLine(brandTitle, settings), 14, 284);
  doc.text(
    settings.pdfFooterFr?.trim() ||
      `Document genere depuis Diagnostic Chantier — ${brandTitle}.`,
    14,
    289
  );

  doc.save(`${project.reference}_PV_Reception_Diagnostic_Chantier.pdf`);
}

