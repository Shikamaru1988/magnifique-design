import { useAppPreferences } from '../../lib/i18nContext.tsx';
import type { ProjectClassificationInput } from '../../../../../packages/shared/types.ts';

interface ProjectClassificationStepProps {
  project: ProjectClassificationInput;
  onChange: (next: ProjectClassificationInput) => void;
  onNext: () => void;
}

export function ProjectClassificationStep({
  project,
  onChange,
  onNext,
}: ProjectClassificationStepProps) {
  const { t } = useAppPreferences();

  return (
    <div className="p-6 sm:p-8 rounded-xl border border-[var(--md-border-subtle)] bg-[var(--md-surface)] space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="cfg-nature" className="block text-xs font-medium">
            {t('cfg.projectNature')}
          </label>
          <select
            id="cfg-nature"
            value={project.projectNature}
            onChange={(e) => onChange({ ...project, projectNature: e.target.value })}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="construction_neuve">{t('cfg.nature.construction_neuve')}</option>
            <option value="renovation">{t('cfg.nature.renovation')}</option>
            <option value="amenagement">{t('cfg.nature.amenagement')}</option>
            <option value="rehabilitation">{t('cfg.nature.rehabilitation')}</option>
            <option value="marche_public">{t('cfg.nature.marche_public')}</option>
            <option value="marche_prive">{t('cfg.nature.marche_prive')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-btype" className="block text-xs font-medium">
            {t('cfg.buildingType')}
          </label>
          <select
            id="cfg-btype"
            value={project.buildingType}
            onChange={(e) => onChange({ ...project, buildingType: e.target.value })}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="immeuble_residentiel">{t('cfg.btype.immeuble_residentiel')}</option>
            <option value="villa">{t('cfg.btype.villa')}</option>
            <option value="bureaux">{t('cfg.btype.bureaux')}</option>
            <option value="hotel">{t('cfg.btype.hotel')}</option>
            <option value="commerce">{t('cfg.btype.commerce')}</option>
            <option value="etablissement_public">{t('cfg.btype.etablissement_public')}</option>
            <option value="autre">{t('cfg.btype.autre')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-city" className="block text-xs font-medium">
            {t('cfg.city')}
          </label>
          <input
            id="cfg-city"
            required
            value={project.city}
            onChange={(e) => onChange({ ...project, city: e.target.value })}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-surface" className="block text-xs font-medium">
            {t('cfg.surfaceM2')}
          </label>
          <input
            id="cfg-surface"
            type="number"
            inputMode="decimal"
            min={10}
            max={500000}
            value={project.surfaceM2}
            onChange={(e) => onChange({ ...project, surfaceM2: Number(e.target.value) || 10 })}
            className="w-full min-h-[44px] px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-floors" className="block text-xs font-medium">
            {t('cfg.floors')}
          </label>
          <input
            id="cfg-floors"
            type="number"
            inputMode="numeric"
            min={1}
            max={80}
            value={project.floors}
            onChange={(e) =>
              onChange({ ...project, floors: Math.max(1, Number(e.target.value) || 1) })
            }
            className="w-full min-h-[44px] px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-buildings" className="block text-xs font-medium">
            {t('cfg.buildings')}
          </label>
          <input
            id="cfg-buildings"
            type="number"
            inputMode="numeric"
            min={1}
            max={100}
            value={project.buildings}
            onChange={(e) =>
              onChange({ ...project, buildings: Math.max(1, Number(e.target.value) || 1) })
            }
            className="w-full min-h-[44px] px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-start" className="block text-xs font-medium">
            {t('cfg.desiredStartDate')}
          </label>
          <input
            id="cfg-start"
            type="date"
            value={project.desiredStartDate ?? ''}
            onChange={(e) => onChange({ ...project, desiredStartDate: e.target.value })}
            className="w-full px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-stage" className="block text-xs font-medium">
            {t('cfg.progressStage')}
          </label>
          <select
            id="cfg-stage"
            value={project.progressStage}
            onChange={(e) => onChange({ ...project, progressStage: e.target.value })}
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="etude">{t('cfg.stage.etude')}</option>
            <option value="plans_prets">{t('cfg.stage.plans_prets')}</option>
            <option value="gros_oeuvre_cours">{t('cfg.stage.gros_oeuvre_cours')}</option>
            <option value="gros_oeuvre_acheve">{t('cfg.stage.gros_oeuvre_acheve')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-exposure" className="block text-xs font-medium">
            {t('cfg.exposureZone')}
          </label>
          <select
            id="cfg-exposure"
            value={project.exposureZone ?? 'standard'}
            onChange={(e) =>
              onChange({
                ...project,
                exposureZone: e.target.value as NonNullable<ProjectClassificationInput['exposureZone']>,
              })
            }
            className="w-full px-3 py-2.5 text-sm rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="standard">{t('cfg.exposure.standard')}</option>
            <option value="coastal_saline">{t('cfg.exposure.coastal_saline')}</option>
            <option value="high_uv_thermal">{t('cfg.exposure.high_uv_thermal')}</option>
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="cfg-retention" className="block text-xs font-medium">
            {t('cfg.retentionGuarantee')}
          </label>
          <select
            id="cfg-retention"
            value={String(project.retentionGuaranteePercent ?? 0)}
            onChange={(e) =>
              onChange({
                ...project,
                retentionGuaranteePercent: Number(e.target.value) || 0,
              })
            }
            className="w-full px-3 py-2.5 text-sm font-mono-tabular rounded-lg border border-[var(--md-border-subtle)] bg-[var(--md-canvas)]"
          >
            <option value="0">{t('cfg.retention.none')}</option>
            <option value="5">5 %</option>
            <option value="7">7 %</option>
            <option value="10">10 %</option>
          </select>
        </div>
      </div>

      <div className="pt-2 space-y-2">
        <div className="text-xs font-medium">{t('cfg.supplyMode')}</div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {(
            [
              { id: 'SUPPLY_AND_LABOR', label: t('cfg.supplyAndLabor') },
              { id: 'LABOR_ONLY', label: t('cfg.laborOnly') },
            ] as const
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => onChange({ ...project, supplyMode: mode.id })}
              className={`p-3.5 text-sm font-medium rounded-lg border text-start transition-colors ${
                project.supplyMode === mode.id
                  ? 'border-[var(--md-border-accent)] bg-[var(--md-accent-soft)] text-[var(--md-text)]'
                  : 'border-[var(--md-border-subtle)]'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={onNext}
          className="px-6 py-3 text-sm font-semibold rounded-lg bg-[var(--md-accent-cta)] text-white hover:opacity-90"
        >
          {t('cfg.next')}
        </button>
      </div>
    </div>
  );
}
