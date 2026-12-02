import { useReducer } from 'react';
import { bookingReducer, initialBookingState } from '../booking/state';

/** Holds the whole booking flow in one place. */
export function useBooking() {
  return useReducer(bookingReducer, initialBookingState);
}
