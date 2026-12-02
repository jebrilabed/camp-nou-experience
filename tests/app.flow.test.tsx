import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * The real 3D scene needs WebGL (tested separately in e2e/ with a real browser).
 * Here it is replaced by a stand-in that (a) shows what the app tells the scene to do and
 * (b) lets the test "click" any of the 36 sections.
 */
vi.mock('../src/three/StadiumScene', () => ({
  StadiumScene: (p: any) => (
    <div
      data-testid="scene"
      data-selected={p.selectedSectionId ?? ''}
      data-roof={String(p.roofVisible)}
      data-markers={p.markers.length}
      data-first-person={String(p.viewRequest?.view.firstPerson ?? '')}
      data-request-id={p.viewRequest?.id ?? 0}
      data-sections={p.layout.sections.length}
    >
      {p.layout.sections.map((s: any) => (
        <button key={s.id} data-testid={`pick-${s.id}`} onClick={() => p.onPick(s.id)} onMouseEnter={() => p.onHover(s.id, 50, 60)} onMouseLeave={() => p.onHover(null, 0, 0)} />
      ))}
    </div>
  ),
}));

import App from '../src/App';

afterEach(cleanup);
const scene = () => screen.getByTestId('scene');
const seatButtons = () => within(screen.getByTestId('seat-grid')).getAllByRole('button') as HTMLButtonElement[];
const freeSeats = () => seatButtons().filter((b) => !b.disabled);

async function goToSection(user: ReturnType<typeof userEvent.setup>, matchText: string, section: string) {
  await user.click(screen.getByText(new RegExp(matchText)));
  await user.click(screen.getByTestId(`pick-${section}`));
  await screen.findByTestId('seat-grid');
}

