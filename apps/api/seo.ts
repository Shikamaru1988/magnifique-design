import { LOTS_SEED } from '../../packages/shared/lotsSeed.ts';

export interface RouteSeoMeta {
  title: string;
  description: string;
  canonicalPath: string;
}

const STATIC_ROUTE_SEO: Record<string, RouteSeoMeta> = {
  '/': {
    title: 'MAGNIFIQUE DESIGN — Devis Instantané Second Œuvre & Diagnostic Chantier',
    description:
      "L'excellence des finitions, la transparence des chantiers. Chiffrage instantané multi-lots au Maroc et pilotage Diagnostic Chantier.",
    canonicalPath: '/',
  },
  '/expertises': {
    title: 'Expertises Second Œuvre & Façade (11 Lots) — MAGNIFIQUE DESIGN',
    description:
      'Catalogue complet des 11 lots de finition et façade BTP au Maroc : étanchéité, cloisons, faux plafonds, sols, marbre, peinture, bois, aluminium et habillage extérieur.',
    canonicalPath: '/expertises',
  },
  '/materiaux': {
    title: 'Matériaux, Fiches Techniques & Partenaires — MAGNIFIQUE DESIGN',
    description:
      'Bibliothèque de référence façade et second œuvre : fibrociment ventilé, Alucobond® PLUS / A2, mur-rideau aluminium EN 13830 et Trespa® HPL.',
    canonicalPath: '/materiaux',
  },
  '/realisations': {
    title: 'Réalisations Avant / Après — MAGNIFIQUE DESIGN',
    description:
      'Découvrez nos chantiers de finition livrés au Maroc (Oujda, Oriental) avec comparatifs visuels Avant / Après et suivi qualité.',
    canonicalPath: '/realisations',
  },
  '/methode': {
    title: 'Méthodologie TCE & Marchés Publics — MAGNIFIQUE DESIGN',
    description:
      'Processus en 4 phases, maîtrise CPS/DQE/BPU/CCTP et niveaux de validation technique L1, L2 et L3.',
    canonicalPath: '/methode',
  },
  '/solutions': {
    title: 'Diagnostic Chantier — Contrôle & Transparence Chantier | MAGNIFIQUE DESIGN',
    description:
      'Pipeline complet de transparence chantier : diagnostic initial, métrés validés, planning, journal photo, contrôles qualité et réception.',
    canonicalPath: '/solutions',
  },
  '/audit': {
    title: 'Parcours Documentaire CPS & DQE — MAGNIFIQUE DESIGN',
    description:
      'Préparez votre dossier CPS, DQE, BPU ou plans pour chiffrage multi-lots ou passez au configurateur guidé instantané.',
    canonicalPath: '/audit',
  },
  '/configurateur': {
    title: 'Configurateur Devis Instantané Multi-Lots — MAGNIFIQUE DESIGN',
    description:
      'Estimez votre budget second œuvre en MAD en 4 étapes avec PDF détaillé et révision technique sous 24h à 72h.',
    canonicalPath: '/configurateur',
  },
  '/portal': {
    title: 'Espace Client Diagnostic Chantier — Suivi de Projet | MAGNIFIQUE DESIGN',
    description:
      'Suivi transparent de votre chantier : avancement par lot, métrés validés, journal illustré, contrôles qualité et PV de réception.',
    canonicalPath: '/portal',
  },
  '/admin': {
    title: 'Administration & Pilotage Technique Interne — MAGNIFIQUE DESIGN',
    description:
      'Interface réservée à l’équipe interne MAGNIFIQUE DESIGN pour la gestion des devis, chantiers, catalogue et paramètres.',
    canonicalPath: '/admin',
  },
  '/contact': {
    title: 'Contact & Bureau d’Études Oujda — MAGNIFIQUE DESIGN',
    description:
      'Contactez l’équipe technique de MAGNIFIQUE DESIGN à Oujda pour vos projets B2B, marchés publics ou villas privées.',
    canonicalPath: '/contact',
  },
  '/legal': {
    title: 'Mentions Légales, ICE & Informations Réglementaires — MAGNIFIQUE DESIGN',
    description: 'Informations légales, identifiants ICE et RC, conditions tarifaires MAD et TVA 20 % de MAGNIFIQUE DESIGN au Maroc.',
    canonicalPath: '/legal',
  },
  '/privacy': {
    title: 'Politique de Confidentialité & Loi 09-08 — MAGNIFIQUE DESIGN',
    description: 'Protection des données, confidentialité des dossiers BTP, zéro cookie publicitaire et conformité loi 09-08 sur MAGNIFIQUE DESIGN.',
    canonicalPath: '/privacy',
  },
};

