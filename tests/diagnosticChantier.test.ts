import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../apps/api/app.ts';
import { setStaffAllowlist, type VerifiedTokenPayload } from '../apps/api/middleware/auth.ts';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'magnifique-dc-test-'));
const tmpStorePath = path.join(tmpDir, 'store.json');
const tmpUploadDir = path.join(tmpDir, 'uploads');

const TOKENS: Record<string, VerifiedTokenPayload> = {
  'token-admin': {
    uid: 'uid-owner',
    email: 'owner@magnifiquedesign.test',
    email_verified: true,
  },
  'token-client-a': {
    uid: 'uid-client-a',
    email: 'client-a@oriental.ma',
    email_verified: true,
  },
  'token-client-b': {
    uid: 'uid-client-b',
    email: 'client-b@autre.ma',
    email_verified: true,
  },
  'token-unverified': {
    uid: 'uid-unverified',
    email: 'client-a@oriental.ma',
    email_verified: false,
  },
};

const app = createApp({
  storePath: tmpStorePath,
  uploadBaseDir: tmpUploadDir,
  disableRateLimit: true,
  tokenVerifier: async (rawToken) => {
    const payload = TOKENS[rawToken];
    if (!payload) throw new Error('BAD_TOKEN');
    return payload;
  },
});

const validPngBuffer = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

beforeAll(() => {
  setStaffAllowlist([{ email: 'owner@magnifiquedesign.test', role: 'OWNER' }]);
});

