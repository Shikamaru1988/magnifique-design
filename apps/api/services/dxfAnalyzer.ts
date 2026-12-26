import DxfParser, {
  type IDxf,
  type ILineEntity,
  type ILwpolylineEntity,
  type IMtextEntity,
  type IPoint,
  type IPolylineEntity,
  type ITextEntity,
} from 'dxf-parser';
import type { DxfSummary } from '../../../packages/shared/types.ts';

function distance2D(a: IPoint, b: IPoint): number {
  const dx = (b.x ?? 0) - (a.x ?? 0);
  const dy = (b.y ?? 0) - (a.y ?? 0);
  return Math.hypot(dx, dy);
}

function polygonArea(vertices: IPoint[]): number {
  if (vertices.length < 3) return 0;
  let area = 0;
  for (let i = 0; i < vertices.length; i += 1) {
    const j = (i + 1) % vertices.length;
    area += (vertices[i].x ?? 0) * (vertices[j].y ?? 0);
    area -= (vertices[j].x ?? 0) * (vertices[i].y ?? 0);
  }
  return Math.abs(area) / 2;
}

export function analyzeDxfBuffer(buffer: Buffer): DxfSummary {
  const parser = new DxfParser();
  const content = buffer.toString('utf-8');
  const parsed: IDxf | null = parser.parseSync(content);

  if (!parsed) {
    return {
      entityCount: 0,
      layers: [],
      textSamples: [],
    };
  }

  const layers = new Set<string>(Object.keys(parsed.tables?.layer?.layers ?? {}));
  const textSamples: string[] = [];
  let totalLength = 0;
  let totalArea = 0;

  for (const entity of parsed.entities ?? []) {
    if (entity.layer) {
      layers.add(entity.layer);
    }

    if (entity.type === 'LINE') {
      const line = entity as ILineEntity;
      if (line.vertices?.length >= 2) {
        totalLength += distance2D(line.vertices[0], line.vertices[1]);
      }
    } else if (entity.type === 'LWPOLYLINE' || entity.type === 'POLYLINE') {
      const poly = entity as ILwpolylineEntity | IPolylineEntity;
      const pts = poly.vertices ?? [];
      for (let i = 0; i < pts.length - 1; i += 1) {
        totalLength += distance2D(pts[i], pts[i + 1]);
      }
      if (poly.shape && pts.length >= 3) {
        totalLength += distance2D(pts[pts.length - 1], pts[0]);
        totalArea += polygonArea(pts);
      }
    } else if (entity.type === 'TEXT') {
      const t = entity as ITextEntity;
      if (t.text && textSamples.length < 25) {
        textSamples.push(t.text.trim());
      }
    } else if (entity.type === 'MTEXT') {
      const m = entity as IMtextEntity;
      if (m.text && textSamples.length < 25) {
        textSamples.push(m.text.trim());
      }
    }
  }

  return {
    entityCount: parsed.entities?.length ?? 0,
    layers: Array.from(layers).slice(0, 30),
    estimatedAreaM2: totalArea > 0 ? Math.round(totalArea * 100) / 100 : undefined,
    totalLengthMl: totalLength > 0 ? Math.round(totalLength * 100) / 100 : undefined,
    textSamples: textSamples.filter((s) => s.length > 0),
  };
}