function escapeHtmlAttr(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

export function resolveRouteSeo(pathname: string): RouteSeoMeta {
  if (pathname.startsWith('/expertises/')) {
    const slug = pathname.slice('/expertises/'.length).replace(/\/+$/, '');
    const lot = LOTS_SEED.find((l) => l.slug === slug);
    if (lot) {
      return {
        title: `${lot.nameFr} — MAGNIFIQUE DESIGN`,
        description: lot.shortDescriptionFr.slice(0, 158),
        canonicalPath: `/expertises/${lot.slug}`,
      };
    }
  }
  return STATIC_ROUTE_SEO[pathname] ?? STATIC_ROUTE_SEO['/'];
}

export function injectSeoIntoHtml(html: string, pathname: string, baseUrl: string): string {
  const seo = resolveRouteSeo(pathname);
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const canonicalUrl = `${cleanBase}${seo.canonicalPath}`;
  const ogImageUrl = `${cleanBase}/brand/og-card.svg`;
  const isPrivateRoute = pathname.startsWith('/admin') || pathname.startsWith('/portal');
  const lotSlug = pathname.startsWith('/expertises/')
    ? pathname.slice('/expertises/'.length).replace(/\/+$/, '')
    : '';
  const matchedLot = lotSlug ? LOTS_SEED.find((l) => l.slug === lotSlug) : undefined;

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'HomeAndConstructionBusiness',
      '@id': `${cleanBase}/#organization`,
      name: 'MAGNIFIQUE DESIGN',
      description: seo.description,
      url: cleanBase,
      logo: `${cleanBase}/brand/magnifique-designe-stacked.svg`,
      areaServed: ['Oujda', 'Oriental', 'Morocco'],
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Oujda',
        addressCountry: 'MA',
      },
    },
  ];

  if (matchedLot) {
    graph.push({
      '@type': 'Service',
      name: matchedLot.nameFr,
      description: matchedLot.shortDescriptionFr,
      provider: { '@id': `${cleanBase}/#organization` },
      areaServed: 'Morocco',
      url: canonicalUrl,
    });
  }

  if (seo.canonicalPath === '/contact') {
    graph.push({
      '@type': 'LocalBusiness',
      '@id': `${cleanBase}/contact#localbusiness`,
      name: 'MAGNIFIQUE DESIGN',
      url: canonicalUrl,
      telephone: '+212661414590',
      priceRange: 'MAD',
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Oujda',
        addressRegion: 'Oriental',
        addressCountry: 'MA',
      },
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
          opens: '08:30',
          closes: '18:00',
        },
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: 'Saturday',
          opens: '09:00',
          closes: '13:00',
        },
      ],
    });
  }

  if (seo.canonicalPath === '/realisations') {
    graph.push({
      '@type': 'ImageGallery',
      '@id': `${cleanBase}/realisations#gallery`,
      name: 'Réalisations Avant / Après — MAGNIFIQUE DESIGN',
      description: seo.description,
      url: canonicalUrl,
      about: { '@id': `${cleanBase}/#organization` },
      associatedMedia: [
        `${cleanBase}/images/realizations/realization_villa_after.webp`,
        `${cleanBase}/images/realizations/realization_office_after.webp`,
        `${cleanBase}/images/hero/hero_finishing_villa.webp`,
      ].map((contentUrl) => ({
        '@type': 'ImageObject',
        contentUrl,
      })),
    });
  }

  const jsonLd = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');

  const metaTags = [
    ...(isPrivateRoute ? ['<meta name="robots" content="noindex, nofollow" />'] : []),
    `<link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="alternate" hreflang="fr" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="alternate" hreflang="ar" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}" />`,
    `<meta property="og:site_name" content="MAGNIFIQUE DESIGN" />`,
    `<meta property="og:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<meta property="og:locale" content="fr_MA" />`,
    `<meta property="og:locale:alternate" content="ar_MA" />`,
    `<meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtmlAttr(seo.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtmlAttr(ogImageUrl)}" />`,
    `<script type="application/ld+json">${jsonLd}</script>`,
  ].join('\n    ');

  return html
    .replace(/<title>[^<]*<\/title>/, `<title>${escapeHtmlAttr(seo.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/,
      `<meta name="description" content="${escapeHtmlAttr(seo.description)}" />`
    )
    .replace(
      /<meta property="og:title" content="[^"]*" \/>/,
      `<meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`
    )
    .replace(
      /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/,
      `<meta property="og:description" content="${escapeHtmlAttr(seo.description)}" />`
    )
    .replace(
      /<meta\s+property="og:image"\s+content="[^"]*"\s*\/>/,
      ''
    )
    .replace(
      /<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/>/,
      ''
    )
    .replace('</head>', `    ${metaTags}\n  </head>`);
}

export function buildSitemapXml(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const routes = [
    ...Object.keys(STATIC_ROUTE_SEO).filter(
      (route) => route !== '/portal' && route !== '/admin'
    ),
    ...LOTS_SEED.map((lot) => `/expertises/${lot.slug}`),
  ];

  const urls = routes
    .map((route) => {
      const loc = `${cleanBase}${route}`;
      return `  <url>
    <loc>${loc}</loc>
    <xhtml:link rel="alternate" hreflang="fr" href="${loc}" />
    <xhtml:link rel="alternate" hreflang="ar" href="${loc}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${loc}" />
    <changefreq>weekly</changefreq>
  </url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>`;
}

export function buildRobotsTxt(baseUrl: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  return `User-agent: *
Allow: /
Disallow: /admin
Disallow: /portal
Disallow: /api/

Sitemap: ${cleanBase}/sitemap.xml
`;
}
