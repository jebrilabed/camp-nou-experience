import mongoose, { Schema, type Document, type Model } from 'mongoose';

export type SectionAvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'MAINTENANCE';

export interface StadiumSectionDocument extends Document {
  sectionCode: string;
  name: string;
  tier: {
    id: string;
    name: string;
    occupancyFactor: number;
  };
  category: string;
  basePrice: number;
  zoneFactor: number;
  centralFactor: number;
  totalRows: number;
  seatsPerRow: number;
  availabilityStatus: SectionAvailabilityStatus;
  isIllustrative: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const stadiumSectionSchema = new Schema<StadiumSectionDocument>(
  {
    sectionCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    tier: {
      id: { type: String, required: true, trim: true },
      name: { type: String, required: true, trim: true },
      occupancyFactor: { type: Number, required: true, min: 0, max: 1, default: 1 },
    },
    category: { type: String, required: true, trim: true },
    basePrice: { type: Number, required: true, min: 0 },
    zoneFactor: { type: Number, required: true, min: 0.1, default: 1 },
    centralFactor: { type: Number, required: true, min: 0.1, default: 1 },
    totalRows: { type: Number, required: true, min: 1, max: 200 },
    seatsPerRow: { type: Number, required: true, min: 1, max: 200 },
    availabilityStatus: {
      type: String,
      enum: ['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE'],
      default: 'AVAILABLE',
      required: true,
    },
    isIllustrative: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

// Index: `sectionCode` is unique for fast section lookups independent of 3D geometry.
// Index: `{ 'tier.id': 1, availabilityStatus: 1 }` supports filtering active sections by tier.
stadiumSectionSchema.index({ 'tier.id': 1, availabilityStatus: 1 });

export const StadiumSectionModel: Model<StadiumSectionDocument> =
  mongoose.models.StadiumSection ?? mongoose.model<StadiumSectionDocument>('StadiumSection', stadiumSectionSchema);
