import type { MaterialReference, PartnerSupplier } from './types.ts';

/**
 * Editable library of reference architectural façade & finishing materials.
 * Note: standards listed below are product/system reference standards defined
 * by manufacturers and European norms — NOT company-level ISO certifications.
 */
export const MATERIALS_SEED: MaterialReference[] = [
  {
    id: 'mat_fibrociment_ventile',
    slug: 'fibrociment-bardage-ventile',
    category: 'fibrociment',
    categoryLabelFr: 'Fibrociment',
    categoryLabelAr: 'الفيبروسمنت',
    nameFr: 'Panneaux Fibrociment — Bardage Extérieur Ventilé',
    nameAr: 'ألواح الفيبروسمنت — تكسية واجهات مهواة',
    brandOrSupplier: 'Fibrociment Architecturale (Système Ventilé)',
    shortSpecFr:
      'Panneaux fibre-ciment haute densité de type NT sans amiante montés sur ossature ventilée avec lame d’air continue. Haute tenue UV, gel et intempéries.',
    shortSpecAr:
      'ألواح فيبروسمنت عالية الكثافة من نوع NT خالية من الأسبستوس، مثبتة على هيكل مهوى مع فجوة هوائية مستمرة. مقاومة عالية للأشعة فوق البنفسجية والعوامل الجوية.',
    fireRating: 'A2-s1,d0',
    standards: ['EN 13501-1', 'NF EN 494', 'EN 12467'],
    thicknessOrDimensions: '8 mm / 12 mm · jusqu’à 1250 × 3050 mm',
    applicationsFr:
      'Façades ventilées tertiaires, équipements publics, logements collectifs R+, soubassements exposés et habillage de balcons.',
    applicationsAr:
      'واجهات مهواة للمباني الإدارية والمرافق العمومية، الإقامات السكنية، الواجهات المعرضة للطقس وتكسية الشرفات.',
    relatedLotIds: ['habillage_exterieur_facade', 'revetements_muraux'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'mat_alucobond_plus',
    slug: 'alucobond-plus-acp',
    category: 'alucobond',
    categoryLabelFr: 'Alucobond®',
    categoryLabelAr: 'ألوكوبوند®',
    nameFr: 'Alucobond® PLUS — Composite Aluminium ACP',
    nameAr: 'Alucobond® PLUS — ألواح الألمنيوم المركب ACP',
    brandOrSupplier: 'Alucobond® (3A Composites)',
    shortSpecFr:
      'Panneau composite aluminium à âme minérale ignifuge pour façades architecturales, usinage par fraisage-pliage (cassettes) avec excellente planéité et stabilité chromatique.',
    shortSpecAr:
      'ألواح مركبة من الألمنيوم بقلب معدني مقاوم للهب للواجهات المعمارية، قابلة للتشكيل والطي الدقيق (كاسيت) مع استواء عالٍ وثبات للألوان.',
    fireRating: 'B-s1,d0',
    standards: ['EN 13501-1', 'EN 485-2', 'PVDF / FEVE'],
    thicknessOrDimensions: '3 mm / 4 mm · laizes 1000 à 1500 mm',
    applicationsFr:
      'Habillage de sièges d’entreprises, showrooms, immeubles commerciaux, bandeaux de façade, auvents et enseignes intégrées.',
    applicationsAr:
      'تكسية مقرات الشركات، صالات العرض، المباني التجارية، أشرطة الواجهات والمظلات المعمارية.',
    relatedLotIds: ['habillage_exterieur_facade'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'mat_alucobond_a2',
    slug: 'alucobond-a2-incombustible',
    category: 'alucobond',
    categoryLabelFr: 'Alucobond®',
    categoryLabelAr: 'ألوكوبوند®',
    nameFr: 'Alucobond® A2 — Composite Aluminium Incombustible',
    nameAr: 'Alucobond® A2 — ألواح ألمنيوم مركب غير قابل للاشتعال',
    brandOrSupplier: 'Alucobond® (3A Composites)',
    shortSpecFr:
      'Panneau composite aluminium de référence à âme minérale haute charge pour exigences sécurité incendie renforcées. Usinage cassettes précises et fixation invisible sur rail.',
    shortSpecAr:
      'ألواح ألمنيوم مركب بقلب معدني عالي الأداء لمتطلبات السلامة الصارمة ضد الحريق، بتثبيت مخفي على سكة معدنية وتصنيع دقيق للكاسيت.',
    fireRating: 'A2-s1,d0',
    standards: ['EN 13501-1', 'EN 485-2', 'Exigence ERP / IGH'],
    thicknessOrDimensions: '4 mm · laizes 1000 / 1250 / 1500 mm',
    applicationsFr:
      'Façades grande hauteur, hôpitaux, hôtels, établissements recevant du public (ERP) et marchés publics soumis à classement A2.',
    applicationsAr:
      'واجهات الأبراج والمباني العالية، المستشفيات، الفنادق، المرافق العمومية والصفقات الخاضعة لمعيار A2.',
    relatedLotIds: ['habillage_exterieur_facade'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'mat_mur_rideau_alu',
    slug: 'mur-rideau-aluminium-en-13830',
    category: 'mur_rideau',
    categoryLabelFr: 'Mur-rideau',
    categoryLabelAr: 'الواجهة الزجاجية الستائرية',
    nameFr: 'Mur-rideau Aluminium — Systèmes VEC & Capot-Serreur',
    nameAr: 'واجهة زجاجية ستائرية بالألمنيوم — نظام VEC وغطاء التثبيت',
    brandOrSupplier: 'Aluminium du Maroc / Systèmes Alliage 6060',
    shortSpecFr:
      'Façade rideau vitrée en profilés aluminium alliage 6060 T5/T6 à rupture de pont thermique. Finition thermolaquée bord de mer ou anodisée selon exposition climatique.',
    shortSpecAr:
      'واجهة ستائرية زجاجية بمقاطع ألمنيوم سبيكة 6060 T5/T6 عازلة للحرارة، مع تشطيب حراري مقاوم للمناخ الساحلي أو أنودة حسب موقع المشروع.',
    fireRating: 'A1 (profilé alu)',
    standards: ['EN 13830', 'Alliage 6060', 'QUALICOAT (Seaside)', 'QUALANOD'],
    thicknessOrDimensions: 'Montants 50 / 52 mm · vitrage isolant 28 à 44 mm',
    applicationsFr:
      'Immeubles de bureaux, halls d’accueil panoramiques, galeries commerciales, façades vitrées continues et vérandas architecturales.',
    applicationsAr:
      'مباني المكاتب، بهوات الاستقبال البانورامية، المراكز التجارية والواجهات الزجاجية المستمرة.',
    relatedLotIds: ['menuiserie_aluminium', 'habillage_exterieur_facade'],
    active: true,
    sortOrder: 4,
  },
  {
    id: 'mat_trespa_hpl',
    slug: 'trespa-meteon-hpl',
    category: 'trespa_hpl',
    categoryLabelFr: 'Trespa® HPL',
    categoryLabelAr: 'Trespa® HPL',
    nameFr: 'Trespa® Meteon® — Panneaux Stratifiés Haute Pression (HPL)',
    nameAr: 'Trespa® Meteon® — ألواح الضغط العالي المصفحة (HPL)',
    brandOrSupplier: 'Trespa®',
    shortSpecFr:
      'Panneaux compacts stratifiés haute pression (HPL) à surface décorative EBC résistante aux chocs, rayures, graffitis et UV. Disponible en décors bois, minéraux et unis.',
    shortSpecAr:
      'ألواح مدمجة مصفحة بالضغط العالي (HPL) بسطح مقاوم للصدمات والخدوش والأشعة فوق البنفسجية. متوفرة بتشطيبات خشبية ومعدنية وألوان موحدة.',
    fireRating: 'B-s1,d0 (FR) / D-s2,d0',
    standards: ['EN 438-6', 'EN 13501-1', 'Résistance UV EBC'],
    thicknessOrDimensions: '6 mm / 8 mm / 10 mm · jusqu’à 2130 × 4270 mm',
    applicationsFr:
      'Bardage ventilé résidentiel haut de gamme, façades scolaires et cliniques, sous-faces de toiture, garde-corps et touches bois sans entretien.',
    applicationsAr:
      'تكسية واجهات الفلل والإقامات الفاخرة، المؤسسات التعليمية والصحية، أسقف المظلات وحلول المظهر الخشبي بدون صيانة.',
    relatedLotIds: ['habillage_exterieur_facade', 'revetements_muraux'],
    active: true,
    sortOrder: 5,
  },
];

export const PARTNERS_SEED: PartnerSupplier[] = [
  {
    id: 'prt_alucobond',
    slug: 'alucobond-3a-composites',
    name: 'Alucobond® (3A Composites)',
    roleFr: 'Fabricant de référence — Panneaux ACP',
    roleAr: 'مُصنّع مرجعي — ألواح الألمنيوم المركب',
    specialtyFr: 'Gammes Alucobond® PLUS et Alucobond® A2 pour façades architecturales et usinage cassettes.',
    specialtyAr: 'مجموعات Alucobond® PLUS وAlucobond® A2 للواجهات المعمارية وتصنيع الكاسيت.',
    origin: 'Allemagne / Europe',
    materialSlugs: ['alucobond-plus-acp', 'alucobond-a2-incombustible'],
    active: true,
    sortOrder: 1,
  },
  {
    id: 'prt_trespa',
    slug: 'trespa-hpl',
    name: 'Trespa®',
    roleFr: 'Fabricant de référence — Panneaux HPL',
    roleAr: 'مُصنّع مرجعي — ألواح الضغط العالي HPL',
    specialtyFr: 'Panneaux stratifiés haute pression Meteon® conçus pour la tenue extérieure UV et chocs.',
    specialtyAr: 'ألواح Meteon® المصفحة بالضغط العالي والمصممة لمقاومة الصدمات والعوامل الخارجية.',
    origin: 'Pays-Bas / Europe',
    materialSlugs: ['trespa-meteon-hpl'],
    active: true,
    sortOrder: 2,
  },
  {
    id: 'prt_aluminium_du_maroc',
    slug: 'aluminium-du-maroc',
    name: 'Aluminium du Maroc',
    roleFr: 'Extrudeur & Systémier Aluminium',
    roleAr: 'مورّد أنظمة ومقاطع الألمنيوم المعماري',
    specialtyFr: 'Profilés architecturaux alliage 6060, systèmes murs-rideaux et menuiseries RPT certifiés QUALICOAT / QUALANOD.',
    specialtyAr: 'مقاطع ألمنيوم معمارية 6060 وأنظمة واجهات ستائرية ونوافذ عازلة للحرارة وفق QUALICOAT / QUALANOD.',
    origin: 'Maroc (Tanger)',
    materialSlugs: ['mur-rideau-aluminium-en-13830'],
    active: true,
    sortOrder: 3,
  },
  {
    id: 'prt_fibrociment',
    slug: 'fibrociment-architectural',
    name: 'Filière Fibrociment NT',
    roleFr: 'Systèmes de Bardage Ventilé',
    roleAr: 'أنظمة تكسية الواجهات المهواة',
    specialtyFr: 'Panneaux fibre-ciment classe A2-s1,d0 conformes NF EN 494 / EN 12467 avec ossatures aluminium ventilées.',
    specialtyAr: 'ألواح فيبروسمنت فئة A2-s1,d0 مطابقة لمعايير NF EN 494 / EN 12467 مع هياكل ألمنيوم مهواة.',
    origin: 'Europe / Distribution Maroc',
    materialSlugs: ['fibrociment-bardage-ventile'],
    active: true,
    sortOrder: 4,
  },
];
