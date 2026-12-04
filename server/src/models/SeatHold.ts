import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type HoldStatus = 'ACTIVE' | 'CONFIRMED' | 'EXPIRED' | 'RELEASED';

export interface HeldSeatItem {
  sectionId: Types.ObjectId;
  sectionCode: string;
  sectionName: string;
  row: number;
  seat: number;
  unitPrice: number;
}

export interface SeatHoldDocument extends Document {
  matchId: Types.ObjectId;
  userId?: Types.ObjectId;
  /** SHA-256 hash of the guest hold token (never store raw token). */
  guestTokenHash?: string;
  seats: HeldSeatItem[];
  subtotal: number;
  serviceFee: number;
  totalAmount: number;
  currency: 'EUR';
  status: HoldStatus;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const heldSeatSchema = new Schema<HeldSeatItem>(
  {
    sectionId: { type: Schema.Types.ObjectId, ref: 'StadiumSection', required: true },
    sectionCode: { type: String, required: true },
    sectionName: { type: String, required: true },
    row: { type: Number, required: true, min: 0 },
    seat: { type: Number, required: true, min: 0 },
    unitPrice: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const seatHoldSchema = new Schema<SeatHoldDocument>(
  {
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
    guestTokenHash: { type: String, default: undefined },
    seats: {
      type: [heldSeatSchema],
      required: true,
      validate: [(v: HeldSeatItem[]) => v.length >= 1 && v.length <= 6, 'Hold must contain 1 to 6 seats'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    serviceFee: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['EUR'], default: 'EUR', required: true },
    status: { type: String, enum: ['ACTIVE', 'CONFIRMED', 'EXPIRED', 'RELEASED'], default: 'ACTIVE', required: true },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

// Index: `{ matchId: 1, status: 1, expiresAt: 1 }` supports finding active/expired holds per match.
seatHoldSchema.index({ matchId: 1, status: 1, expiresAt: 1 });
// Index: `{ userId: 1, status: 1 }` supports looking up a user's active holds.
seatHoldSchema.index({ userId: 1, status: 1 });

export const SeatHoldModel: Model<SeatHoldDocument> =
  mongoose.models.SeatHold ?? mongoose.model<SeatHoldDocument>('SeatHold', seatHoldSchema);
