import { connectDb, disconnectDb } from '../config/db.js';
import { env } from '../config/env.js';
import { MatchModel, SeatInventoryLockModel, StadiumSectionModel } from '../models/index.js';

/**
 * Deterministic demo occupancy hash (mirrors frontend illustrative seed)
 * so initial seeded demo bookings are reproducible across environments.
 */
function hash01(s: string): number {
  let x = 2166136261;
  for (let i = 0; i < s.length; i++) {
    x ^= s.charCodeAt(i);
    x = Math.imul(x, 16777619);
  }
  x ^= x >>> 13;
  x = Math.imul(x, 1274126177);
  return (((x ^ (x >>> 16)) >>> 0) % 1000) / 1000;
}

export const DEMO_MATCHES = [
  {
    code: 'm1',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Real Madrid',
    competition: 'La Liga',
    matchDate: new Date('2026-12-20T20:00:00Z'),
    kickoffTime: '21:00',
    displayDate: 'Sat 20 Dec 2026 · 21:00',
    stadium: 'Spotify Camp Nou',
    status: 'SCHEDULED' as const,
    salesStatus: 'OPEN' as const,
    pricingConfig: { priceMultiplier: 1.9, serviceFeePerTicket: 4, currency: 'EUR' as const },
    demand: 0.93,
    isDemoData: true,
  },
  {
    code: 'm2',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Bayern München',
    competition: 'UEFA Champions League',
    matchDate: new Date('2027-02-10T20:00:00Z'),
    kickoffTime: '21:00',
    displayDate: 'Wed 10 Feb 2027 · 21:00',
    stadium: 'Spotify Camp Nou',
    status: 'SCHEDULED' as const,
    salesStatus: 'OPEN' as const,
    pricingConfig: { priceMultiplier: 1.6, serviceFeePerTicket: 4, currency: 'EUR' as const },
    demand: 0.85,
    isDemoData: true,
  },
  {
    code: 'm3',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Atlético de Madrid',
    competition: 'La Liga',
    matchDate: new Date('2027-02-21T17:30:00Z'),
    kickoffTime: '18:30',
    displayDate: 'Sun 21 Feb 2027 · 18:30',
    stadium: 'Spotify Camp Nou',
    status: 'SCHEDULED' as const,
    salesStatus: 'OPEN' as const,
    pricingConfig: { priceMultiplier: 1.25, serviceFeePerTicket: 4, currency: 'EUR' as const },
    demand: 0.7,
    isDemoData: true,
  },
  {
    code: 'm4',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Athletic Club',
    competition: 'Copa del Rey',
    matchDate: new Date('2027-03-04T20:30:00Z'),
    kickoffTime: '21:30',
    displayDate: 'Thu 4 Mar 2027 · 21:30',
    stadium: 'Spotify Camp Nou',
    status: 'SCHEDULED' as const,
    salesStatus: 'OPEN' as const,
    pricingConfig: { priceMultiplier: 0.9, serviceFeePerTicket: 4, currency: 'EUR' as const },
    demand: 0.45,
    isDemoData: true,
  },
  {
    code: 'm5',
    homeTeam: 'FC Barcelona',
    awayTeam: 'Sevilla FC',
    competition: 'La Liga',
    matchDate: new Date('2027-03-20T15:15:00Z'),
    kickoffTime: '16:15',
    displayDate: 'Sat 20 Mar 2027 · 16:15',
    stadium: 'Spotify Camp Nou',
    status: 'SCHEDULED' as const,
    salesStatus: 'OPEN' as const,
    pricingConfig: { priceMultiplier: 0.85, serviceFeePerTicket: 4, currency: 'EUR' as const },
    demand: 0.38,
    isDemoData: true,
  },
];

const TIERS = [
  { id: 'lower', name: 'Lower ring', basePrice: 185, occupancyFactor: 1 },
  { id: 'middle', name: 'Middle ring', basePrice: 120, occupancyFactor: 0.88 },
  { id: 'upper', name: 'Upper ring', basePrice: 70, occupancyFactor: 0.72 },
] as const;

