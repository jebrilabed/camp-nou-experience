import mongoose from 'mongoose';
import { BookingModel, MatchModel, StadiumSectionModel } from '../models/index.js';
import { AppError } from '../utils/errors.js';
import { resolveMatch } from './match.service.js';
import { resolveSection } from './reservation.service.js';

export async function createMatch(data: Record<string, unknown>) {
  const existing = await MatchModel.findOne({ code: data.code });
  if (existing) throw new AppError(409, 'CONFLICT', `Match code "${data.code}" already exists`);
  return MatchModel.create(data);
}

export async function updateMatch(idOrCode: string, data: Record<string, unknown>) {
  const match = await resolveMatch(idOrCode);
  Object.assign(match, data);
  await match.save();
  return match;
}

export async function deleteMatch(idOrCode: string) {
  const match = await resolveMatch(idOrCode);
  await match.deleteOne();
  return { deleted: true, id: match._id.toString() };
}

export async function updateMatchSalesStatus(idOrCode: string, salesStatus: 'OPEN' | 'PAUSED' | 'SOLD_OUT' | 'CLOSED') {
  const match = await resolveMatch(idOrCode);
  match.salesStatus = salesStatus;
  await match.save();
  return match;
}

export async function listSections() {
  return StadiumSectionModel.find().sort({ sectionCode: 1 }).lean();
}

export async function createSection(data: Record<string, unknown>) {
  const existing = await StadiumSectionModel.findOne({ sectionCode: data.sectionCode });
  if (existing) throw new AppError(409, 'CONFLICT', `Section "${data.sectionCode}" already exists`);
  return StadiumSectionModel.create(data);
}

export async function updateSection(idOrCode: string, data: Record<string, unknown>) {
  const section = await resolveSection(idOrCode);
  Object.assign(section, data);
  await section.save();
  return section;
}

export async function deleteSection(idOrCode: string) {
  const section = await resolveSection(idOrCode);
  await section.deleteOne();
  return { deleted: true, id: section._id.toString() };
}

export async function listAllBookings(params: {
  page: number;
  limit: number;
  matchId?: string;
  bookingStatus?: string;
}) {
  const filter: Record<string, unknown> = {};
  if (params.matchId) {
    filter.matchId = mongoose.isValidObjectId(params.matchId)
      ? params.matchId
      : (await resolveMatch(params.matchId))._id;
  }
  if (params.bookingStatus) {
    filter.bookingStatus = params.bookingStatus;
  }

  const skip = (params.page - 1) * params.limit;
  const [items, total] = await Promise.all([
    BookingModel.find(filter).sort({ createdAt: -1 }).skip(skip).limit(params.limit).lean(),
    BookingModel.countDocuments(filter),
  ]);

  return {
    items: items.map((b) => ({
      id: b._id.toString(),
      reference: b.reference,
      userId: b.userId?.toString(),
      matchId: b.matchId.toString(),
      seats: b.seats,
      subtotal: b.subtotal,
      serviceFees: b.serviceFees,
      totalAmount: b.totalAmount,
      currency: b.currency,
      bookingStatus: b.bookingStatus,
      paymentStatus: b.paymentStatus,
      customerInfo: b.customerInfo,
      createdAt: b.createdAt,
    })),
    meta: { page: params.page, limit: params.limit, total, totalPages: Math.max(1, Math.ceil(total / params.limit)) },
  };
}
