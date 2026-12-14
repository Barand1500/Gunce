import type { AnimalSpec } from "./presets";

/**
 * Hayvan avatarları (80×80 SVG) — insan setiyle aynı ışık, aynı gövde çizgisi,
 * ama daha "resimli": kürk tonları, iç kulak, ağız bölgesi, boyun aksesuarı.
 * Renkler --av-fur-* token'larından gelir.
 */
export function AnimalArt({ spec, className, title }: { spec: AnimalSpec; className?: string; title?: string }) {
  return (
    <svg viewBox="0 0 80 80" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="80" height="80" fill={`var(--av-bg-${spec.bg})`} />
      <circle cx="58" cy="16" r="26" fill="white" opacity="0.18" />
      {spec.animal === "tilki" && <Fox accent={spec.accent} />}
      {spec.animal === "kedi" && <Cat accent={spec.accent} />}
      {spec.animal === "ayi" && <Bear accent={spec.accent} />}
      {spec.animal === "baykus" && <Owl accent={spec.accent} />}
      {spec.animal === "panda" && <Panda accent={spec.accent} />}
    </svg>
  );
}

const INK = "var(--av-ink)";
const NOSE = "var(--av-nose)";
const CREAM = "var(--av-fur-cream)";

function Eyes({ y = 38, gap = 8, r = 2.3 }: { y?: number; gap?: number; r?: number }) {
  return (
    <>
      {[40 - gap, 40 + gap].map((x) => (
        <g key={x}>
          <circle cx={x} cy={y} r={r} fill={INK} />
          <circle cx={x + 0.8} cy={y - 0.8} r={r * 0.32} fill="white" />
        </g>
      ))}
    </>
  );
}

function Blush({ y = 44, gap = 11, opacity = 0.45 }: { y?: number; gap?: number; opacity?: number }) {
  return (
    <g fill="var(--av-blush)" opacity={opacity}>
      <ellipse cx={40 - gap} cy={y} rx="2.8" ry="1.7" />
      <ellipse cx={40 + gap} cy={y} rx="2.8" ry="1.7" />
    </g>
  );
}

function Body({ fur, chest }: { fur: string; chest?: string }) {
  return (
    <>
      <path d="M13 82c0-15 11-23 27-23s27 8 27 23z" fill={fur} />
      {chest && <path d="M29 82c0-10 4.5-16 11-16s11 6 11 16z" fill={chest} />}
    </>
  );
}

function Fox({ accent }: { accent: string }) {
  const fur = "var(--av-fur-fox)";
  return (
    <>
      <Body fur={fur} chest={CREAM} />
      {/* Atkı */}
      <path d="M25 60.5q15 6.5 30 0l1.2 4.6q-16 7.4-32.4 0z" fill={accent} />
      <path d="M48 63l4 10-5 1-2.5-9z" fill={accent} />
      {/* Kulaklar */}
      <path d="M21 33 22.5 9 38 22z" fill={fur} />
      <path d="M59 33 57.5 9 42 22z" fill={fur} />
      <path d="M24.5 27 25.2 14.5 33 21.5z" fill={NOSE} opacity="0.75" />
      <path d="M55.5 27 54.8 14.5 47 21.5z" fill={NOSE} opacity="0.75" />
      {/* Kafa */}
      <path d="M19 37c0-12 9.5-19 21-19s21 7 21 19c0 11-10 19-21 19S19 48 19 37z" fill={fur} />
      {/* Yanaklar ve ağız bölgesi */}
      <path d="M19.5 40c6 0 13 3.5 20.5 12 7.5-8.5 14.5-12 20.5-12-2 9-10.5 16-20.5 16s-18.5-7-20.5-16z" fill={CREAM} />
      <path d="M33 27q7-4 14 0-7 3-14 0z" fill={CREAM} opacity="0.5" />
      <Eyes y={37} gap={8.5} />
      <Blush y={44} gap={12} />
      <ellipse cx="40" cy="46.6" rx="2.8" ry="2" fill={NOSE} />
      <path d="M37 50q3 2.4 6 0" stroke={INK} strokeWidth="1.5" fill="none" strokeLinecap="round" />
    </>
  );
}

