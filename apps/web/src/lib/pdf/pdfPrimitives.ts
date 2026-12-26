import type { jsPDF as JsPDF } from 'jspdf';
import type { PublicSettings } from '../../../../../packages/shared/types.ts';

export function formatMad(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} MAD`;
}

export function buildLegalFooterLine(brandTitle: string, settings: PublicSettings): string {
  const parts: string[] = [brandTitle];
  if (settings.founderName?.trim()) parts.push(`Dirige par ${settings.founderName.trim()}`);
  if (settings.ice?.trim()) parts.push(`ICE: ${settings.ice.trim()}`);
  if (settings.rc?.trim()) parts.push(settings.rc.trim());
  if (settings.taxId?.trim()) parts.push(`IF: ${settings.taxId.trim()}`);
  if (settings.patente?.trim()) parts.push(`Patente: ${settings.patente.trim()}`);
  if (settings.decennale?.trim()) parts.push(`Decennale: ${settings.decennale.trim()}`);
  return parts.join(' · ');
}

export function drawPdfMonogram(doc: JsPDF, x: number, y: number, sizeMm: number): void {
  const s = sizeMm / 64;

  // Architectural elevation corner brackets (#E09250)
  doc.setDrawColor(224, 146, 80);
  doc.setLineWidth(2.5 * s);
  doc.line(x + 4 * s, y + 18 * s, x + 4 * s, y + 4 * s);
  doc.line(x + 4 * s, y + 4 * s, x + 18 * s, y + 4 * s);
  doc.line(x + 46 * s, y + 4 * s, x + 60 * s, y + 4 * s);
  doc.line(x + 60 * s, y + 4 * s, x + 60 * s, y + 18 * s);
  doc.line(x + 60 * s, y + 46 * s, x + 60 * s, y + 60 * s);
  doc.line(x + 60 * s, y + 60 * s, x + 46 * s, y + 60 * s);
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

export async function drawPdfHeaderBand(
  doc: JsPDF,
  opts: {
    title: string;
    titleSize?: number;
    subtitle: string;
    contactLine: string;
    qrUrl: string;
  }
): Promise<number> {
  const QRCodeMod = await import('qrcode');
  const QRCode = QRCodeMod.default ?? QRCodeMod;
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(23, 24, 28);
  doc.rect(0, 0, pageWidth, 34, 'F');

  drawPdfMonogram(doc, 14, 7.5, 16);
  doc.setDrawColor(60, 64, 74);
  doc.line(32.5, 9, 32.5, 25);

  doc.setTextColor(242, 242, 240);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(opts.titleSize ?? 16);
  doc.text(opts.title, 36, 15);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(215, 210, 200);
  doc.text(opts.subtitle, 36, 21.5);
  doc.text(opts.contactLine, 36, 27);

  const qrDataUrl = await QRCode.toDataURL(opts.qrUrl, { width: 120, margin: 1 });
  doc.addImage(qrDataUrl, 'PNG', pageWidth - 36, 5, 24, 24);
  return pageWidth;
}
