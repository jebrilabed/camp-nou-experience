import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useMemo, useRef, useState } from 'react';
import { computeSectionStats } from './booking/availability';
import { computeTotals, makeConfirmationCode } from './booking/state';
import type { Match } from './data/matches';
import { useBooking } from './hooks/useBooking';
import { activeLayout } from './layout';
import { getSection } from './layout/helpers';
import type { SectionId } from './layout/types';
import { focusOnSection, fromSeat, NAMED_VIEWS, type CameraView, type ViewRequest } from './three/cameraViews';
import { seatPosition } from './three/seatPositions';
import { StadiumScene } from './three/StadiumScene';
import { Header } from './ui/Header';
import { Legend } from './ui/Legend';
import { CheckoutStep } from './ui/steps/CheckoutStep';
import { ConfirmedStep } from './ui/steps/ConfirmedStep';
import { MatchStep } from './ui/steps/MatchStep';
import { SeatStep } from './ui/steps/SeatStep';
import { Tooltip } from './ui/Tooltip';
import { ViewBar } from './ui/ViewBar';

const layout = activeLayout;

export default function App() {
  const [state, dispatch] = useBooking();
  const [roofVisible, setRoofVisible] = useState(true);
  const [activeView, setActiveView] = useState('Overview');
  const [request, setRequest] = useState<ViewRequest | null>(null);
  const [tip, setTip] = useState<{ id: SectionId; x: number; y: number } | null>(null);
  const requestId = useRef(0);

  // Prices + free seats for every section of the chosen match.
  const stats = useMemo(() => computeSectionStats(layout, state.match), [state.match]);
  const priceOf = (id: SectionId) => stats[id].price;
  const totals = computeTotals(state.seats, priceOf);
  const labelOf = (id: SectionId) => getSection(layout, id).label;

  const fly = (view: CameraView, durationMs: number) => setRequest({ id: ++requestId.current, view, durationMs });

  // Cinematic intro: fly in from far away to the overview.
  useEffect(() => {
    fly(NAMED_VIEWS[0].build(layout), 4200);
  }, []);

  const goToView = (name: string) => {
    const nv = NAMED_VIEWS.find((v) => v.name === name)!;
    setActiveView(name);
    fly(nv.build(layout), 2000);
  };

  const chooseMatch = (m: Match) => {
    dispatch({ type: 'chooseMatch', match: m });
    goToView('Overview');
  };

  const pickSection = (id: SectionId) => {
    if (state.step !== 'seats') return;
    dispatch({ type: 'selectSection', sectionId: id });
    setActiveView('');
    fly(focusOnSection(layout, id), 1700);
  };

  const viewFromSeat = () => {
    const last = state.seats[state.seats.length - 1];
    const target = last ?? { sectionId: state.selectedSectionId!, row: 5, seat: 8 };
    setActiveView('');
    fly(fromSeat(layout, target.sectionId, target.row, target.seat), 2200);
  };

  const startOver = () => {
    dispatch({ type: 'startOver' });
    goToView('Overview');
  };

  // Red dots for the seats you picked (only while you are choosing / paying).
  const markers = useMemo(
    () =>
      state.step === 'seats' || state.step === 'checkout'
        ? state.seats.map((s) => seatPosition(layout, s.sectionId, s.row, s.seat))
        : [],
    [state.seats, state.step],
  );

  const hoveredLabel = tip ? getSection(layout, tip.id).label : '';

  return (
    <div className="relative h-full w-full overflow-hidden">
      <StadiumScene
        layout={layout}
        stats={stats}
        selectedSectionId={state.step === 'seats' ? state.selectedSectionId : null}
        roofVisible={roofVisible}
        markers={markers}
        viewRequest={request}
        onHover={(id, x, y) => setTip(id ? { id, x, y } : null)}
        onPick={pickSection}
      />
      <Header step={state.step} />
      <ViewBar activeView={activeView} roofVisible={roofVisible} onView={goToView} onToggleRoof={() => setRoofVisible((v) => !v)} />
      <Legend layout={layout} />
      {tip && <Tooltip x={tip.x} y={tip.y} label={hoveredLabel} stats={stats[tip.id]} />}

      <aside className="glass absolute z-10 bottom-0 inset-x-0 max-h-[55%] md:max-h-none md:inset-x-auto md:right-4 md:top-20 md:bottom-4 md:w-[390px] rounded-t-2xl md:rounded-2xl overflow-y-auto p-4">
        <AnimatePresence mode="wait">
          <motion.div key={state.step} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }}>
            {state.step === 'match' && <MatchStep layout={layout} onChoose={chooseMatch} />}
            {state.step === 'seats' && (
              <SeatStep
                layout={layout}
                state={state}
                stats={stats}
                totals={totals}
                labelOf={labelOf}
                onToggleSeat={(row, seat) => dispatch({ type: 'toggleSeat', row, seat })}
                onViewFromSeat={viewFromSeat}
                onContinue={() => dispatch({ type: 'goTo', step: 'checkout' })}
                onChangeMatch={() => dispatch({ type: 'goTo', step: 'match' })}
              />
            )}
            {state.step === 'checkout' && (
              <CheckoutStep
                form={state.form}
                ticketCount={state.seats.length}
                totals={totals}
                onChange={(patch) => dispatch({ type: 'updateForm', patch })}
                onPay={() => dispatch({ type: 'confirm', code: makeConfirmationCode() })}
                onBack={() => dispatch({ type: 'goTo', step: 'seats' })}
              />
            )}
            {state.step === 'confirmed' && <ConfirmedStep state={state} labelOf={labelOf} onStartOver={startOver} />}
          </motion.div>
        </AnimatePresence>
      </aside>
    </div>
  );
}
