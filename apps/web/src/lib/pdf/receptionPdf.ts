import type { DiagnosticProject, PublicSettings } from '../../../../../packages/shared/types.ts';
import { buildLegalFooterLine, drawPdfHeaderBand } from './pdfPrimitives.ts';

export async function generateReceptionPdf(
  project: DiagnosticProject,
  settings: PublicSettings
): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const brandTitle = settings.brandName === 'MAGNIFIQUE DESIGNE' ? 'MAGNIFIQUE DESIGN' : settings.brandName;
  const portalUrl = `${window.location.origin}/portal?ref=${encodeURIComponent(project.reference)}&token=${encodeURIComponent(project.publicPortalToken)}`;

  const pageWidth = await drawPdfHeaderBand(doc, {
    title: `${brandTitle} — DIAGNOSTIC CHANTIER`,
    titleSize: 14,
    subtitle: 'Proces-Verbal de Reception & Suivi des Garanties',
    contactLine: `${settings.city} · ${settings.phone} · ${settings.email}`,
    qrUrl: portalUrl,
  });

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
