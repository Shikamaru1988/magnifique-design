import crypto from 'node:crypto';
import type {
  AdminQuoteRecord,
  DiagnosticMilestone,
  DiagnosticProject,
  PublicLot,
} from '../../../packages/shared/types.ts';

export function computeProjectProgress(milestones: DiagnosticMilestone[]): number {
  if (milestones.length === 0) return 0;
  const sum = milestones.reduce((acc, m) => acc + m.progressPercent, 0);
  return Math.round(sum / milestones.length);
}

export function buildDiagnosticProjectFromQuote(
  quote: AdminQuoteRecord,
  projectSeq: number,
  lotsCatalog: PublicLot[]
): DiagnosticProject {
  const year = new Date().getFullYear();
  const reference = `DC-${year}-${String(projectSeq).padStart(4, '0')}`;
  const now = new Date();
  const lotsMap = new Map(lotsCatalog.map((l) => [l.id, l]));

  const validatedMetres = quote.estimate.lines.map((line) => ({
    lineId: line.lineId,
    lotId: line.lotId,
    designationFr: line.designationFr,
    designationAr: line.designationAr,
    quantity: line.quantity,
    unit: line.unit,
    supplyMode: line.supplyMode,
    verifiedOnSite: false,
  }));

  const milestones: DiagnosticMilestone[] = quote.estimate.lines.map((line, idx) => {
    const lotMeta = lotsMap.get(line.lotId);
    const start = new Date(now.getTime() + idx * 7 * 86_400_000);
    const end = new Date(start.getTime() + 14 * 86_400_000);
    return {
      id: `ms_${crypto.randomUUID().slice(0, 10)}`,
      lotId: line.lotId,
      titleFr: lotMeta?.nameFr ?? line.designationFr,
      titleAr: lotMeta?.nameAr ?? line.designationAr,
      plannedStart: start.toISOString().slice(0, 10),
      plannedEnd: end.toISOString().slice(0, 10),
      progressPercent: 0,
      status: idx === 0 ? 'IN_PROGRESS' : 'PENDING',
      checklist: [
        'Vérification du support',
        'Validation du métré sur place',
        'Contrôle de mise en œuvre',
      ],
    };
  });

  return {
    id: `prj_${crypto.randomUUID().slice(0, 12)}`,
    reference,
    publicPortalToken: crypto.randomBytes(18).toString('hex'),
    quoteId: quote.id,
    quoteReference: quote.reference,
    name: `${quote.project.buildingType} — ${quote.project.city}`,
    clientName: quote.clientName,
    clientEmail: quote.clientEmail,
    clientPhone: quote.clientPhone,
    clientCompany: quote.clientCompany,
    city: quote.project.city,
    buildingType: quote.project.buildingType,
    surfaceM2: quote.project.surfaceM2,
    status: 'ACTIVE',
    progressPercent: computeProjectProgress(milestones),
    validatedMetres,
    milestones,
    logs: [],
    checkpoints: [],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
}
