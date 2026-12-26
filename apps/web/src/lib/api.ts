import type {
  AdminQuoteRecord,
  AuditLogRecord,
  CheckpointStatus,
  ClientRole,
  ContactLeadRecord,
  DiagnosticProject,
  DiagnosticProjectStatus,
  DocumentExtractionResult,
  DocumentParseStatus,
  DocumentType,
  LotSlug,
  MaterialReference,
  MaterialVisaRecord,
  MilestoneStatus,
  OuvrageRecord,
  PartnerSupplier,
  ProjectClassificationInput,
  PublicDocumentRecord,
  PublicEstimateResult,
  PublicLot,
  PublicRealization,
  PublicSettings,
  QuoteKind,
  QuotePath,
  ReserveStatus,
  SelectedLotInput,
  SiteReserveItem,
  SiteTrackingStepRecord,
  StaffRole,
  SubmittedQuoteReceipt,
} from '../../../../packages/shared/types.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly serverMessage?: string;

  constructor(code: string, status: number, serverMessage?: string) {
    super(code);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.serverMessage = serverMessage;
  }
}

async function apiRequest<T>(
  url: string,
  options?: {
    method?: string;
    body?: unknown;
    token?: string;
  }
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options?.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(url, {
    method: options?.method ?? 'GET',
    headers,
    credentials: 'same-origin',
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    let errorCode = `HTTP_${response.status}`;
    let serverMessage: string | undefined;
    try {
      const payload = (await response.json()) as { error?: string; message?: string };
      if (payload.error) {
        errorCode = payload.error;
      }
      if (payload.message) {
        serverMessage = payload.message;
      }
    } catch {
      // Ignore parse failure on error body
    }
    throw new ApiError(errorCode, response.status, serverMessage);
  }

  return (await response.json()) as T;
}

export const api = {
  getLots: () => apiRequest<{ lots: PublicLot[] }>('/api/v1/lots'),
  getLotBySlug: (slug: string) => apiRequest<{ lot: PublicLot }>(`/api/v1/lots/${encodeURIComponent(slug)}`),
  getRealizations: (params?: { market?: string; city?: string; lot?: string }) => {
    const query = new URLSearchParams();
    if (params?.market && params.market !== 'ALL') query.set('market', params.market);
    if (params?.city && params.city !== 'ALL') query.set('city', params.city);
    if (params?.lot && params.lot !== 'ALL') query.set('lot', params.lot);
    const qs = query.toString();
    return apiRequest<{ realizations: PublicRealization[] }>(`/api/v1/realizations${qs ? `?${qs}` : ''}`);
  },
  getPublicSettings: () => apiRequest<{ settings: PublicSettings }>('/api/v1/settings/public'),
  getMaterials: (category?: string) => {
    const qs = category && category !== 'ALL' ? `?category=${encodeURIComponent(category)}` : '';
    return apiRequest<{ materials: MaterialReference[] }>(`/api/v1/materials${qs}`);
  },
  getMaterialBySlug: (slug: string) =>
    apiRequest<{ material: MaterialReference }>(`/api/v1/materials/${encodeURIComponent(slug)}`),
  getPartners: () => apiRequest<{ partners: PartnerSupplier[] }>('/api/v1/partners'),
  computeEstimate: (payload: {
    path?: QuotePath;
    project: ProjectClassificationInput;
    lots: SelectedLotInput[];
  }) =>
    apiRequest<{ estimate: PublicEstimateResult }>('/api/v1/quotes/estimate', {
      method: 'POST',
      body: payload,
    }),
  saveDraft: (payload: {
    token?: string;
    email?: string;
    step: number;
    project: ProjectClassificationInput;
    selectedLotIds: LotSlug[];
    lotValues: Record<string, Record<string, string | number | boolean>>;
  }) =>
    apiRequest<{ token: string; updatedAt: string }>('/api/v1/quotes/draft', {
      method: 'POST',
      body: payload,
    }),
  loadDraft: (token: string) =>
    apiRequest<{
      draft: {
        token: string;
        step: number;
        project: ProjectClassificationInput;
        selectedLotIds: LotSlug[];
        lotValues: Record<string, Record<string, string | number | boolean>>;
      };
    }>(`/api/v1/quotes/draft/${encodeURIComponent(token)}`),
  submitQuote: (payload: {
    path: QuotePath;
    quoteKind?: QuoteKind;
    parentQuoteRef?: string;
    validityDays?: number;
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    clientCompany?: string;
    clientRole: ClientRole;
    project: ProjectClassificationInput;
    lots: SelectedLotInput[];
    draftToken?: string;
    documentBatchId?: string;
  }) =>
    apiRequest<{ receipt: SubmittedQuoteReceipt }>('/api/v1/quotes', {
      method: 'POST',
      body: payload,
    }),
  getPublicQuote: (reference: string, token: string) =>
    apiRequest<{ receipt: SubmittedQuoteReceipt }>(
      `/api/v1/quotes/public/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`
    ),
  uploadDocuments: async (items: Array<{ file: File; docType: DocumentType }>) => {
    const formData = new FormData();
    formData.append('docTypes', JSON.stringify(items.map((i) => i.docType)));
    for (const item of items) {
      formData.append('files', item.file);
    }
    const response = await fetch('/api/v1/documents/upload', {
      method: 'POST',
      body: formData,
    });
    if (!response.ok) {
      let code = `HTTP_${response.status}`;
      try {
        const body = (await response.json()) as { error?: string };
        if (body.error) code = body.error;
      } catch {
        // Ignore
      }
      throw new Error(code);
    }
    return (await response.json()) as {
      batchId: string;
      jobId: string;
      accessToken: string;
      status: DocumentParseStatus;
      documents: PublicDocumentRecord[];
    };
  },
  getDocumentBatchStatus: (batchId: string, token: string) =>
    apiRequest<{
      batchId: string;
      jobId: string;
      status: DocumentParseStatus;
      documents: PublicDocumentRecord[];
      extraction?: DocumentExtractionResult;
      error?: string;
      updatedAt: string;
    }>(`/api/v1/documents/batch/${encodeURIComponent(batchId)}/status?token=${encodeURIComponent(token)}`),
  submitContact: (payload: {
    name: string;
    email: string;
    phone: string;
    company?: string;
    role: string;
    city: string;
    message: string;
  }) =>
    apiRequest<{ id: string; createdAt: string }>('/api/v1/contact', {
      method: 'POST',
      body: payload,
    }),
  subscribeNewsletter: (payload: { email: string; locale: 'fr' | 'ar' }) =>
    apiRequest<{ id: string }>('/api/v1/newsletter', {
      method: 'POST',
      body: payload,
    }),

  // Admin endpoints (in-memory Firebase ID Token OR HttpOnly passcode session cookie)
  adminPasscodeLogin: (passcode: string) =>
    apiRequest<{
      ok: boolean;
      auth: {
        uid: string;
        email: string;
        emailVerified: boolean;
        role: StaffRole;
        staffRole: StaffRole;
        authMethod: 'passcode';
      };
    }>('/api/v1/admin/auth/passcode', {
      method: 'POST',
      body: { passcode },
    }),
  adminLogout: () =>
    apiRequest<{ ok: boolean }>('/api/v1/admin/auth/logout', { method: 'POST' }),
  adminMe: (token?: string) =>
    apiRequest<{
      auth: {
        uid: string;
        email: string;
        role: StaffRole;
        authMethod?: 'firebase' | 'passcode';
      };
    }>('/api/v1/admin/me', { token }),
  adminQuotes: (token: string) =>
    apiRequest<{ quotes: AdminQuoteRecord[] }>('/api/v1/admin/quotes', { token }),
  adminUpdateQuote: (
    token: string,
    id: string,
    patch: {
      status?: string;
      internalNotes?: string;
      commercialAdjustmentPercent?: number;
      quoteKind?: QuoteKind;
      parentQuoteRef?: string;
      validityDays?: number;
    }
  ) =>
    apiRequest<{ quote: AdminQuoteRecord }>(`/api/v1/admin/quotes/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
      token,
    }),
  adminContacts: (token: string) =>
    apiRequest<{ contacts: ContactLeadRecord[] }>('/api/v1/admin/contacts', { token }),
  adminCatalog: (token: string) =>
    apiRequest<{ lots: PublicLot[]; ouvrages: OuvrageRecord[] }>('/api/v1/admin/catalog', { token }),
  adminUpdateLot: (
    token: string,
    id: string,
    patch: Partial<PublicLot>
  ) =>
    apiRequest<{ lot: PublicLot }>(`/api/v1/admin/lots/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
      token,
    }),
  adminUpdateOuvrage: (
    token: string,
    id: string,
    patch: Partial<OuvrageRecord>
  ) =>
    apiRequest<{ ouvrage: OuvrageRecord }>(`/api/v1/admin/ouvrages/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: patch,
      token,
    }),
  adminRealizations: (token: string) =>
    apiRequest<{ realizations: PublicRealization[] }>('/api/v1/admin/realizations', { token }),
  adminSaveRealization: (token: string, payload: Omit<PublicRealization, 'id'> & { id?: string }) =>
    apiRequest<{ realization: PublicRealization }>('/api/v1/admin/realizations', {
      method: 'POST',
      body: payload,
      token,
    }),
  adminDeleteRealization: (token: string, id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/admin/realizations/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),
  adminUpdateSettings: (token: string, patch: Partial<PublicSettings>) =>
    apiRequest<{ settings: PublicSettings }>('/api/v1/admin/settings', {
      method: 'PATCH',
      body: patch,
      token,
    }),
  adminAuditLogs: (token: string) =>
    apiRequest<{ logs: AuditLogRecord[] }>('/api/v1/admin/audit-log', { token }),
  adminMaterials: (token: string) =>
    apiRequest<{ materials: MaterialReference[] }>('/api/v1/admin/materials', { token }),
  adminSaveMaterial: (
    token: string,
    payload: Omit<MaterialReference, 'id'> & { id?: string }
  ) =>
    apiRequest<{ material: MaterialReference }>('/api/v1/admin/materials', {
      method: 'POST',
      body: payload,
      token,
    }),
  adminDeleteMaterial: (token: string, id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/admin/materials/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),
  adminPartners: (token: string) =>
    apiRequest<{ partners: PartnerSupplier[] }>('/api/v1/admin/partners', { token }),
  adminSavePartner: (
    token: string,
    payload: Omit<PartnerSupplier, 'id'> & { id?: string }
  ) =>
    apiRequest<{ partner: PartnerSupplier }>('/api/v1/admin/partners', {
      method: 'POST',
      body: payload,
      token,
    }),
  adminDeletePartner: (token: string, id: string) =>
    apiRequest<{ deleted: boolean }>(`/api/v1/admin/partners/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      token,
    }),
  adminDocuments: (token: string) =>
    apiRequest<{ documents: PublicDocumentRecord[] }>('/api/v1/admin/documents', { token }),
  adminReparseDocument: (token: string, id: string) =>
    apiRequest<{ batchId: string; status: DocumentParseStatus }>(
      `/api/v1/admin/documents/${encodeURIComponent(id)}/parse`,
      { method: 'POST', token }
    ),
  adminDownloadDocument: async (token: string, id: string, fileName: string): Promise<void> => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(`/api/v1/admin/documents/${encodeURIComponent(id)}/download`, {
      headers,
      credentials: 'same-origin',
    });
    if (!response.ok) throw new ApiError(`HTTP_${response.status}`, response.status);
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  },

  // Phase 3: Diagnostic Chantier (Client Portal & Admin Workspace)
  getPublicPortalProject: (reference: string, token: string) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/portal/public/${encodeURIComponent(reference)}?token=${encodeURIComponent(token)}`
    ),
  meProjects: (token: string) =>
    apiRequest<{ projects: DiagnosticProject[]; email: string }>('/api/v1/me/projects', { token }),
  meProjectById: (token: string, id: string) =>
    apiRequest<{ project: DiagnosticProject }>(`/api/v1/me/projects/${encodeURIComponent(id)}`, {
      token,
    }),
  adminProjects: (token: string) =>
    apiRequest<{ projects: DiagnosticProject[] }>('/api/v1/admin/projects', { token }),
  adminConvertQuoteToProject: (token: string, quoteId: string) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/quotes/${encodeURIComponent(quoteId)}/convert`,
      { method: 'POST', token }
    ),
  adminUpdateProjectStatus: (
    token: string,
    id: string,
    payload: {
      status?: DiagnosticProjectStatus;
      verifiedMetreLineId?: string;
      verifiedOnSite?: boolean;
      trackingSteps?: SiteTrackingStepRecord[];
      selectedMaterialSlugs?: string[];
      materialVisas?: MaterialVisaRecord[];
      siteReserves?: SiteReserveItem[];
    }
  ) =>
    apiRequest<{ project: DiagnosticProject }>(`/api/v1/admin/projects/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),
  adminAddMilestone: (
    token: string,
    projectId: string,
    payload: {
      lotId: LotSlug;
      titleFr: string;
      plannedStart: string;
      plannedEnd: string;
      progressPercent: number;
      status: MilestoneStatus;
    }
  ) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/projects/${encodeURIComponent(projectId)}/milestones`,
      { method: 'POST', body: payload, token }
    ),
  adminUpdateMilestone: (
    token: string,
    projectId: string,
    milestoneId: string,
    payload: { progressPercent?: number; status?: MilestoneStatus; actualStart?: string; actualEnd?: string }
  ) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/projects/${encodeURIComponent(projectId)}/milestones/${encodeURIComponent(milestoneId)}`,
      { method: 'PATCH', body: payload, token }
    ),
  adminAddSiteLog: async (
    token: string,
    projectId: string,
    payload: {
      milestoneId?: string;
      logDate: string;
      notes: string;
      weather: string;
      blockers?: string;
      photos?: File[];
    }
  ): Promise<{ project: DiagnosticProject }> => {
    if (payload.photos && payload.photos.length > 0) {
      const formData = new FormData();
      if (payload.milestoneId) formData.append('milestoneId', payload.milestoneId);
      formData.append('logDate', payload.logDate);
      formData.append('notes', payload.notes);
      formData.append('weather', payload.weather);
      if (payload.blockers) formData.append('blockers', payload.blockers);
      for (const photo of payload.photos) {
        formData.append('photos', photo);
      }
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;
      const res = await fetch(`/api/v1/admin/projects/${encodeURIComponent(projectId)}/logs`, {
        method: 'POST',
        headers,
        credentials: 'same-origin',
        body: formData,
      });
      if (!res.ok) throw new ApiError(`HTTP_${res.status}`, res.status);
      return (await res.json()) as { project: DiagnosticProject };
    }
    return apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/projects/${encodeURIComponent(projectId)}/logs`,
      {
        method: 'POST',
        body: {
          milestoneId: payload.milestoneId,
          logDate: payload.logDate,
          notes: payload.notes,
          weather: payload.weather,
          blockers: payload.blockers,
        },
        token,
      }
    );
  },
  adminAddCheckpoint: (
    token: string,
    projectId: string,
    payload: {
      lotId: LotSlug;
      label: string;
      status: CheckpointStatus;
      notes?: string;
    }
  ) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/projects/${encodeURIComponent(projectId)}/checkpoints`,
      { method: 'POST', body: payload, token }
    ),
  adminUpsertReception: (
    token: string,
    projectId: string,
    payload: {
      receptionDate: string;
      signedByClientName: string;
      signedByEngineer: string;
      warrantyMonths: number;
      reserves: Array<{ id?: string; lotId: LotSlug; description: string; status: ReserveStatus }>;
    }
  ) =>
    apiRequest<{ project: DiagnosticProject }>(
      `/api/v1/admin/projects/${encodeURIComponent(projectId)}/reception`,
      { method: 'PUT', body: payload, token }
    ),
};
