import type { StadiumLayout } from '../layout/types';

const Dot = ({ c }: { c: string }) => <i className="inline-block h-2.5 w-2.5 rounded-sm mr-1" style={{ background: c }} />;

export function Legend({ layout }: { layout: StadiumLayout }) {
  return (
    <div className="hidden md:block absolute z-10 left-4 bottom-4 glass rounded-xl p-3 text-xs space-y-1 text-(--mut) max-w-[360px]">
      <div>Drag to rotate · Scroll to zoom · Click a section</div>
      <div className="flex gap-3 pt-1">
        <span><Dot c="#1a5fc4" />Lower</span>
        <span><Dot c="#a51c4f" />Middle</span>
        <span><Dot c="#1b4a96" />Upper</span>
        <span><Dot c="#edbb00" />Selected</span>
        <span><Dot c="#353b4a" />Sold out</span>
      </div>
      <div className="text-[#edbb00]">Placeholder procedural model — not the official stadium</div>
      {!layout.official && <div className="text-[#edbb00]">{layout.disclaimer}</div>}
    </div>
  );
}