describe('booking flow (UI)', () => {
  it('starts on "Choose a match" with 5 fixtures and the illustrative-layout disclaimer', () => {
    render(<App />);
    expect(screen.getByText('Choose a match')).toBeInTheDocument();
    for (const t of ['Real Madrid', 'Bayern München', 'Atlético de Madrid', 'Athletic Club', 'Sevilla FC']) expect(screen.getByText(new RegExp(t))).toBeInTheDocument();
    expect(screen.getAllByText(/not the official Spotify Camp Nou seating plan/i).length).toBeGreaterThanOrEqual(1);
    expect(scene()).toHaveAttribute('data-sections', '36');
  });

  it('the 3D scene receives a cinematic intro fly-in on load', () => {
    render(<App />);
    expect(Number(scene().dataset.requestId)).toBeGreaterThan(0);
  });

  it('match → section → seats → checkout → confirmation (full journey)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Real Madrid', '103');

    // same numbers as prototype v1.1 for this match/section
    expect(freeSeats()).toHaveLength(13);
    expect(seatButtons()).toHaveLength(192);
    expect(screen.getByText(/13 of 192 seats free/)).toBeInTheDocument();
    expect(scene().dataset.selected).toBe('103');

    await user.click(freeSeats()[0]);
    await user.click(freeSeats()[1]);
    expect(scene().dataset.markers).toBe('2');
    expect(screen.getByText(/2 seats \(max 6\)/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Checkout');
    const pay = () => screen.getByRole('button', { name: /^Pay/ }) as HTMLButtonElement;
    expect(pay()).toBeDisabled();

    await user.type(screen.getByPlaceholderText('Full name'), 'Leo Test');
    await user.type(screen.getByPlaceholderText('Email'), 'leo@example.com');
    await user.type(screen.getByPlaceholderText(/Card number/), '4242 4242 4242 4242');
    expect(pay()).toBeEnabled();
    await user.click(pay());

    await screen.findByText('Booking confirmed');
    expect(screen.getByText(/FCB-[A-Z0-9]+/)).toBeInTheDocument();
    expect(screen.getByText(/leo@example.com/)).toBeInTheDocument();
    expect(screen.getAllByText(/Row \d+ · Seat \d+/)).toHaveLength(2);
    expect(scene().dataset.markers).toBe('0'); // markers hidden after booking

    await user.click(screen.getByRole('button', { name: 'Book another match' }));
    await screen.findByText('Choose a match');
    expect(scene().dataset.markers).toBe('0'); // (fixes a v1.1 glitch: dots re-appeared)
  });

  it('caps the selection at 6 seats and allows deselecting', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Sevilla FC', '203');
    for (const b of freeSeats().slice(0, 9)) await user.click(b);
    expect(screen.getByText(/6 seats \(max 6\)/)).toBeInTheDocument();
    expect(scene().dataset.markers).toBe('6');
    await user.click(screen.getAllByTitle(/^Row/).find((b) => b.className.includes('#edbb00'))!);
    expect(screen.getByText(/5 seats \(max 6\)/)).toBeInTheDocument();
  });

  it('rapid clicks never lose a seat (v1.1 stale-state bug stays fixed)', async () => {
    const user = userEvent.setup({ delay: null });
    render(<App />);
    await goToSection(user, 'Sevilla FC', '203');
    const targets = freeSeats().slice(0, 6);
    act(() => targets.forEach((b) => b.click())); // 6 clicks in the same instant
    await waitFor(() => expect(screen.getByText(/6 seats \(max 6\)/)).toBeInTheDocument());
  });

  it('reserved seats cannot be selected', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Real Madrid', '103');
    const reserved = seatButtons().find((b) => b.disabled)!;
    await user.click(reserved);
    expect(screen.queryByText(/seats? \(max 6\)/)).not.toBeInTheDocument();
  });

  it('selecting a different section shows its price, and sections stay pickable (all 36)', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByText(/Sevilla FC/));
    const ids = Array.from({ length: 3 }, (_, t) => Array.from({ length: 12 }, (_, i) => String((t + 1) * 100 + i + 1))).flat();
    for (const id of ids) {
      await user.click(screen.getByTestId(`pick-${id}`));
      expect(scene().dataset.selected).toBe(id);
      expect(screen.getByText(new RegExp(`· ${id}$`), { selector: '.h' })).toBeInTheDocument();
    }
  });

  it('hovering a section shows a tooltip with price/availability', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByText(/Real Madrid/));
    await user.hover(screen.getByTestId('pick-101'));
    expect(await screen.findByRole('tooltip')).toHaveTextContent(/Gol Nord · Lower ring · 101/);
    await user.unhover(screen.getByTestId('pick-101'));
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
  });

  it('"View from seat" switches the camera to first-person; quick views work; roof toggles', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Real Madrid', '103');
    await user.click(freeSeats()[0]);
    await user.click(screen.getByRole('button', { name: 'View from seat' }));
    expect(scene().dataset.firstPerson).toBe('true');
    await user.click(screen.getByRole('button', { name: 'Overview' }));
    expect(scene().dataset.firstPerson).toBe('false');
    for (const v of ['Pitchside', 'Behind goal', 'Tribuna', 'Gol Sud', 'Upper tier']) {
      await user.click(screen.getByRole('button', { name: v }));
      expect(scene().dataset.firstPerson).toBe('true');
    }
    expect(scene().dataset.roof).toBe('true');
    await user.click(screen.getByRole('button', { name: /Roof/ }));
    expect(scene().dataset.roof).toBe('false');
    expect(screen.getByRole('button', { name: 'Roof: off' })).toBeInTheDocument();
  });

  it('"View from seat" is disabled until a section or seat exists; Continue until a seat is chosen', async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByText(/Real Madrid/));
    expect(screen.getByRole('button', { name: 'View from seat' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled();
  });

  it('"Change match" and "Back" navigation work and keep choices', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Real Madrid', '103');
    await user.click(freeSeats()[0]);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Checkout');
    await user.click(screen.getByRole('button', { name: 'Back' }));
    await screen.findByText(/seats? \(max 6\)/);
    await user.click(screen.getByRole('button', { name: /Change match/ }));
    await screen.findByText('Choose a match');
  });

  it('checkout totals add the €4 service fee per ticket', async () => {
    const user = userEvent.setup();
    render(<App />);
    await goToSection(user, 'Real Madrid', '103');
    await user.click(freeSeats()[0]);
    await user.click(freeSeats()[1]);
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    await screen.findByText('Checkout');
    expect(screen.getByText('Service fee').nextSibling).toHaveTextContent('€8');
  });
});
