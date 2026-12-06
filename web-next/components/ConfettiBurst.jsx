"use client";

import { useMemo } from "react";
import { Sparkles } from "lucide-react";

const WARNA_CONFETTI = [
  "#10b981", // emerald
  "#f59e0b", // amber
  "#fb7185", // rose
  "#38bdf8", // sky
  "#a3e635", // lime
  "#f97316", // orange
];

// Deterministic radial burst agar bebas mismatch & super ringan (GPU transform only)
function buatPartikel(seed = 1) {
  return Array.from({ length: 28 }, (_, i) => {
    const angle = ((i / 28) * Math.PI * 2) + ((seed % 7) * 0.17);
    const radius = 95 + ((i * 37 + seed * 19) % 130);
    const tx = Math.round(Math.cos(angle) * radius);
    const ty = Math.round(Math.sin(angle) * radius - 35);
    const rot = ((i * 73 + seed * 29) % 540) - 270;
    const w = i % 3 === 0 ? 10 : 7;
    const h = i % 2 === 0 ? 10 : 6;
    return {
      id: i,
      color: WARNA_CONFETTI[(i + seed) % WARNA_CONFETTI.length],
      tx: `${tx}px`,
      ty: `${ty}px`,
      rot: `${rot}deg`,
      w,
      h,
      rounded: i % 4 === 0 ? "999px" : "2px",
      delay: `${(i % 6) * 20}ms`,
    };
  });
}

export default function ConfettiBurst({ event }) {
  const partikel = useMemo(() => (event ? buatPartikel(event.id) : []), [event]);

  if (!event) return null;

  return (
    <div
      key={event.id}
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center overflow-hidden"
    >
      {/* Partikel Confetti */}
      <div className="relative h-0 w-0">
        {partikel.map((p) => (
          <span
            key={p.id}
            className="animate-confetti absolute left-0 top-0 block shadow-sm"
            style={{
              width: `${p.w}px`,
              height: `${p.h}px`,
              backgroundColor: p.color,
              borderRadius: p.rounded,
              animationDelay: p.delay,
              "--tx": p.tx,
              "--ty": p.ty,
              "--rot": p.rot,
            }}
          />
        ))}
      </div>

      {/* Floating +XP RPG Badge */}
      <div className="animate-xp-pop fixed left-1/2 top-1/2 flex items-center gap-2 rounded-full border-2 border-amber-300 bg-forest-950 px-5 py-2.5 text-sm font-extrabold text-amber-300 shadow-elevated">
        <Sparkles className="h-4 w-4 text-amber-400" />
        <span>{event.label || "+15 XP!"}</span>
      </div>
    </div>
  );
}
