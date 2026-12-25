/**
 * Données de démonstration Taimako (fictives).
 *   npm run seed             → ajoute ou met à jour les données de démo
 *   npm run seed -- --clean  → supprime uniquement les données de démo
 * Mot de passe des comptes : variable SEED_PASSWORD (défaut « demo1234 »).
 */
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const categories = [
  ['sante', 'Santé'], ['education', 'Éducation'], ['urgence', 'Urgence'], ['mariage', 'Mariage'],
  ['funerailles', 'Funérailles'], ['projet', 'Projet communautaire'], ['religion', 'Religion'],
] as const;

const users = {
  admin:    { phone: '+22790000000', fullName: 'Admin Taimako', isStaff: true },
  aicha:    { phone: '+22790112233', fullName: 'Aïcha Issoufou', isVerified: true },
  ibrahim:  { phone: '+22791223344', fullName: 'Ibrahim Mahamadou' },
  fatou:    { phone: '+22796334455', fullName: 'Fatouma Abdou' },
  moussa:   { phone: '+22797445566', fullName: 'Moussa Harouna' },
  hadiza:   { phone: '+22793556677', fullName: 'Hadiza Oumarou' },
  boubacar: { phone: '+22798667788', fullName: 'Boubacar Seyni' },
};
type UserKey = keyof typeof users;

// [montant, donateur, moyen de paiement, message, anonyme]
type Gift = [number, string, string, string?, boolean?];

interface Demo {
  shortId: string; owner: UserKey; category: string; status: 'active' | 'closed';
  title: string; description: string; goal: number; beneficiary: string; gifts: Gift[];
}

const campaigns: Demo[] = [
  {
    shortId: 'aicha01e', owner: 'aicha', category: 'education', status: 'active',
    title: 'Frais de scolarité de Mariama (classe de 5e)',
    description: 'Mariama entre en 5e à Niamey. La collecte couvre l’inscription, l’uniforme et les fournitures de l’année.',
    goal: 200_000, beneficiary: 'Mariama Issoufou',
    gifts: [
      [25_000, 'Ibrahim M.', 'nita', 'Bon courage à Mariama !'], [10_000, 'Fatouma', 'airtel'],
      [15_000, '', 'moov', 'Pour les fournitures', true], [20_000, 'Moussa H.', 'zamani'],
      [5_000, 'Hadiza', 'airtel', 'Qu’Allah facilite'], [30_000, 'Boubacar S.', 'alizza'],
      [25_000, 'Oncle Sani', 'nita'], [20_000, '', 'bukata', '', true],
    ],
  },
  {
    shortId: 'boukoki2', owner: 'ibrahim', category: 'sante', status: 'active',
    title: 'Opération chirurgicale pour notre voisin à Boukoki',
    description: 'Notre voisin doit être opéré à l’Hôpital National de Niamey. La famille réunit les frais d’opération et de médicaments.',
    goal: 500_000, beneficiary: 'Famille Mahamadou',
    gifts: [
      [50_000, 'Aïcha I.', 'nita', 'Prompt rétablissement'], [25_000, 'Association du quartier', 'airtel'],
      [75_000, '', 'nita', '', true], [40_000, 'Fatouma A.', 'moov'], [20_000, 'Moussa', 'zamani'],
    ],
  },
  {
    shortId: 'zinder88', owner: 'fatou', category: 'urgence', status: 'active',
    title: 'Aide aux familles sinistrées des inondations à Zinder',
    description: 'Après les fortes pluies, plusieurs familles ont perdu leur maison. Nous achetons des vivres, des nattes et des bâches.',
    goal: 1_000_000, beneficiary: 'Comité de solidarité de Zinder',
    gifts: [
      [250_000, 'Ressortissants de Zinder', 'nita', 'Nous sommes avec vous'], [300_000, '', 'nita', '', true],
      [150_000, 'Boubacar S.', 'airtel'], [100_000, 'Hadiza O.', 'moov', 'Courage'],
      [80_000, 'Ibrahim M.', 'alizza'],
    ],
  },
  {
    shortId: 'mariage5', owner: 'moussa', category: 'mariage', status: 'active',
    title: 'Mariage de Moussa et Rahila',
    description: 'Famille et amis, participez à la cagnotte du mariage. Merci pour vos bénédictions.',
    goal: 300_000, beneficiary: 'Moussa Harouna',
    gifts: [
      [100_000, 'Les collègues', 'nita', 'Félicitations !'], [48_000, 'Tante Zeinab', 'airtel', 'Bonheur au foyer'],
      [20_000, 'Ali', 'zamani'],
    ],
  },
  {
    shortId: 'maradi12', owner: 'hadiza', category: 'projet', status: 'active',
    title: 'Un forage d’eau pour un village près de Maradi',
    description: 'Les femmes du village marchent plusieurs kilomètres pour chercher de l’eau. Ce forage servira à tout le village.',
    goal: 300_000, beneficiary: 'Comité villageois de l’eau',
    gifts: [[26_000, 'Hadiza O.', 'airtel', 'Premier pas'], [10_000, '', 'bukata', '', true]],
  },
  {
    shortId: 'agadez99', owner: 'boubacar', category: 'funerailles', status: 'closed',
    title: 'Soutien à la famille du défunt à Agadez',
    description: 'Collecte terminée pour accompagner la famille endeuillée. Qu’Allah lui fasse miséricorde.',
    goal: 150_000, beneficiary: 'Famille Seyni',
    gifts: [
      [60_000, 'Les amis du quartier', 'nita', 'Nos condoléances'], [50_000, '', 'airtel', '', true],
      [40_000, 'Aïcha I.', 'moov'],
    ],
  },
];