const ZONE_BY_SECTOR = [
  'Gol Nord',
  'Tribuna',
  'Tribuna',
  'Tribuna',
  'Tribuna',
  'Gol Sud',
  'Gol Sud',
  'Lateral',
  'Lateral',
  'Lateral',
  'Lateral',
  'Gol Nord',
] as const;

const ZONE_FACTOR: Record<string, number> = {
  Tribuna: 1.3,
  Lateral: 1,
  'Gol Nord': 0.8,
  'Gol Sud': 0.8,
};

const CENTRAL_SECTORS = [2, 3, 8, 9];
const TOTAL_ROWS = 12;
const SEATS_PER_ROW = 16;

export function buildIllustrativeSections() {
  const sections = [];
  for (let tierIndex = 0; tierIndex < TIERS.length; tierIndex++) {
    const tier = TIERS[tierIndex];
    for (let sectorIndex = 0; sectorIndex < 12; sectorIndex++) {
      const sectionCode = String((tierIndex + 1) * 100 + sectorIndex + 1);
      const category = ZONE_BY_SECTOR[sectorIndex];
      sections.push({
        sectionCode,
        name: `${category} · ${tier.name} · ${sectionCode}`,
        tier: { id: tier.id, name: tier.name, occupancyFactor: tier.occupancyFactor },
        category,
        basePrice: tier.basePrice,
        zoneFactor: ZONE_FACTOR[category],
        centralFactor: CENTRAL_SECTORS.includes(sectorIndex) ? 1.12 : 1,
        totalRows: TOTAL_ROWS,
        seatsPerRow: SEATS_PER_ROW,
        availabilityStatus: 'AVAILABLE' as const,
        isIllustrative: true,
      });
    }
  }
  return sections;
}

export async function seedDemoData(options: { seedLocks?: boolean } = {}): Promise<{
  matchesCount: number;
  sectionsCount: number;
  locksInserted: number;
}> {
  const { seedLocks = true } = options;

  const sectionsData = buildIllustrativeSections();
  for (const sec of sectionsData) {
    await StadiumSectionModel.updateOne(
      { sectionCode: sec.sectionCode },
      { $setOnInsert: sec },
      { upsert: true },
    );
  }

  for (const m of DEMO_MATCHES) {
    await MatchModel.updateOne({ code: m.code }, { $setOnInsert: m }, { upsert: true });
  }

  let locksInserted = 0;
  if (seedLocks) {
    const matches = await MatchModel.find({ isDemoData: true });
    const sections = await StadiumSectionModel.find({ isIllustrative: true });

    for (const match of matches) {
      const existingCount = await SeatInventoryLockModel.countDocuments({ matchId: match._id });
      if (existingCount > 0) continue;

      const locksToInsert: Array<{
        matchId: typeof match._id;
        sectionCode: string;
        row: number;
        seat: number;
        state: 'BOOKED';
        expiresAt: null;
      }> = [];

      for (const sec of sections) {
        const soldOutSection = hash01(match.code + sec.sectionCode) < match.demand * 0.12;
        for (let r = 0; r < sec.totalRows; r++) {
          for (let s = 0; s < sec.seatsPerRow; s++) {
            const taken =
              soldOutSection ||
              hash01(`${match.code}${sec.sectionCode}-${r}-${s}`) < match.demand * sec.tier.occupancyFactor;
            if (taken) {
              locksToInsert.push({
                matchId: match._id,
                sectionCode: sec.sectionCode,
                row: r,
                seat: s,
                state: 'BOOKED',
                expiresAt: null,
              });
            }
          }
        }
      }

      if (locksToInsert.length > 0) {
        await SeatInventoryLockModel.insertMany(locksToInsert, { ordered: false });
        locksInserted += locksToInsert.length;
      }
    }
  }

  return {
    matchesCount: await MatchModel.countDocuments(),
    sectionsCount: await StadiumSectionModel.countDocuments(),
    locksInserted,
  };
}

// Allow running directly via `npm run seed:data`
const isDirectRun = process.argv[1]?.endsWith('seedData.ts') || process.argv[1]?.endsWith('seedData.js');
if (isDirectRun) {
  connectDb(env.MONGODB_URI)
    .then(() => seedDemoData({ seedLocks: true }))
    .then((res) => {
      console.log('Seeded demo data (illustrative, non-official):', res);
      return disconnectDb();
    })
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
