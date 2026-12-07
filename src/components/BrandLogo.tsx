interface BrandLogoProps {
  variant?: 'hero' | 'header';
  theme?: 'dark' | 'light';
  className?: string;
}

export function BrandLogo({ variant = 'header', theme = 'dark', className = '' }: BrandLogoProps) {
  const isHero = variant === 'hero';
  const textColor = theme === 'dark' ? 'text-[#F1F5F9]' : 'text-[#0B1220]';
  const subColor = theme === 'dark' ? 'text-slate-400' : 'text-slate-500';

  const microchipSvg = (
    <svg
      viewBox="8 8 48 48"
      className={isHero ? 'h-12 w-12 sm:h-14 sm:w-14 shrink-0' : 'h-8 w-8 shrink-0'}
      aria-hidden="true"
    >
      <g stroke="#38BDF8" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" fill="none">
        {/* Top pins */}
        <line x1="24" y1="12" x2="24" y2="18" />
        <line x1="32" y1="12" x2="32" y2="18" />
        <line x1="40" y1="12" x2="40" y2="18" />
        {/* Bottom pins */}
        <line x1="24" y1="46" x2="24" y2="52" />
        <line x1="32" y1="46" x2="32" y2="52" />
        <line x1="40" y1="46" x2="40" y2="52" />
        {/* Left pins */}
        <line x1="12" y1="24" x2="18" y2="24" />
        <line x1="12" y1="32" x2="18" y2="32" />
        <line x1="12" y1="40" x2="18" y2="40" />
        {/* Right pins */}
        <line x1="46" y1="24" x2="52" y2="24" />
        <line x1="46" y1="32" x2="52" y2="32" />
        <line x1="46" y1="40" x2="52" y2="40" />
        {/* Outer chip package */}
        <rect x="18" y="18" width="28" height="28" rx="5" />
      </g>
      {/* Silicon core */}
      <rect x="26" y="26" width="12" height="12" rx="2.5" fill="#38BDF8" />
    </svg>
  );

  if (isHero) {
    return (
      <div className={`flex flex-col items-center text-center select-none ${className}`}>
        {microchipSvg}
        <span className={`mt-2.5 text-3xl sm:text-4xl font-extrabold tracking-tight leading-none whitespace-nowrap ${textColor}`}>
          HardLab
        </span>
        <span className={`mt-2 text-xs sm:text-sm font-medium tracking-wide ${subColor}`}>
          Aprenda. Conecte. Monte.
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {microchipSvg}

      <div className="flex flex-col leading-none">
        <span className={`text-base sm:text-lg font-extrabold tracking-tight whitespace-nowrap ${textColor}`}>
          HardLab
        </span>
        <span className={`mt-0.5 hidden sm:block text-[11px] font-medium whitespace-nowrap ${subColor}`}>
          Laboratório Virtual de Hardware
        </span>
      </div>
    </div>
  );
}
