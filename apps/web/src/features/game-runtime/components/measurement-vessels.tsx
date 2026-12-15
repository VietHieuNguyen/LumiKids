"use client";
import { useId } from "react";

function safeSvgId(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9_-]/g, "");
}

/** Handcrafted glass measuring cup with spout, handle and sky-blue water (no numeric markings). */
export function CapacityCupArt({ className = "" }: { className?: string }) {
  const uid = safeSvgId(useId());
  const glassGrad = `cup-glass-${uid}`;
  const waterGrad = `cup-water-${uid}`;
  const shineGrad = `cup-shine-${uid}`;
  const clipId = `cup-cavity-${uid}`;

  return (
    <svg
      className={`measurement-cup-svg ${className}`.trim()}
      viewBox="0 0 180 180"
      role="img"
      aria-label="Cốc đong"
    >
      <defs>
        <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
          <stop offset="55%" stopColor="#e5f7ff" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#bfe6f6" stopOpacity="0.88" />
        </linearGradient>
        <linearGradient id={waterGrad} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#74e0ff" />
          <stop offset="55%" stopColor="#38b6ea" />
          <stop offset="100%" stopColor="#218ec6" />
        </linearGradient>
        <linearGradient id={shineGrad} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.85" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <clipPath id={clipId}>
          <path d="M40 48 L128 48 L116 142 C115 151 103 157 84 157 C65 157 53 151 52 142 Z" />
        </clipPath>
      </defs>

      {/* Soft ground shadow */}
      <ellipse cx="86" cy="166" rx="46" ry="7" fill="#2c768e" fillOpacity="0.14" />

      {/* Glass handle on the left so the pouring spout faces the pitcher on the right */}
      <path
        d="M46 66 C18 66 16 122 48 124"
        fill="none"
        stroke="#7ebcd1"
        strokeWidth="14"
        strokeLinecap="round"
      />
      <path
        d="M46 66 C18 66 16 122 48 124"
        fill="none"
        stroke="#effaff"
        strokeWidth="8"
        strokeLinecap="round"
      />

      {/* Cup back body with right pouring spout */}
      <path
        d="M36 44 L132 44 C140 44 146 47 148 51 C143 55 135 58 131 64 L120 144 C118 155 104 162 84 162 C64 162 50 155 48 144 L36 44 Z"
        fill={`url(#${glassGrad})`}
        stroke="#62a8bf"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Water inside the measuring cup */}
      <g clipPath={`url(#${clipId})`}>
        <path
          d="M36 74 Q62 67 84 74 T132 74 L132 162 L36 162 Z"
          fill={`url(#${waterGrad})`}
        />
        <ellipse cx="84" cy="74" rx="42" ry="7.5" fill="#bdf4ff" fillOpacity="0.88" />
        <ellipse cx="78" cy="73" rx="22" ry="3" fill="#ffffff" fillOpacity="0.55" />
        <circle cx="66" cy="112" r="4" fill="#ffffff" fillOpacity="0.45" />
        <circle cx="96" cy="130" r="3" fill="#ffffff" fillOpacity="0.4" />
        <circle cx="78" cy="140" r="2.2" fill="#ffffff" fillOpacity="0.38" />
      </g>

      {/* Front specular glass highlight & decorative tick marks (no numbers) */}
      <path
        d="M46 56 L55 142 C56 146 61 150 68 152 L60 56 Z"
        fill={`url(#${shineGrad})`}
      />
      <g stroke="#ffffff" strokeOpacity="0.7" strokeWidth="2.4" strokeLinecap="round">
        <line x1="94" y1="88" x2="108" y2="88" />
        <line x1="97" y1="108" x2="107" y2="108" />
        <line x1="93" y1="128" x2="106" y2="128" />
      </g>

      {/* Top rim ellipse & glossy spout highlight */}
      <ellipse
        cx="84"
        cy="44"
        rx="48"
        ry="10"
        fill="#f2fbff"
        fillOpacity="0.75"
        stroke="#62a8bf"
        strokeWidth="3.2"
      />
      <path
        d="M44 43 C58 37 108 37 124 43"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeOpacity="0.9"
      />
      {/* Thick glass base reflection */}
      <path
        d="M57 151 C66 156 102 156 111 151"
        fill="none"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
        strokeOpacity="0.7"
      />
    </svg>
  );
}

