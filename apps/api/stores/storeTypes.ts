import {
  DEFAULT_PUBLIC_SETTINGS,
  LOTS_SEED,
  MATERIALS_SEED,
  PARTNERS_SEED,
  REALIZATIONS_SEED,
} from '../../../packages/shared/catalogData.ts';
import type {
  AdminQuoteRecord,
  AuditLogRecord,
  ContactLeadRecord,
  DiagnosticProject,
  DocumentBatchJob,
  MaterialReference,
  OuvrageRecord,
  PartnerSupplier,
  PublicLot,
  PublicRealization,
  PublicSettings,
  StoredDocumentRecord,
} from '../../../packages/shared/types.ts';
import { OUVRAGES_SEED } from '../services/pricingCatalog.ts';

export interface StoredDraft {
  token: string;
  email?: string;
  step: number;
  project: unknown;
  selectedLotIds: string[];
  lotValues: Record<string, Record<string, string | number | boolean>>;
  updatedAt: string;
}

export interface NewsletterSubscriber {
  id: string;
  email: string;
  locale: 'fr' | 'ar';
  createdAt: string;
}

export interface StoreState {
  quoteSeq: number;
  projectSeq: number;
  lots: PublicLot[];
  ouvrages: OuvrageRecord[];
  realizations: PublicRealization[];
  materials: MaterialReference[];
  partners: PartnerSupplier[];
  settings: PublicSettings;
  quotes: AdminQuoteRecord[];
  drafts: StoredDraft[];
  contacts: ContactLeadRecord[];
  newsletter: NewsletterSubscriber[];
  auditLogs: AuditLogRecord[];
  documents: StoredDocumentRecord[];
  documentJobs: DocumentBatchJob[];
  projects: DiagnosticProject[];
}

export function createInitialStoreState(): StoreState {
  return {
    quoteSeq: 0,
    projectSeq: 0,
    lots: structuredClone(LOTS_SEED),
    ouvrages: structuredClone(OUVRAGES_SEED),
    realizations: structuredClone(REALIZATIONS_SEED),
    materials: structuredClone(MATERIALS_SEED),
    partners: structuredClone(PARTNERS_SEED),
    settings: structuredClone(DEFAULT_PUBLIC_SETTINGS),
    quotes: [],
    drafts: [],
    contacts: [],
    newsletter: [],
    auditLogs: [],
    documents: [],
    documentJobs: [],
    projects: [],
  };
}

