import React from 'react';

interface BilingualLabelProps {
  /** Original English or Turkish technical label (shown smaller above) */
  tech: string;
  /** Mandatory Persian translation shown directly underneath */
  fa: string;
  /** Optional concise Persian helper note */
  hintFa?: string;
  className?: string;
}

/**
 * Ensures every Studio control shows the technical term with its Persian
 * translation directly underneath so editors never face untranslated options.
 */
export function BilingualLabel({ tech, fa, hintFa, className = '' }: BilingualLabelProps) {
  return (
    <span className={`inline-flex flex-col leading-snug ${className}`}>
      <span dir="ltr" className="text-[10px] font-semibold tracking-wide text-slate-400">
        {tech}
      </span>
      <span className="text-xs font-extrabold text-white">{fa}</span>
      {hintFa && <span className="mt-0.5 text-[10px] text-slate-400">{hintFa}</span>}
    </span>
  );
}
