import { MATCHES, type Match } from '../data/matches';
import type { SectionId } from '../layout/types';

/** The four screens of the booking flow. */
export type Step = 'match' | 'seats' | 'checkout' | 'confirmed';
export const STEP_ORDER: readonly Step[] = ['match', 'seats', 'checkout', 'confirmed'];

export const MAX_SEATS = 6;
export const SERVICE_FEE_PER_TICKET = 4; // € (mock)

export interface SelectedSeat {
  /** Unique id, e.g. "103:4:7" = section 103, row index 4, seat index 7 (all zero-based). */
  key: string;
  sectionId: SectionId;
  row: number;
  seat: number;
}

export interface CheckoutForm {
  name: string;
  email: string;
  card: string;
}

export interface BookingState {
  step: Step;
  match: Match;
  selectedSectionId: SectionId | null;
  seats: SelectedSeat[];
  form: CheckoutForm;
  confirmationCode: string;
}

export const EMPTY_FORM: CheckoutForm = { name: '', email: '', card: '' };

export const initialBookingState: BookingState = {
  step: 'match',
  match: MATCHES[0],
  selectedSectionId: null,
  seats: [],
  form: EMPTY_FORM,
  confirmationCode: '',
};

export type BookingAction =
  | { type: 'chooseMatch'; match: Match }
  | { type: 'selectSection'; sectionId: SectionId }
  | { type: 'toggleSeat'; row: number; seat: number }
  | { type: 'goTo'; step: Step }
  | { type: 'updateForm'; patch: Partial<CheckoutForm> }
  | { type: 'confirm'; code: string }
  | { type: 'startOver' };

export const seatKey = (sectionId: SectionId, row: number, seat: number) => `${sectionId}:${row}:${seat}`;

/**
 * A "reducer" is a pure function: (old state, action) → new state.
 * Keeping every booking rule here (instead of scattered in buttons) makes it easy to test.
 */
export function bookingReducer(state: BookingState, action: BookingAction): BookingState {
  switch (action.type) {
    case 'chooseMatch':
      return { ...state, match: action.match, seats: [], selectedSectionId: null, step: 'seats' };
    case 'selectSection':
      return { ...state, selectedSectionId: action.sectionId };
    case 'toggleSeat': {
      if (!state.selectedSectionId) return state;
      const key = seatKey(state.selectedSectionId, action.row, action.seat);
      const exists = state.seats.some((s) => s.key === key);
      if (exists) return { ...state, seats: state.seats.filter((s) => s.key !== key) };
      if (state.seats.length >= MAX_SEATS) return state;
      return {
        ...state,
        seats: [...state.seats, { key, sectionId: state.selectedSectionId, row: action.row, seat: action.seat }],
      };
    }
    case 'goTo':
      return { ...state, step: action.step };
    case 'updateForm':
      return { ...state, form: { ...state.form, ...action.patch } };
    case 'confirm':
      return { ...state, step: 'confirmed', confirmationCode: action.code, selectedSectionId: null };
    case 'startOver':
      return { ...state, step: 'match', form: EMPTY_FORM, seats: [], selectedSectionId: null, confirmationCode: '' };
  }
}

export function isCheckoutValid(form: CheckoutForm): boolean {
  return (
    form.name.trim().length > 1 &&
    /^\S+@\S+\.\S+$/.test(form.email) &&
    form.card.replace(/\s/g, '').length >= 12
  );
}

export interface Totals {
  subtotal: number;
  fee: number;
  total: number;
}

export function computeTotals(seats: readonly SelectedSeat[], priceOf: (sectionId: SectionId) => number): Totals {
  const subtotal = seats.reduce((sum, s) => sum + priceOf(s.sectionId), 0);
  const fee = seats.length * SERVICE_FEE_PER_TICKET;
  return { subtotal, fee, total: subtotal + fee };
}

export function makeConfirmationCode(random: () => number = Math.random): string {
  return 'FCB-' + random().toString(36).slice(2, 8).toUpperCase();
}
