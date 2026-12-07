import type { InspectableId } from '../game/types';

interface ArtworkProps {
  id: InspectableId;
  className?: string;
  spinning?: boolean;
  powered?: boolean;
}

export const HARDWARE_ASSET_MAP: Record<InspectableId, string> = {
  case: '/assets/hardware/assembled_case.webp',
  motherboard: '/assets/hardware/motherboard.webp',
  cpu: '/assets/hardware/cpu.webp',
  ram: '/assets/hardware/ram.webp',
  cooler: '/assets/hardware/cooler.webp',
  ssd: '/assets/hardware/ssd.webp',
  hdd: '/assets/hardware/hdd.webp',
  psu: '/assets/hardware/psu.webp',
  gpu: '/assets/hardware/gpu.webp',
  internal_power_cable: '/assets/hardware/internal_power_cable.webp',
  internal_data_cable: '/assets/hardware/internal_data_cable.webp',
  monitor: '/assets/hardware/monitor.webp',
  video_cable: '/assets/hardware/video_cable.webp',
  keyboard: '/assets/hardware/keyboard.webp',
  mouse: '/assets/hardware/mouse.webp',
  ac_power_cable: '/assets/hardware/ac_power_cable.webp',
};

export function HardwareArtwork({
  id,
  className = 'w-16 h-16',
  spinning = false,
  powered = false,
}: ArtworkProps) {
  const src = HARDWARE_ASSET_MAP[id];

  return (
    <div className={`relative flex items-center justify-center select-none ${className}`} aria-hidden="true">
      <img
        src={src}
        alt=""
        draggable={false}
        referrerPolicy="no-referrer"
        className="h-full w-full object-contain pointer-events-none drop-shadow-[0_3px_5px_rgba(0,0,0,0.6)]"
      />

      {/* Live spinning rotor overlay when cooler is powered inside InfoCard */}
      {id === 'cooler' && spinning && (
        <svg
          viewBox="0 0 100 100"
          className="pointer-events-none absolute inset-[14%] h-[72%] w-[72%] opacity-80"
        >
          <g className="animate-fan-spin" style={{ transformOrigin: '50px 50px' }}>
            {[0, 51.4, 102.8, 154.2, 205.6, 257, 308.4].map((deg) => (
              <path
                key={deg}
                d="M50 50 C54 36, 65 34, 69 42 C63 49, 56 51, 50 50 Z"
                fill="#38BDF8"
                fillOpacity="0.32"
                transform={`rotate(${deg} 50 50)`}
              />
            ))}
            <circle cx="50" cy="50" r="9" fill="#0B1220" fillOpacity="0.45" />
            <circle cx="50" cy="50" r="3" fill="#38BDF8" />
          </g>
        </svg>
      )}

      {/* Live powered indicator glow for GPU / Monitor / Motherboard / PSU */}
      {powered && (id === 'monitor' || id === 'motherboard' || id === 'gpu' || id === 'psu') && (
        <span className="pointer-events-none absolute right-0.5 bottom-0.5 h-2 w-2 rounded-full bg-[#10B981] shadow-[0_0_8px_#10B981]" />
      )}
    </div>
  );
}
