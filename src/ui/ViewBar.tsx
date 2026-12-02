import { NAMED_VIEWS } from '../three/cameraViews';

interface Props {
  activeView: string;
  roofVisible: boolean;
  onView: (name: string) => void;
  onToggleRoof: () => void;
}

export function ViewBar({ activeView, roofVisible, onView, onToggleRoof }: Props) {
  return (
    <div className="absolute z-10 left-3 top-16 flex gap-2 overflow-x-auto max-w-[calc(100%-24px)] md:max-w-[55%] pb-1">
      {NAMED_VIEWS.map((v) => (
        <button
          key={v.name}
          onClick={() => onView(v.name)}
          className={'glass whitespace-nowrap rounded-full px-3 py-1.5 text-xs ' + (activeView === v.name ? 'chip-active' : 'hover:bg-white/10')}
        >
          {v.name}
        </button>
      ))}
      <button onClick={onToggleRoof} className="glass whitespace-nowrap rounded-full px-3 py-1.5 text-xs hover:bg-white/10">
        Roof: {roofVisible ? 'on' : 'off'}
      </button>
    </div>
  );
}
