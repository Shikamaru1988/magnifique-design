import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ClientContactStep } from '../components/configurator/ClientContactStep.tsx';
import { ConfiguratorStepHeader } from '../components/configurator/ConfiguratorStepHeader.tsx';
import { EstimateSummaryPanel } from '../components/configurator/EstimateSummaryPanel.tsx';
import { LotFormRenderer } from '../components/configurator/LotFormRenderer.tsx';
import { LotSelectionStep } from '../components/configurator/LotSelectionStep.tsx';
import { ProjectClassificationStep } from '../components/configurator/ProjectClassificationStep.tsx';
import { QuoteReceiptView } from '../components/configurator/QuoteReceiptView.tsx';
import { trackEvent } from '../lib/analytics.ts';
import { api } from '../lib/api.ts';
import {
  buildDefaultLotValues,
  buildInitialLotValuesMap,
  DEFAULT_PROJECT_STATE,
  extractBatchHydration,
} from '../lib/configuratorUtils.ts';
import { useAppPreferences } from '../lib/i18nContext.tsx';
import { useRouter } from '../lib/router.tsx';
import type {
  ClientRole,
  ExtractedLotItem,
  LotSlug,
  ProjectClassificationInput,
  PublicEstimateResult,
  PublicLot,
  PublicSettings,
  QuoteKind,
  QuotePath,
  SelectedLotInput,
  SubmittedQuoteReceipt,
} from '../../../../packages/shared/types.ts';

interface ConfiguratorPageProps {
  lots: PublicLot[];
  settings: PublicSettings;
}

