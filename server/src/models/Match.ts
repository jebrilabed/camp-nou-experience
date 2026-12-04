import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type MatchStatus = 'SCHEDULED' | 'POSTPONED' | 'CANCELLED' | 'COMPLETED';
export type SalesStatus = 'OPEN' | 'PAUSED' | 'SOLD_OUT' | 'CLOSED';

export interface MatchPricingConfig {
  priceMultiplier: number;
  serviceFeePerTicket: number;
  currency: 'EUR';
  tierOverrides?: Record<string, number>;
  sectionOverrides?: Record<string, number>;
}

export interface MatchDocument extends Document {
  code: string;
  homeTeam: string;
  awayTeam: string;
  competition: string;
  matchDate: Date;
  kickoffTime: string;
  displayDate: string;
  stadium: string;
  status: MatchStatus;
  salesStatus: SalesStatus;
  pricingConfig: MatchPricingConfig;
  /** Demo-only occupancy hint for initial seed (0..1); live availability comes from SeatInventoryLock. */
  demand: number;
  isDemoData: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const matchPricingSchema = new Schema<MatchPricingConfig>(
  {
    priceMultiplier: { type: Number, required: true, min: 0.1, default: 1 },
    serviceFeePerTicket: { type: Number, required: true, min: 0, default: 4 },
    currency: { type: String, enum: ['EUR'], default: 'EUR', required: true },
    tierOverrides: { type: Schema.Types.Mixed, default: undefined },
    sectionOverrides: { type: Schema.Types.Mixed, default: undefined },
  },
  { _id: false },
);

const matchSchema = new Schema<MatchDocument>(
  {
    code: { type: String, required: true, unique: true, trim: true },
    homeTeam: { type: String, required: true, trim: true, default: 'FC Barcelona' },
    awayTeam: { type: String, required: true, trim: true },
    competition: { type: String, required: true, trim: true },
    matchDate: { type: Date, required: true },
    kickoffTime: { type: String, required: true, trim: true },
    displayDate: { type: String, required: true, trim: true },
    stadium: { type: String, required: true, trim: true, default: 'Spotify Camp Nou' },
    status: {
      type: String,
      enum: ['SCHEDULED', 'POSTPONED', 'CANCELLED', 'COMPLETED'],
      default: 'SCHEDULED',
      required: true,
    },
    salesStatus: {
      type: String,
      enum: ['OPEN', 'PAUSED', 'SOLD_OUT', 'CLOSED'],
      default: 'OPEN',
      required: true,
    },
    pricingConfig: { type: matchPricingSchema, required: true },
    demand: { type: Number, min: 0, max: 1, default: 0.5 },
    isDemoData: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

// Index: `code` is unique for stable API lookups (e.g. m1..m5) alongside Mongo _id.
// Index: `{ matchDate: 1, salesStatus: 1 }` supports sorted match listings filtered by salesStatus.
matchSchema.index({ matchDate: 1, salesStatus: 1 });

export const MatchModel: Model<MatchDocument> =
  mongoose.models.Match ?? mongoose.model<MatchDocument>('Match', matchSchema);
