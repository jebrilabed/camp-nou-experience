import mongoose from 'mongoose';
import {
  MatchModel,
  SeatInventoryLockModel,
  StadiumSectionModel,
  type MatchDocument,
} from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { calculateSectionUnitPrice } from './pricing.service.js';

const LOW_AVAILABILITY_THRESHOLD = 40;

export async function resolveMatch(idOrCode: string): Promise<MatchDocument> {
  const query = mongoose.isValidObjectId(idOrCode) ? { _id: idOrCode } : { code: idOrCode };
  const match = await MatchModel.findOne(query);
  if (!match) {
    throw new AppError(404, 'NOT_FOUND', `Match "${idOrCode}" not found`);
  }
  return match;
}

export async function listMatches(params: {
  page: number;
  limit: number;
  salesStatus?: string;
}) {
  const filter: Record<string, unknown> = {};
  if (params.salesStatus) filter.salesStatus = params.salesStatus;

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    MatchModel.find(filter).sort({ matchDate: 1 }).skip(skip).limit(params.limit).lean(),
    MatchModel.countDocuments(filter),
  ]);

  return {
    items: items.map((m) => ({
      id: m._id.toString(),
      code: m.code,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      competition: m.competition,
      matchDate: m.matchDate,
      kickoffTime: m.kickoffTime,
      displayDate: m.displayDate,
      stadium: m.stadium,
      status: m.status,
      salesStatus: m.salesStatus,
      pricingConfig: m.pricingConfig,
      demand: m.demand,
      isDemoData: m.isDemoData,
    })),
    meta: {
      page: params.page,
      limit: params.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / params.limit)),
    },
  };
}

export async function getMatchById(idOrCode: string) {
  const m = await resolveMatch(idOrCode);
  return {
    id: m._id.toString(),
    code: m.code,
    homeTeam: m.homeTeam,
    awayTeam: m.awayTeam,
    competition: m.competition,
    matchDate: m.matchDate,
    kickoffTime: m.kickoffTime,
    displayDate: m.displayDate,
    stadium: m.stadium,
    status: m.status,
    salesStatus: m.salesStatus,
    pricingConfig: m.pricingConfig,
    demand: m.demand,
    isDemoData: m.isDemoData,
  };
}

export async function getMatchSectionsWithStats(idOrCode: string) {
  const match = await resolveMatch(idOrCode);
  const sections = await StadiumSectionModel.find().sort({ sectionCode: 1 }).lean();
  const now = new Date();

  // Aggregate active locks per sectionCode (BOOKED or non-expired HELD)
  const lockCounts = await SeatInventoryLockModel.aggregate<{ _id: string; taken: number }>([
    {
      $match: {
        matchId: match._id,
        $or: [{ state: 'BOOKED' }, { state: 'HELD', expiresAt: { $gt: now } }],
      },
    },
    { $group: { _id: '$sectionCode', taken: { $sum: 1 } } },
  ]);

  const takenBySection = new Map(lockCounts.map((c) => [c._id, c.taken]));

  return sections.map((sec) => {
    const total = sec.totalRows * sec.seatsPerRow;
    const taken = takenBySection.get(sec.sectionCode) ?? 0;
    const free = sec.availabilityStatus === 'AVAILABLE' ? Math.max(0, total - taken) : 0;
    const price = calculateSectionUnitPrice(match, sec);
    const status =
      sec.availabilityStatus !== 'AVAILABLE' || free === 0
        ? ('sold' as const)
        : free < LOW_AVAILABILITY_THRESHOLD
          ? ('low' as const)
          : ('ok' as const);

    return {
      id: sec._id.toString(),
      sectionCode: sec.sectionCode,
      name: sec.name,
      tier: sec.tier,
      category: sec.category,
      totalRows: sec.totalRows,
      seatsPerRow: sec.seatsPerRow,
      availabilityStatus: sec.availabilityStatus,
      isIllustrative: sec.isIllustrative,
      stats: {
        free,
        total,
        price,
        status,
      },
    };
  });
}
