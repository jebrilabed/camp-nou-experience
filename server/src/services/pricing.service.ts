import type { MatchDocument, StadiumSectionDocument } from '../models/index.js';

export const MAX_SEATS_PER_BOOKING = 6;

export function calculateSectionUnitPrice(
  match: Pick<MatchDocument, 'pricingConfig'>,
  section: Pick<StadiumSectionDocument, 'sectionCode' | 'tier' | 'basePrice' | 'zoneFactor' | 'centralFactor'>,
): number {
  const sectionOverride = match.pricingConfig.sectionOverrides?.[section.sectionCode];
  if (typeof sectionOverride === 'number' && sectionOverride >= 0) {
    return sectionOverride;
  }

  const tierOverride = match.pricingConfig.tierOverrides?.[section.tier.id];
  const base = typeof tierOverride === 'number' && tierOverride >= 0 ? tierOverride : section.basePrice;

  const raw = base * section.zoneFactor * match.pricingConfig.priceMultiplier * section.centralFactor;
  return Math.round(raw / 5) * 5;
}

export function calculateBookingTotals(
  unitPrices: number[],
  serviceFeePerTicket: number,
): { subtotal: number; serviceFee: number; totalAmount: number } {
  const subtotal = unitPrices.reduce((sum, p) => sum + p, 0);
  const serviceFee = unitPrices.length * serviceFeePerTicket;
  return {
    subtotal,
    serviceFee,
    totalAmount: subtotal + serviceFee,
  };
}
