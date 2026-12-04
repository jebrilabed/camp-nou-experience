import mongoose, { Schema, type Document, type Model, type Types } from 'mongoose';

export type PaymentProvider = 'MOCK';
export type PaymentRecordStatus = 'PENDING' | 'SUCCEEDED' | 'FAILED';

export interface PaymentDocument extends Document {
  bookingId: Types.ObjectId;
  provider: PaymentProvider;
  providerTransactionId: string;
  amount: number;
  currency: 'EUR';
  status: PaymentRecordStatus;
  isSimulated: boolean;
  /** Non-sensitive metadata only. Never store PAN/card numbers or CVV. */
  metadata?: {
    label?: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

const paymentSchema = new Schema<PaymentDocument>(
  {
    bookingId: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    provider: { type: String, enum: ['MOCK'], default: 'MOCK', required: true },
    providerTransactionId: { type: String, required: true, unique: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, enum: ['EUR'], default: 'EUR', required: true },
    status: { type: String, enum: ['PENDING', 'SUCCEEDED', 'FAILED'], default: 'PENDING', required: true },
    isSimulated: { type: Boolean, default: true, required: true },
    metadata: {
      label: { type: String, trim: true },
    },
  },
  { timestamps: true },
);

// Index: `{ bookingId: 1 }` links payments to bookings.
paymentSchema.index({ bookingId: 1 });

export const PaymentModel: Model<PaymentDocument> =
  mongoose.models.Payment ?? mongoose.model<PaymentDocument>('Payment', paymentSchema);
