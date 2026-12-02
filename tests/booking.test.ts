import { describe, expect, it } from 'vitest';
import { MATCHES } from '../src/data/matches';
import {
  bookingReducer, computeTotals, initialBookingState, isCheckoutValid, makeConfirmationCode,
  MAX_SEATS, SERVICE_FEE_PER_TICKET, type BookingAction, type BookingState,
} from '../src/booking/state';

const run = (actions: BookingAction[], from: BookingState = initialBookingState) => actions.reduce(bookingReducer, from);
const chosen = (): BookingState => run([{ type: 'chooseMatch', match: MATCHES[0] }, { type: 'selectSection', sectionId: '103' }]);

describe('booking reducer', () => {
  it('starts on the match step', () => expect(initialBookingState.step).toBe('match'));

  it('choosing a match goes to seats and clears earlier picks', () => {
    const s = run([{ type: 'chooseMatch', match: MATCHES[1] }]);
    expect(s.step).toBe('seats');
    expect(s.match.id).toBe('m2');
    expect(s.seats).toEqual([]);
    expect(s.selectedSectionId).toBeNull();
  });

  it('ignores seat clicks until a section is selected', () => {
    const s = run([{ type: 'chooseMatch', match: MATCHES[0] }, { type: 'toggleSeat', row: 0, seat: 0 }]);
    expect(s.seats).toEqual([]);
  });

  it('toggles a seat on and off', () => {
    const on = run([{ type: 'toggleSeat', row: 2, seat: 3 }], chosen());
    expect(on.seats).toEqual([{ key: '103:2:3', sectionId: '103', row: 2, seat: 3 }]);
    expect(run([{ type: 'toggleSeat', row: 2, seat: 3 }], on).seats).toEqual([]);
  });

  it(`never allows more than ${MAX_SEATS} seats, even with 20 rapid clicks`, () => {
    // 20 DIFFERENT seats (clicking the same seat twice would correctly deselect it)
    const clicks: BookingAction[] = Array.from({ length: 20 }, (_, i) => ({ type: 'toggleSeat', row: Math.floor(i / 16), seat: i % 16 }));
    expect(run(clicks, chosen()).seats).toHaveLength(MAX_SEATS);
  });

  it('can still deselect when the cap is reached', () => {
    const full = run(Array.from({ length: 6 }, (_, i) => ({ type: 'toggleSeat', row: 0, seat: i }) as BookingAction), chosen());
    expect(run([{ type: 'toggleSeat', row: 0, seat: 0 }], full).seats).toHaveLength(5);
  });

  it('keeps seats from different sections', () => {
    const s = run([
      { type: 'toggleSeat', row: 0, seat: 0 },
      { type: 'selectSection', sectionId: '206' },
      { type: 'toggleSeat', row: 1, seat: 1 },
    ], chosen());
    expect(s.seats.map((x) => x.key)).toEqual(['103:0:0', '206:1:1']);
  });

  it('"Change match" keeps picks (as in v1.1) and a new match clears them', () => {
    const s = run([{ type: 'toggleSeat', row: 0, seat: 0 }, { type: 'goTo', step: 'match' }], chosen());
    expect(s.seats).toHaveLength(1);
    expect(run([{ type: 'chooseMatch', match: MATCHES[2] }], s).seats).toEqual([]);
  });

  it('confirm → confirmed step, stores the code and clears the selected section', () => {
    const s = run([{ type: 'toggleSeat', row: 0, seat: 0 }, { type: 'confirm', code: 'FCB-TEST01' }], chosen());
    expect(s.step).toBe('confirmed');
    expect(s.confirmationCode).toBe('FCB-TEST01');
    expect(s.selectedSectionId).toBeNull();
    expect(s.seats).toHaveLength(1); // tickets are still shown
  });

  it('start over resets everything', () => {
    const s = run([{ type: 'confirm', code: 'X' }, { type: 'startOver' }], chosen());
    expect(s).toMatchObject({ step: 'match', seats: [], confirmationCode: '', form: { name: '', email: '', card: '' } });
  });
});

describe('checkout rules', () => {
  const ok = { name: 'Leo Test', email: 'leo@example.com', card: '4242 4242 4242 4242' };
  it('accepts a valid form', () => expect(isCheckoutValid(ok)).toBe(true));
  it('rejects bad name / email / card', () => {
    expect(isCheckoutValid({ ...ok, name: ' L ' })).toBe(false);
    expect(isCheckoutValid({ ...ok, email: 'leo@example' })).toBe(false);
    expect(isCheckoutValid({ ...ok, email: 'le o@example.com' })).toBe(false);
    expect(isCheckoutValid({ ...ok, card: '4242 4242' })).toBe(false);
  });
  it('totals = subtotal + €4 per ticket', () => {
    const seats = [0, 1, 2].map((i) => ({ key: `k${i}`, sectionId: '103', row: 0, seat: i }));
    const t = computeTotals(seats, () => 100);
    expect(t).toEqual({ subtotal: 300, fee: 3 * SERVICE_FEE_PER_TICKET, total: 312 });
  });
  it('confirmation codes look like FCB-XXXXXX', () => expect(makeConfirmationCode()).toMatch(/^FCB-[A-Z0-9]{1,6}$/));
});
