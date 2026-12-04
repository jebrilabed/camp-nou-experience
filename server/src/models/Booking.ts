import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'CANCELLED' | 'EXPIRED';
export type PaymentStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

export interface BookedSeatItem {
  sectionId: Types.ObjectId;
  sectionCode: string;
  sectionName: string;
  row: number;
  seat: number;
  unitPrice: number;
}

export interface BookingDocument extends Document {
  reference: string;
  userId?: Types.ObjectId;
  /** SHA-256 hash of the guest lookup/ownership token for guest bookings. */
  guestTokenHash?: string;
  /** Idempotency key to prevent duplicate bookings on retried confirmation requests. */
  idempotencyKey?: string;
  matchId: Types.ObjectId;
  holdId: Types.ObjectId;
  seats: BookedSeatItem[];
  subtotal: number;
  serviceFees: number;
  totalAmount: number;
  currency: 'EUR';
  bookingStatus: BookingStatus;
  paymentStatus: PaymentStatus;
  customerInfo: {
    fullName: string;
    email: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const bookedSeatSchema = new Schema<BookedSeatItem>(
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

const bookingSchema = new Schema<BookingDocument>(
  {
    reference: { type: String, required: true, unique: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
    guestTokenHash: { type: String, default: undefined },
    idempotencyKey: { type: String, default: undefined },
    matchId: { type: Schema.Types.ObjectId, ref: 'Match', required: true },
    holdId: { type: Schema.Types.ObjectId, ref: 'SeatHold', required: true, unique: true },
    seats: {
      type: [bookedSeatSchema],
      required: true,
      validate: [(v: BookedSeatItem[]) => v.length >= 1 && v.length <= 6, 'Booking must contain 1 to 6 seats'],
    },
    subtotal: { type: Number, required: true, min: 0 },
    serviceFees: { type: Number, required: true, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['EUR'], default: 'EUR', required: true },
    bookingStatus: {
      type: String,
      enum: ['PENDING', 'CONFIRMED', 'CANCELLED', 'EXPIRED'],
      default: 'PENDING',
      required: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PAID', 'FAILED', 'REFUNDED'],
      default: 'PENDING',
      required: true,
    },
    customerInfo: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, lowercase: true, trim: true },
    },
  },
  { timestamps: true },
);

// Index: `reference` is unique for booking lookup by reference code.
// Index: `holdId` is unique to guarantee one booking per hold.
// Index: `idempotencyKey` (unique sparse) guarantees safe idempotent booking confirmation.
bookingSchema.index({ idempotencyKey: 1 }, { unique: true, sparse: true });
// Index: `{ userId: 1, createdAt: -1 }` serves paginated `GET /bookings/my` queries.
bookingSchema.index({ userId: 1, createdAt: -1 });
// Index: `{ matchId: 1, bookingStatus: 1 }` serves admin booking filters.
bookingSchema.index({ matchId: 1, bookingStatus: 1 });

export const BookingModel: Model<BookingDocument> =
  mongoose.models.Booking ?? mongoose.model<BookingDocument>('Booking', bookingSchema);