function Cat({ accent }: { accent: string }) {
  const fur = "var(--av-fur-cat)";
  const dark = "var(--av-fur-cat-dark)";
  return (
    <>
      <Body fur={fur} chest={CREAM} />
      {/* Tasma ve çıngırak */}
      <path d="M26 60.2q14 5.6 28 0l.8 3.6q-14.8 6.4-29.6 0z" fill={accent} />
      <circle cx="40" cy="66.5" r="2.6" fill="var(--sunset-2)" />
      <circle cx="40" cy="66.5" r="2.6" fill="black" opacity="0.1" />
      {/* Kulaklar */}
      <path d="M22 32 23 12.5 36 21z" fill={fur} />
      <path d="M58 32 57 12.5 44 21z" fill={fur} />
      <path d="M25 27 25.6 17 32 21.5z" fill="var(--av-blush)" opacity="0.7" />
      <path d="M55 27 54.4 17 48 21.5z" fill="var(--av-blush)" opacity="0.7" />
      {/* Kafa */}
      <ellipse cx="40" cy="38" rx="19.5" ry="17" fill={fur} />
      {/* Tekir çizgileri */}
      <g stroke={dark} strokeWidth="2" strokeLinecap="round">
        <path d="M40 21.5v5" />
        <path d="M35 22.5l1 4" />
        <path d="M45 22.5l-1 4" />
        <path d="M21.5 36h4M21.8 40.5h3.6M58.5 36h-4M58.2 40.5h-3.6" />
      </g>
      <ellipse cx="40" cy="46.5" rx="8" ry="5.8" fill={CREAM} />
      <Eyes y={37} gap={8} r={2.5} />
      <Blush y={43.5} gap={12.5} />
      <path d="M38 43.8h4l-2 2.2z" fill="var(--av-blush)" />
      <path d="M36.6 47.2q1.7 1.6 3.4 0 1.7 1.6 3.4 0M40 46v1.2" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
      {/* Bıyıklar */}
      <g stroke={INK} strokeOpacity="0.45" strokeWidth="0.9" strokeLinecap="round">
        <path d="M30 45.5l-9-1.5M30 47.5l-8.5 1.5M50 45.5l9-1.5M50 47.5l8.5 1.5" />
      </g>
    </>
  );
}

function Bear({ accent }: { accent: string }) {
  const fur = "var(--av-fur-bear)";
  const light = "var(--av-fur-bear-light)";
  return (
    <>
      <Body fur={fur} />
      <ellipse cx="40" cy="76" rx="11" ry="10" fill={light} />
      {/* Papyon */}
      <path d="M40 62.5l-8-4.5v9zM40 62.5l8-4.5v9z" fill={accent} />
      <circle cx="40" cy="62.5" r="2.2" fill={accent} />
      <circle cx="40" cy="62.5" r="2.2" fill="black" opacity="0.15" />
      {/* Kulaklar */}
      <circle cx="24.5" cy="23" r="7.5" fill={fur} />
      <circle cx="55.5" cy="23" r="7.5" fill={fur} />
      <circle cx="24.5" cy="23" r="3.8" fill={light} />
      <circle cx="55.5" cy="23" r="3.8" fill={light} />
      {/* Kafa */}
      <ellipse cx="40" cy="38.5" rx="18.5" ry="17.5" fill={fur} />
      <ellipse cx="40" cy="46.5" rx="8.6" ry="6.6" fill={light} />
      <Eyes y={36.5} gap={7.5} />
      <Blush y={43} gap={12} />
      <ellipse cx="40" cy="43.6" rx="3.2" ry="2.3" fill={NOSE} />
      <ellipse cx="39" cy="43" rx="1" ry="0.6" fill="white" opacity="0.5" />
      <path d="M40 45.6v2.2M36.8 48.2q1.6 1.4 3.2-.4 1.6 1.8 3.2.4" stroke={INK} strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </>
  );
}