export function ConfiguratorPage({ lots, settings }: ConfiguratorPageProps) {
  const { fmtMoney, t } = useAppPreferences();
  const { search } = useRouter();

  const [step, setStep] = useState<number>(1);
  const [project, setProject] = useState<ProjectClassificationInput>(DEFAULT_PROJECT_STATE);

  const [selectedLotIds, setSelectedLotIds] = useState<LotSlug[]>(['carrelage_faience', 'peinture']);
  const [lotValues, setLotValues] = useState<Record<string, Record<string, string | number | boolean>>>(() =>
    buildInitialLotValuesMap(lots)
  );

  const [estimate, setEstimate] = useState<PublicEstimateResult | null>(null);
  const [calculating, setCalculating] = useState(false);
  const [estimateError, setEstimateError] = useState('');
  const [draftToken, setDraftToken] = useState<string>('');
  const [draftLink, setDraftLink] = useState<string>('');

  const [quotePath, setQuotePath] = useState<QuotePath>('GUIDED');
  const [documentBatchId, setDocumentBatchId] = useState<string>('');
  const [extractedHints, setExtractedHints] = useState<Partial<Record<LotSlug, ExtractedLotItem>>>({});

  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [clientCompany, setClientCompany] = useState('');
  const [clientRole, setClientRole] = useState<ClientRole>('PROMOTEUR');
  const [quoteKind, setQuoteKind] = useState<QuoteKind>('initial');
  const [parentQuoteRef, setParentQuoteRef] = useState('');
  const [validityDays, setValidityDays] = useState<number>(settings.defaultValidityDays ?? 30);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [receipt, setReceipt] = useState<SubmittedQuoteReceipt | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const lotParam = params.get('lot') as LotSlug | null;
    if (lotParam && lots.some((l) => l.id === lotParam)) {
      setSelectedLotIds([lotParam]);
      setStep(3);
    }

    const batchParam = params.get('batch');
    const batchToken = params.get('token');
    if (batchParam && batchToken && !params.get('quote')) {
      api
        .getDocumentBatchStatus(batchParam, batchToken)
        .then((res) => {
          if (res.status === 'DONE' && res.extraction) {
            setQuotePath('HYBRID');
            setDocumentBatchId(batchParam);
            const ext = res.extraction;
            setProject((prev) => ({
              ...prev,
              ...ext.detectedProject,
              surfaceM2: ext.detectedProject.surfaceM2 ?? prev.surfaceM2,
              floors: ext.detectedProject.floors ?? prev.floors,
              buildings: ext.detectedProject.buildings ?? prev.buildings,
              city: ext.detectedProject.city ?? prev.city,
            }));
            if (ext.detectedLots.length > 0) {
              setSelectedLotIds(ext.detectedLots);
              setLotValues((prev) => {
                const { nextHints, mergedValues } = extractBatchHydration(
                  ext.detectedLots,
                  ext.lineItems,
                  prev
                );
                setExtractedHints(nextHints);
                return mergedValues;
              });
              setStep(3);
            }
          }
        })
        .catch(() => {
          // Ignore invalid or expired batch token
        });
    }

    const draftParam = params.get('draft');
    if (draftParam) {
      api
        .loadDraft(draftParam)
        .then(({ draft }) => {
          setDraftToken(draft.token);
          setStep(draft.step);
          setProject(draft.project);
          setSelectedLotIds(draft.selectedLotIds);
          setLotValues((prev) => ({ ...prev, ...draft.lotValues }));
        })
        .catch(() => {
          // Ignore missing draft
        });
    }

    const quoteRef = params.get('quote');
    const quoteToken = params.get('token');
    if (quoteRef && quoteToken) {
      api
        .getPublicQuote(quoteRef, quoteToken)
        .then((res) => setReceipt(res.receipt))
        .catch(() => {
          // Ignore invalid link
        });
    }
  }, [search, lots]);

  useEffect(() => {
    setLotValues((prev) => {
      const next = { ...prev };
      for (const lot of lots) {
        if (!next[lot.id]) {
          next[lot.id] = buildDefaultLotValues(lot);
        }
      }
      return next;
    });
  }, [lots]);

  const selectedLotInputs = useMemo<SelectedLotInput[]>(() => {
    return selectedLotIds.map((lotId) => ({
      lotId,
      values: lotValues[lotId] ?? {},
    }));
  }, [selectedLotIds, lotValues]);

  useEffect(() => {
    trackEvent('configurator_step', { step });
  }, [step]);

  useEffect(() => {
    if (selectedLotInputs.length === 0) {
      setEstimate(null);
      setEstimateError('');
      return;
    }
    const timer = window.setTimeout(() => {
      setCalculating(true);
      setEstimateError('');
      api
        .computeEstimate({ path: quotePath, project, lots: selectedLotInputs })
        .then((res) => {
          setEstimate(res.estimate);
          trackEvent('estimate_generated', {
            lotCount: selectedLotInputs.length,
            path: quotePath,
          });
        })
        .catch(() => {
          setEstimateError(t('common.error'));
        })
        .finally(() => setCalculating(false));
    }, 500);

    return () => window.clearTimeout(timer);
  }, [quotePath, project, selectedLotInputs, t]);

  const toggleLot = (lotId: LotSlug) => {
    setSelectedLotIds((prev) =>
      prev.includes(lotId) ? prev.filter((id) => id !== lotId) : [...prev, lotId]
    );
  };

  const handleFieldChange = (lotId: LotSlug, key: string, value: string | number | boolean) => {
    setLotValues((prev) => ({
      ...prev,
      [lotId]: {
        ...(prev[lotId] ?? {}),
        [key]: value,
      },
    }));
  };

  const handleSaveDraft = async () => {
    try {
      const res = await api.saveDraft({
        token: draftToken || undefined,
        email: clientEmail || undefined,
        step,
        project,
        selectedLotIds,
        lotValues,
      });
      setDraftToken(res.token);
      const url = `${window.location.origin}/configurateur?draft=${res.token}`;
      setDraftLink(url);
      if (navigator.clipboard) {
        navigator.clipboard.writeText(url).catch(() => undefined);
      }
    } catch {
      setDraftLink('');
    }
  };

  const handleSubmitQuote = async (e: FormEvent) => {
    e.preventDefault();
    if (selectedLotInputs.length === 0) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      const res = await api.submitQuote({
        path: quotePath,
        quoteKind,
        ...(quoteKind === 'amendment' && parentQuoteRef.trim()
          ? { parentQuoteRef: parentQuoteRef.trim() }
          : {}),
        validityDays,
        clientName,
        clientEmail,
        clientPhone,
        clientCompany: clientCompany || undefined,
        clientRole,
        project,
        lots: selectedLotInputs,
        draftToken: draftToken || undefined,
        documentBatchId: documentBatchId || undefined,
      });
      setReceipt(res.receipt);
      window.history.replaceState(
        {},
        '',
        `/configurateur?quote=${encodeURIComponent(res.receipt.reference)}&token=${encodeURIComponent(res.receipt.publicToken)}`
      );
    } catch {
      setSubmitError(t('common.error'));
    } finally {
      setSubmitting(false);
    }
  };

  if (receipt) {
    return (
      <QuoteReceiptView
        receipt={receipt}
        settings={settings}
        onStartNew={() => {
          setReceipt(null);
          setStep(1);
        }}
      />
    );
  }

  return (
    <div className="md-container pt-6 pb-24 lg:py-8 space-y-5">
      <ConfiguratorStepHeader
        step={step}
        canProceedToLots={selectedLotIds.length > 0}
        quotePath={quotePath}
        draftLink={draftLink}
        onSelectStep={setStep}
        onSaveDraft={handleSaveDraft}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-5">
          {step === 1 && (
            <ProjectClassificationStep
              project={project}
              onChange={setProject}
              onNext={() => setStep(2)}
            />
          )}

          {step === 2 && (
            <LotSelectionStep
              lots={lots}
              selectedLotIds={selectedLotIds}
              onToggleLot={toggleLot}
              onPrev={() => setStep(1)}
              onNext={() => setStep(3)}
            />
          )}

          {step === 3 && (
            <div className="space-y-6">
              {selectedLotIds.map((lotId) => {
                const lot = lots.find((l) => l.id === lotId);
                if (!lot) return null;
                return (
                  <LotFormRenderer
                    key={lot.id}
                    lot={lot}
                    values={lotValues[lot.id] ?? {}}
                    extractedHint={extractedHints[lot.id]}
                    onChange={(key, val) => handleFieldChange(lot.id, key, val)}
                  />
                );
              })}

              <div className="flex justify-between pt-2">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="px-5 py-3 text-sm font-medium rounded-lg border border-[var(--md-border-subtle)]"
                >
                  {t('cfg.prev')}
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
                >
                  {t('cfg.next')}
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <ClientContactStep
              clientName={clientName}
              clientEmail={clientEmail}
              clientPhone={clientPhone}
              clientCompany={clientCompany}
              clientRole={clientRole}
              quoteKind={quoteKind}
              parentQuoteRef={parentQuoteRef}
              validityDays={validityDays}
              submitting={submitting}
              submitError={submitError}
              onChangeName={setClientName}
              onChangeEmail={setClientEmail}
              onChangePhone={setClientPhone}
              onChangeCompany={setClientCompany}
              onChangeRole={setClientRole}
              onChangeQuoteKind={setQuoteKind}
              onChangeParentQuoteRef={setParentQuoteRef}
              onChangeValidityDays={setValidityDays}
              onPrev={() => setStep(3)}
              onSubmit={handleSubmitQuote}
            />
          )}
        </div>

        <div id="cfg-estimate-panel" className="lg:col-span-4 lg:sticky lg:top-20 scroll-mt-20">
          <EstimateSummaryPanel
            estimate={estimate}
            calculating={calculating}
            estimateError={estimateError}
            supplyMode={project.supplyMode}
            showEurEstimate={settings.showEurEstimate === true}
          />
        </div>
      </div>

      {/* Compact mobile sticky estimate bar (never masks desktop CTA or step navigation) */}
      {estimate && estimate.lines.length > 0 && (
        <div className="lg:hidden no-print fixed inset-x-0 bottom-0 z-30 border-t border-[var(--md-border-subtle)] bg-[var(--md-surface)]/95 backdrop-blur-sm px-4 py-2.5 shadow-lg">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs text-[var(--md-muted)] leading-tight">
                {t('cfg.totalTtc')}
              </div>
              <div className="font-mono-tabular text-xs sm:text-sm font-bold text-[var(--md-accent)] truncate">
                {fmtMoney(estimate.totalMinTtc, 'MAD')} – {fmtMoney(estimate.totalMaxTtc, 'MAD')}
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                document
                  .getElementById('cfg-estimate-panel')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }}
              className="px-3 min-h-[40px] text-xs font-semibold rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)] whitespace-nowrap shrink-0"
            >
              {t('cfg.estimateBadge')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