afterAll(() => {
  setStaffAllowlist([]);
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

describe('Phase 3 Diagnostic Chantier pipeline & RBAC ownership', () => {
  it('converts quote to DC-YYYY-NNNN project, manages milestones/logs/checkpoints/reception, and enforces client isolation', async () => {
    // 1. Submit a multi-lot quote for Client A
    const quoteRes = await request(app)
      .post('/api/v1/quotes')
      .send({
        path: 'GUIDED',
        clientName: 'Nadia El Fassi',
        clientEmail: 'client-a@oriental.ma',
        clientPhone: '+212661445566',
        clientRole: 'MO',
        project: {
          projectNature: 'construction_neuve',
          buildingType: 'villa',
          city: 'Oujda',
          surfaceM2: 340,
          floors: 2,
          buildings: 1,
          progressStage: 'plans_prets',
          supplyMode: 'SUPPLY_AND_LABOR',
        },
        lots: [
          { lotId: 'carrelage_faience', values: { surfaceSol: 150 } },
          { lotId: 'peinture', values: { surfaceMurs: 300, surfacePlafonds: 120 } },
        ],
      });
    expect(quoteRes.status).toBe(201);
    const quoteId = quoteRes.body.receipt.id as string;

    // 2. Unauthenticated and non-admin callers must be blocked from converting quotes
    const unauthConvert = await request(app).post(`/api/v1/admin/quotes/${quoteId}/convert`);
    expect(unauthConvert.status).toBe(401);

    const clientConvert = await request(app)
      .post(`/api/v1/admin/quotes/${quoteId}/convert`)
      .set('Authorization', 'Bearer token-client-a');
    expect(clientConvert.status).toBe(403);

    // 3. Admin converts quote -> Diagnostic Chantier project
    const adminConvert = await request(app)
      .post(`/api/v1/admin/quotes/${quoteId}/convert`)
      .set('Authorization', 'Bearer token-admin');
    expect(adminConvert.status).toBe(201);
    const project = adminConvert.body.project as {
      id: string;
      reference: string;
      publicPortalToken: string;
      milestones: Array<{ id: string }>;
      validatedMetres: Array<{ lineId: string }>;
    };
    expect(project.reference).toMatch(/^DC-\d{4}-0001$/);
    expect(project.milestones).toHaveLength(2);
    expect(project.validatedMetres).toHaveLength(2);

    // 4. Update milestones (100% & 50% => global progressPercent = 75)
    await request(app)
      .patch(`/api/v1/admin/projects/${project.id}/milestones/${project.milestones[0].id}`)
      .set('Authorization', 'Bearer token-admin')
      .send({ progressPercent: 100, status: 'COMPLETED' })
      .expect(200);

    const msRes2 = await request(app)
      .patch(`/api/v1/admin/projects/${project.id}/milestones/${project.milestones[1].id}`)
      .set('Authorization', 'Bearer token-admin')
      .send({ progressPercent: 50, status: 'IN_PROGRESS' });
    expect(msRes2.status).toBe(200);
    expect(msRes2.body.project.progressPercent).toBe(75);

    // 5. Site log with PNG upload (and reject spoofed PNG magic bytes)
    const badPhotoRes = await request(app)
      .post(`/api/v1/admin/projects/${project.id}/logs`)
      .set('Authorization', 'Bearer token-admin')
      .field('logDate', '2026-12-06')
      .field('notes', 'Test photo invalide')
      .field('weather', 'Clair')
      .attach('photos', Buffer.from('not-a-png'), 'fake.png');
    expect(badPhotoRes.status).toBe(400);

    const logRes = await request(app)
      .post(`/api/v1/admin/projects/${project.id}/logs`)
      .set('Authorization', 'Bearer token-admin')
      .field('logDate', '2026-12-06')
      .field('notes', 'Pose carrelage RDC terminée, vérification planéité conforme.')
      .field('weather', 'Ensoleillé 22°C')
      .attach('photos', validPngBuffer, 'carrelage.png');
    expect(logRes.status).toBe(201);
    const uploadedKey = logRes.body.project.logs[0].photoKeys[0] as string;
    expect(uploadedKey).toMatch(/^doc_.*\.png$/);

    // 6. Add Quality Checkpoint & Reception with open reserve -> then resolve reserve
    const cpRes = await request(app)
      .post(`/api/v1/admin/projects/${project.id}/checkpoints`)
      .set('Authorization', 'Bearer token-admin')
      .send({
        lotId: 'carrelage_faience',
        label: 'Contrôle planéité règle 2m',
        status: 'PASS',
        notes: 'Tolérance < 2mm respectée',
      });
    expect(cpRes.status).toBe(201);

    const recOpenRes = await request(app)
      .put(`/api/v1/admin/projects/${project.id}/reception`)
      .set('Authorization', 'Bearer token-admin')
      .send({
        receptionDate: '2026-12-10',
        signedByClientName: 'Nadia El Fassi',
        signedByEngineer: 'AHMAD LAMCHACH',
        warrantyMonths: 24,
        reserves: [
          {
            lotId: 'peinture',
            description: 'Retouche angle plafond séjour',
            status: 'OPEN',
          },
        ],
      });
    expect(recOpenRes.status).toBe(200);
    expect(recOpenRes.body.project.status).toBe('RECEPTION');
    expect(recOpenRes.body.project.reception.warrantyExpiresAt).toBe('2028-12-10');

    const reserveId = recOpenRes.body.project.reception.reserves[0].id as string;
    const recClosedRes = await request(app)
      .put(`/api/v1/admin/projects/${project.id}/reception`)
      .set('Authorization', 'Bearer token-admin')
      .send({
        receptionDate: '2026-12-10',
        signedByClientName: 'Nadia El Fassi',
        signedByEngineer: 'AHMAD LAMCHACH',
        warrantyMonths: 24,
        reserves: [
          {
            id: reserveId,
            lotId: 'peinture',
            description: 'Retouche angle plafond séjour',
            status: 'RESOLVED',
          },
        ],
      });
    expect(recClosedRes.status).toBe(200);
    expect(recClosedRes.body.project.status).toBe('WARRANTY');

    // 7. Enforce Client Portal auth & ownership isolation
    expect((await request(app).get('/api/v1/me/projects')).status).toBe(401);
    expect(
      (await request(app).get('/api/v1/me/projects').set('Authorization', 'Bearer token-unverified')).status
    ).toBe(403);

    // Client A sees their project and photo
    const clientAProjects = await request(app)
      .get('/api/v1/me/projects')
      .set('Authorization', 'Bearer token-client-a');
    expect(clientAProjects.status).toBe(200);
    expect(clientAProjects.body.projects).toHaveLength(1);
    expect(clientAProjects.body.projects[0].reference).toBe(project.reference);

    const clientAPhoto = await request(app)
      .get(`/api/v1/portal/photos/${encodeURIComponent(uploadedKey)}`)
      .set('Authorization', 'Bearer token-client-a');
    expect(clientAPhoto.status).toBe(200);

    // Client B sees 0 projects and is forbidden from reading Client A's project or photo
    const clientBProjects = await request(app)
      .get('/api/v1/me/projects')
      .set('Authorization', 'Bearer token-client-b');
    expect(clientBProjects.status).toBe(200);
    expect(clientBProjects.body.projects).toHaveLength(0);

    const clientBDenied = await request(app)
      .get(`/api/v1/me/projects/${project.id}`)
      .set('Authorization', 'Bearer token-client-b');
    expect(clientBDenied.status).toBe(403);

    const clientBPhotoDenied = await request(app)
      .get(`/api/v1/portal/photos/${encodeURIComponent(uploadedKey)}`)
      .set('Authorization', 'Bearer token-client-b');
    expect(clientBPhotoDenied.status).toBe(403);

    // Public token-gated project portal view
    const badPortal = await request(app).get(
      `/api/v1/portal/public/${project.reference}?token=wrong-token`
    );
    expect(badPortal.status).toBe(404);

    const validPortal = await request(app).get(
      `/api/v1/portal/public/${project.reference}?token=${project.publicPortalToken}`
    );
    expect(validPortal.status).toBe(200);
    expect(validPortal.body.project.progressPercent).toBe(75);

    // 8. Admin updates 5-step trackingSteps & selectedMaterialSlugs (linked to /portal)
    const trackingSteps = [
      { step: 1, status: 'VALIDATED' },
      { step: 2, status: 'VALIDATED' },
      { step: 3, status: 'IN_PROGRESS' },
      { step: 4, status: 'PENDING' },
      { step: 5, status: 'PENDING' },
    ];
    const patchTrackingRes = await request(app)
      .patch(`/api/v1/admin/projects/${project.id}`)
      .set('Authorization', 'Bearer token-admin')
      .send({
        trackingSteps,
        selectedMaterialSlugs: ['alucobond-a2', 'mur-rideau-en-13830'],
      });
    expect(patchTrackingRes.status).toBe(200);
    expect(patchTrackingRes.body.project.trackingSteps).toEqual(trackingSteps);
    expect(patchTrackingRes.body.project.selectedMaterialSlugs).toEqual([
      'alucobond-a2',
      'mur-rideau-en-13830',
    ]);

    const portalAfterTracking = await request(app).get(
      `/api/v1/portal/public/${project.reference}?token=${project.publicPortalToken}`
    );
    expect(portalAfterTracking.status).toBe(200);
    expect(portalAfterTracking.body.project.trackingSteps).toEqual(trackingSteps);
    expect(portalAfterTracking.body.project.selectedMaterialSlugs).toEqual([
      'alucobond-a2',
      'mur-rideau-en-13830',
    ]);

    // 9. Admin persists materialVisas (including equivalence_proposed) and zone-level siteReserves
    const materialVisas = [
      {
        materialSlug: 'alucobond-a2',
        status: 'approved',
        reviewer: 'Architecte DPLG',
        note: 'Échantillon gris anthracite validé',
        updatedAt: '2026-12-12T10:00:00.000Z',
      },
      {
        materialSlug: 'mur-rideau-en-13830',
        status: 'equivalence_proposed',
        reviewer: 'BET Façade',
        note: 'Variante profilé série équivalente à valider par MOA',
        updatedAt: '2026-12-12T10:05:00.000Z',
      },
    ];
    const siteReserves = [
      {
        id: 'res_01',
        zone: 'Façade Nord R+2',
        lotId: 'habillage_exterieur_facade',
        description: 'Joint creux à aligner sur trame B',
        status: 'open',
        createdAt: '2026-12-12T11:00:00.000Z',
      },
    ];
    const patchVisaRes = await request(app)
      .patch(`/api/v1/admin/projects/${project.id}`)
      .set('Authorization', 'Bearer token-admin')
      .send({ materialVisas, siteReserves });
    expect(patchVisaRes.status).toBe(200);
    expect(patchVisaRes.body.project.materialVisas).toEqual(materialVisas);
    expect(patchVisaRes.body.project.siteReserves).toEqual(siteReserves);

    const portalAfterVisa = await request(app).get(
      `/api/v1/portal/public/${project.reference}?token=${project.publicPortalToken}`
    );
    expect(portalAfterVisa.status).toBe(200);
    expect(portalAfterVisa.body.project.materialVisas).toEqual(materialVisas);
    expect(portalAfterVisa.body.project.siteReserves).toEqual(siteReserves);
  });
});