function Owl({ accent }: { accent: string }) {
  const fur = "var(--av-fur-owl)";
  const light = "var(--av-fur-owl-light)";
  return (
    <>
      {/* Gövde + kafa tek parça */}
      <path d="M17 82c-2-30 3-58 23-58s25 28 23 58z" fill={fur} />
      {/* Kulak tüyleri */}
      <path d="M22 33 19.5 15 32 26z" fill={fur} />
      <path d="M58 33 60.5 15 48 26z" fill={fur} />
      {/* Kanatlar */}
      <path d="M18 56c-4 8-3 18 2 26h7c-4-8-5-17-9-26z" fill="black" opacity="0.14" />
      <path d="M62 56c4 8 3 18-2 26h-7c4-8 5-17 9-26z" fill="black" opacity="0.14" />
      {/* Göğüs ve tüy desenleri */}
      <ellipse cx="40" cy="70" rx="13" ry="14" fill={light} />
      <g stroke={fur} strokeOpacity="0.55" strokeWidth="1.3" fill="none" strokeLinecap="round">
        <path d="M34 63q2 2 4 0M42 63q2 2 4 0M30 69q2 2 4 0M38 69q2 2 4 0M46 69q2 2 4 0M34 75q2 2 4 0M42 75q2 2 4 0" />
      </g>
      {/* Yüz diski */}
      <circle cx="31.5" cy="39" r="9.5" fill={light} />
      <circle cx="48.5" cy="39" r="9.5" fill={light} />
      {/* Kocaman gözler */}
      {[31.5, 48.5].map((x) => (
        <g key={x}>
          <circle cx={x} cy="39" r="5.4" fill={accent} opacity="0.35" />
          <circle cx={x} cy="39" r="3.6" fill={INK} />
          <circle cx={x + 1.2} cy="37.8" r="1.2" fill="white" />
        </g>
      ))}
      {/* Gaga */}
      <path d="M36.8 45.5h6.4L40 51z" fill="var(--sunset-3)" />
      <path d="M36.8 45.5h6.4L40 48z" fill="white" opacity="0.25" />
      <Blush y={47} gap={14} opacity={0.4} />
    </>
  );
}

function Panda({ accent }: { accent: string }) {
  const dark = "var(--av-fur-panda)";
  return (
    <>
      <Body fur={dark} chest={CREAM} />
      {/* Bambu filizi */}
      <path d="M55 82l5-20" stroke={accent} strokeWidth="3.2" strokeLinecap="round" />
      <path d="M57.4 72.5l1.2.4" stroke="black" strokeOpacity="0.25" strokeWidth="3.4" />
      <path d="M59.5 64c4-4 9-4 11-2-3 3-7 4-11 2z" fill={accent} />
      <path d="M59 66c-4-3-9-2-10.5 0.5 3 2.5 7 2.6 10.5-.5z" fill={accent} opacity="0.8" />
      {/* Kulaklar */}
      <circle cx="24" cy="23.5" r="7" fill={dark} />
      <circle cx="56" cy="23.5" r="7" fill={dark} />
      {/* Kafa */}
      <ellipse cx="40" cy="38.5" rx="19" ry="17.5" fill={CREAM} />
      {/* Göz lekeleri */}
      <ellipse cx="32" cy="38.5" rx="5" ry="6.6" fill={dark} transform="rotate(28 32 38.5)" />
      <ellipse cx="48" cy="38.5" rx="5" ry="6.6" fill={dark} transform="rotate(-28 48 38.5)" />
      {[32.5, 47.5].map((x) => (
        <g key={x}>
          <circle cx={x} cy="38" r="2.3" fill="white" />
          <circle cx={x} cy="38.3" r="1.4" fill={INK} />
        </g>
      ))}
      <Blush y={45.5} gap={12.5} opacity={0.5} />
      <ellipse cx="40" cy="45" rx="2.9" ry="2" fill={dark} />
      <path d="M40 47v1.4M37 49.2q1.5 1.4 3 0 1.5 1.4 3 0" stroke={INK} strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </>
  );
}