const updates = [
  ['aicha01e', 'Inscription payée', 'Merci à tous : l’inscription de Mariama est réglée. Il reste les fournitures.'],
  ['boukoki2', 'Date d’opération', 'La consultation est faite, nous attendons la date de l’intervention.'],
  ['zinder88', 'Première distribution', 'Les premiers sacs de riz et les bâches ont été remis aux familles.'],
];

async function clean() {
  const shortIds = campaigns.map((c) => c.shortId);
  const where = { campaign: { shortId: { in: shortIds } } };
  const phones = Object.values(users).map((u) => u.phone);
  await prisma.$transaction([
    prisma.payout.deleteMany({ where }),
    prisma.donation.deleteMany({ where }),
    prisma.campaign.deleteMany({ where: { shortId: { in: shortIds } } }),
    // on garde un compte de démo s'il a créé autre chose entre-temps
    prisma.user.deleteMany({
      where: { phone: { in: phones }, campaigns: { none: {} }, payoutsRequested: { none: {} } },
    }),
  ]);
  console.log('✓ Données de démo supprimées (les catégories sont conservées)');
}

async function seed() {
  const password = process.env.SEED_PASSWORD || 'demo1234';
  const passwordHash = await bcrypt.hash(password, 10);

  const categoryIds: Record<string, number> = {};
  for (const [slug, name] of categories) {
    const c = await prisma.category.upsert({ where: { slug }, update: { name }, create: { slug, name } });
    categoryIds[slug] = c.id;
  }

  const userIds = {} as Record<UserKey, string>;
  for (const [key, u] of Object.entries(users)) {
    const row = await prisma.user.upsert({
      where: { phone: u.phone }, update: {}, create: { ...u, passwordHash },
    });
    userIds[key as UserKey] = row.id;
  }

  const campaignIds: Record<string, number> = {};
  for (const [i, d] of campaigns.entries()) {
    const data = {
      ownerId: userIds[d.owner], categoryId: categoryIds[d.category], status: d.status,
      title: d.title, description: d.description, goalAmount: d.goal,
      beneficiaryName: d.beneficiary, beneficiaryPhone: users[d.owner].phone,
    };
    const c = await prisma.campaign.upsert({
      where: { shortId: d.shortId },
      update: data,
      create: { ...data, shortId: d.shortId, createdAt: new Date(Date.UTC(2026, 10, 1 + i)) },
    });
    campaignIds[d.shortId] = c.id;

    for (const [n, [amount, donorName, providerCode, message = '', isAnonymous = false]] of d.gifts.entries()) {
      const id = `demo_don_${d.shortId}_${n + 1}`;
      await prisma.donation.upsert({
        where: { id },
        update: {},
        create: {
          id, campaignId: c.id, amount, tipAmount: Math.round((amount * 3) / 100),
          donorName, donorPhone: '+22790112233', isAnonymous, message, providerCode,
          providerRef: 'DEMO', status: 'success',
          createdAt: new Date(Date.UTC(2026, 10, 2 + i + n, 9 + n)),
        },
      });
    }

    const agg = await prisma.donation.aggregate({
      where: { campaignId: c.id, status: 'success' }, _sum: { amount: true }, _count: { _all: true },
    });
    await prisma.campaign.update({
      where: { id: c.id },
      data: { collectedAmount: agg._sum?.amount ?? 0, donorsCount: agg._count._all },
    });
  }

  for (const [shortId, title, body] of updates) {
    const campaignId = campaignIds[shortId];
    const authorId = userIds[campaigns.find((c) => c.shortId === shortId)!.owner];
    if (!(await prisma.campaignUpdate.findFirst({ where: { campaignId, title } }))) {
      await prisma.campaignUpdate.create({ data: { campaignId, authorId, title, body } });
    }
  }

  const payouts = [
    { id: 'demo_retrait_1', shortId: 'aicha01e', owner: 'aicha' as UserKey, amount: 30_000, status: 'success' as const },
    { id: 'demo_retrait_2', shortId: 'agadez99', owner: 'boubacar' as UserKey, amount: 100_000, status: 'processing' as const },
  ];
  for (const p of payouts) {
    await prisma.payout.upsert({
      where: { id: p.id },
      update: {},
      create: {
        id: p.id, campaignId: campaignIds[p.shortId], requestedById: userIds[p.owner], amount: p.amount,
        providerCode: 'nita', destinationPhone: users[p.owner].phone, destinationName: users[p.owner].fullName,
        providerReference: 'DEMO', status: p.status,
        completedAt: p.status === 'success' ? new Date(Date.UTC(2026, 10, 20)) : null,
      },
    });
  }

  const kyc = {
    idType: 'cni' as const, idNumber: 'DEMO-000000', idFrontUrl: 'demo://recto',
    selfieUrl: 'demo://selfie', status: 'approved' as const, reviewedAt: new Date(),
  };
  await prisma.kYCDocument.upsert({
    where: { userId: userIds.aicha }, update: {}, create: { userId: userIds.aicha, ...kyc },
  });

  console.log('✓ Données de démo chargées');
  console.table(await prisma.campaign.findMany({
    where: { shortId: { in: campaigns.map((c) => c.shortId) } },
    orderBy: { createdAt: 'asc' },
    select: { shortId: true, goalAmount: true, collectedAmount: true, donorsCount: true, status: true },
  }));
  console.log(`Connexion : +22790112233 (ou un autre compte de démo), mot de passe : ${password}`);
}

(process.argv.includes('--clean') ? clean() : seed())
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
