import { useState } from "react";
import { getPartyConfig } from "~/lib/partyConfig";

interface PartyLogoProps {
  sigla: string;
  size?: "xs" | "sm" | "md" | "lg";
  showName?: boolean;
  className?: string;
}

const SIZE_MAP = {
  xs: { box: "w-6 h-6",   text: "text-[7px]"  },
  sm: { box: "w-8 h-8",   text: "text-[9px]"  },
  md: { box: "w-10 h-10", text: "text-[10px]" },
  lg: { box: "w-14 h-14", text: "text-xs"     },
};

export function PartyLogo({ sigla, size = "sm", showName = false, className = "" }: PartyLogoProps) {
  const config = getPartyConfig(sigla);
  const s = SIZE_MAP[size];
  const [imgError, setImgError] = useState(false);

  const logoUrl = `/logos/partidos/${(sigla ?? "").toUpperCase().replace(/\s/g, "_")}.png`;

  return (
    <div className={`flex items-center gap-2 shrink-0 ${className}`}>
      <div
        className={`${s.box} flex items-center justify-center shrink-0 overflow-hidden`}
        style={{ background: config.cor }}
        title={config.nome}
      >
        {!imgError ? (
          <img
            src={logoUrl}
            alt={sigla}
            className="w-full h-full object-contain p-0.5"
            onError={() => setImgError(true)}
          />
        ) : (
          <span
            className={`${s.text} font-bold text-center leading-none px-0.5`}
            style={{ color: config.corTexto }}
          >
            {config.sigla.length > 4 ? config.sigla.slice(0, 4) : config.sigla}
          </span>
        )}
      </div>
      {showName && (
        <span className="text-xs text-on-surface-variant truncate">{config.nome}</span>
      )}
    </div>
  );
}

// Badge inline compacto (para tabelas e rankings)
export function PartyBadge({ sigla, className = "" }: { sigla: string; className?: string }) {
  const config = getPartyConfig(sigla);
  return (
    <span
      className={`inline-flex items-center px-1.5 py-0.5 text-[10px] font-bold leading-none ${className}`}
      style={{ background: config.cor, color: config.corTexto }}
      title={config.nome}
    >
      {config.sigla.length > 4 ? config.sigla.slice(0, 4) : config.sigla}
    </span>
  );
}