/** Handcrafted translucent glass pitcher whose water fills smoothly inside the curved cavity. */
export function CapacityVesselArt({
  level,
  overflowing,
  overflowKey,
  pourKey,
  label = "Bình nước",
}: {
  level: number;
  overflowing: boolean;
  overflowKey: number;
  pourKey: number;
  label?: string;
}) {
  const uid = safeSvgId(useId());
  const glassGrad = `vessel-glass-${uid}`;
  const waterGrad = `vessel-water-${uid}`;
  const sheenGrad = `vessel-sheen-${uid}`;
  const clipId = `vessel-cavity-${uid}`;

  const clamped = Math.max(0, Math.min(1, level));
  // Inner cavity spans y = 66 (full line) to y = 266 (bottom), height = 200.
  const cavityBottom = 266;
  const cavityHeight = 200;
  const translateY = (1 - clamped) * cavityHeight;

  return (
    <div className="measurement-vessel-wrap">
      <svg
        className="measurement-vessel-svg"
        viewBox="0 0 220 300"
        role="img"
        aria-label={label}
      >
        <defs>
          <linearGradient id={glassGrad} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#e9f8ff" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#c5eaf9" stopOpacity="0.82" />
          </linearGradient>
          <linearGradient id={waterGrad} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6edcff" />
            <stop offset="45%" stopColor="#36b3e8" />
            <stop offset="100%" stopColor="#1b88c4" />
          </linearGradient>
          <linearGradient id={sheenGrad} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.78" />
            <stop offset="65%" stopColor="#ffffff" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clipId}>
            <path d="M40 54 C40 62 34 74 34 94 L34 238 C34 256 54 268 110 268 C166 268 186 256 186 238 L186 94 C186 74 180 62 180 54 Z" />
          </clipPath>
        </defs>

        {/* Ground shadow */}
        <ellipse cx="110" cy="284" rx="72" ry="10" fill="#276e86" fillOpacity="0.15" />

        {/* Back glass body */}
        <path
          d="M36 40 C36 52 28 66 28 92 L28 240 C28 262 52 276 110 276 C168 276 192 262 192 240 L192 92 C192 66 184 52 184 40 Z"
          fill={`url(#${glassGrad})`}
          stroke="#64a9c2"
          strokeWidth="3.8"
          strokeLinejoin="round"
        />

        {/* Subtle inner back rim shadow */}
        <ellipse cx="110" cy="40" rx="74" ry="13" fill="#d3effa" fillOpacity="0.65" />

        {/* Water clipped strictly inside the curved glass walls */}
        <g clipPath={`url(#${clipId})`}>
          <g
            className="measurement-vessel-water"
            style={{ transform: `translateY(${translateY}px)` }}
          >
            {/* Water body */}
            <path
              d={`M26 68 Q68 58 110 68 T194 68 L194 ${cavityBottom + 16} L26 ${cavityBottom + 16} Z`}
              fill={`url(#${waterGrad})`}
            />
            {/* Top 3D water surface meniscus */}
            <ellipse
              cx="110"
              cy="68"
              rx="78"
              ry="11"
              fill="#b8f3ff"
              fillOpacity={clamped > 0 ? 0.92 : 0}
            />
            <ellipse
              cx="96"
              cy="66"
              rx="42"
              ry="4.5"
              fill="#ffffff"
              fillOpacity={clamped > 0 ? 0.58 : 0}
            />
            {/* Gentle bubbles inside water */}
            <circle cx="68" cy="116" r="5.5" fill="#ffffff" fillOpacity="0.38" />
            <circle cx="144" cy="142" r="4" fill="#ffffff" fillOpacity="0.34" />
            <circle cx="96" cy="176" r="6" fill="#ffffff" fillOpacity="0.3" />
            <circle cx="132" cy="214" r="4.5" fill="#ffffff" fillOpacity="0.35" />
            <circle cx="76" cy="232" r="3.5" fill="#ffffff" fillOpacity="0.32" />
          </g>
        </g>

        {/* Subtle full-level guide arc near the neck (no numbers) */}
        <path
          d="M44 68 C74 75 146 75 176 68"
          fill="none"
          stroke="#4696b3"
          strokeWidth="2.2"
          strokeDasharray="6 6"
          strokeLinecap="round"
          strokeOpacity="0.45"
        />

        {/* Front glass sheen & glossy reflections */}
        <path
          d="M42 74 C40 94 40 226 44 242 C47 251 56 257 68 260 L64 74 Z"
          fill={`url(#${sheenGrad})`}
        />
        <path
          d="M170 84 L170 236 C170 245 164 251 156 255"
          fill="none"
          stroke="#ffffff"
          strokeWidth="5"
          strokeLinecap="round"
          strokeOpacity="0.48"
        />
        {/* Thick glass bottom arc */}
        <path
          d="M54 261 C74 270 146 270 166 261"
          fill="none"
          stroke="#ffffff"
          strokeWidth="4.5"
          strokeLinecap="round"
          strokeOpacity="0.65"
        />

        {/* Front glass rim */}
        <ellipse
          cx="110"
          cy="40"
          rx="74"
          ry="13"
          fill="none"
          stroke="#64a9c2"
          strokeWidth="3.8"
        />
        <path
          d="M48 39 C72 31 148 31 172 39"
          fill="none"
          stroke="#ffffff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeOpacity="0.9"
        />

        {/* Brief pour splash arc inside rim when a cup is poured */}
        {pourKey > 0 && (
          <g key={pourKey} className="measurement-pour-splash" aria-hidden="true">
            <path
              d="M54 22 C76 26 92 42 98 64"
              fill="none"
              stroke="#57d3fc"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <circle cx="96" cy="54" r="4.5" fill="#9eeeff" />
            <circle cx="114" cy="58" r="3.5" fill="#7be3ff" />
          </g>
        )}
      </svg>

      {overflowing && (
        <span key={overflowKey} className="measurement-overflow" aria-hidden="true">
          <span />
          <span />
          <span />
        </span>
      )}
    </div>
  );
}
