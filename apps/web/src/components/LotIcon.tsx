import {
  Brush,
  Building2,
  DoorClosed,
  Droplets,
  Grid2x2,
  Layers,
  Maximize2,
  PaintBucket,
  PanelTop,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { LotSlug } from '../../../../packages/shared/types.ts';

export function LotIcon({ slug, className = 'w-5 h-5' }: { slug: LotSlug; className?: string }) {
  switch (slug) {
    case 'etancheite':
      return <Droplets className={className} aria-hidden="true" />;
    case 'cloisons':
      return <Layers className={className} aria-hidden="true" />;
    case 'faux_plafonds':
      return <PanelTop className={className} aria-hidden="true" />;
    case 'revetements_sols':
      return <Grid2x2 className={className} aria-hidden="true" />;
    case 'carrelage_faience':
      return <Sparkles className={className} aria-hidden="true" />;
    case 'peinture':
      return <PaintBucket className={className} aria-hidden="true" />;
    case 'menuiserie_bois':
      return <DoorClosed className={className} aria-hidden="true" />;
    case 'menuiserie_aluminium':
      return <Maximize2 className={className} aria-hidden="true" />;
    case 'revetements_muraux':
      return <Brush className={className} aria-hidden="true" />;
    case 'habillage_exterieur_facade':
      return <Building2 className={className} aria-hidden="true" />;
    case 'autres':
    default:
      return <Wrench className={className} aria-hidden="true" />;
  }
}
