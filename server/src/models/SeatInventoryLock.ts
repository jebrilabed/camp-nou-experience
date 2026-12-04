import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type SeatLockState = 'HELD' | 'BOOKED';

export interface SeatInventoryLockDocument extends Document {
  matchId: Types.ObjectId;
  sectionCode: string;
  row: number;
  seat: number;
  state: SeatLockState;
  holdId?: Types.ObjectId;
  bookingId?: Types.ObjectId;
  /** Set when state === 'HELD'; null when state === 'BOOKED'. Never relied upon solely via TTL. */
  expiresAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const seatInventoryLockSchema = new Schema<SeatInventoryLockDocument>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    sectionCode: { type: String, required: true, trim: true },
    row: { type: Number, required: true, min: 0 },
    seat: { type: Number, required: true, min: 0 },
    state: { type: String, enum: ['HELD', 'BOOKED'], required: true },
    holdId: { type: Schema.Types.ObjectId, ref: 'SeatHold', default: undefined },
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', default: undefined },
    expiresAt: { type: Date, default: null },
  },
  { timestamps: true },
);

// Index 1 (CRITICAL): Unique compound index prevents two users from holding or booking
// the exact same physical seat for the same match concurrently.
seatInventoryLockSchema.index({ matchId: 1, sectionCode: 1, row: 1, seat: 1 }, { unique: true });

// Index 2: Supports fast availability queries per match/section filtering out expired HELD locks.
seatInventoryLockSchema.index({ matchId: 1, sectionCode: 1, state: 1, expiresAt: 1 });

// Index 3: Supports fast cleanup/release/conversion of all locks belonging to a hold.
seatInventoryLockSchema.index({ holdId: 1 });

export const SeatInventoryLockModel: Model<SeatInventoryLockDocument> =
  mongoose.models.SeatInventoryLock ??
  mongoose.model<SeatInventoryLockDocument>('SeatInventoryLock', seatInventoryLockSchema);
