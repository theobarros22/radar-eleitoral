interface LogoProps {
  width?: number;
  size?: number;
  className?: string;
}

export function Logo({ width, size, className = "" }: LogoProps) {
  const finalWidth = width ?? size ?? 220;

  return (
    <img
      src="/radar-eleitoral-logo-oficial.png"
      alt="Radar Eleitoral — Inteligência que gera decisões. Dados que geram votos."
      width={finalWidth}
      className={`h-auto object-contain ${className}`}
    />
  );
}

export function LogoIcon({ size = 40, className = "" }: LogoProps) {
  return (
    <span
      className={`inline-block overflow-hidden shrink-0 ${className}`}
      style={{ width: size, height: size }}
      aria-label="Radar Eleitoral"
      role="img"
    >
      <img
        src="/radar-eleitoral-logo-oficial.png"
        alt=""
        className="h-full max-w-none object-contain object-left"
        style={{ width: `${size * 2.91}px` }}
      />
    </span>
  );
}
