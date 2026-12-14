import { AnimalArt } from "./animal-art";
import type { AvatarSpec, HumanSpec } from "./presets";

/** Hazır avatar: insan ya da hayvan çizimi. */
export function AvatarArt({ spec, className, title }: { spec: AvatarSpec; className?: string; title?: string }) {
  if (spec.kind === "animal") return <AnimalArt spec={spec} className={className} title={title} />;
  return <HumanArt spec={spec} className={className} title={title} />;
}

/**
 * Hazır avatar çizimi (80×80 SVG). Parçalar katman katman çizilir:
 * zemin → arka saç → gövde → kulak/kafa → ön saç → yüz → aksesuar.
 * Tüm renkler CSS değişkeni olduğu için tema değişince avatar da uyum sağlar.
 */
function HumanArt({ spec, className, title }: { spec: HumanSpec; className?: string; title?: string }) {
  const skin = `var(--av-skin-${spec.skin})`;
  const hair = `var(--av-hair-${spec.hair})`;
  const ink = "var(--av-ink)";
  const hat = spec.hat ?? "var(--chart-1)";
  const has = (x: HumanSpec["extras"][number]) => spec.extras.includes(x);
  const s = spec.hairStyle;
  const hijab = s === "hijab";
  const formal = spec.formal;

  return (
    <svg viewBox="0 0 80 80" className={className} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <rect width="80" height="80" fill={`var(--av-bg-${spec.bg})`} />
      {/* Zeminde yumuşak ışık */}
      <circle cx="58" cy="16" r="26" fill="white" opacity="0.18" />

      {/* ── Arka saç ── */}
      {s === "long" && (
        <path d="M23 38C21 21 30 14.5 40 14.5S59 21 57 38l2 24c-5 3-11 0-12-6H33c-1 6-7 9-12 6z" fill={hair} />
      )}
      {s === "bob" && <path d="M22.5 40C21 21 30 15 40 15s19 6 17.5 25l.5 10c-6 3-11 1-12-3H34c-1 4-6 6-12 3z" fill={hair} />}
      {s === "bun" && <circle cx="40" cy="13" r="6.5" fill={hair} />}
      {s === "ponytail" && <path d="M53 25c11 0 13 15 9 27-2 5-6 4-5-2 2-8 1-16-5-19z" fill={hair} />}
      {s === "afro" && <circle cx="40" cy="31" r="23" fill={hair} />}
      {hijab && <path d="M17 82c-1-18 2-26 7-32-5-10-3-35 16-36 19 1 21 26 16 36 5 6 8 14 7 32z" fill={hat} />}

      {/* ── Gövde ── */}
      <path d="M12 82c0-16 12-24 28-24s28 8 28 24z" fill={spec.shirt} />
      <path d="M12 82c0-16 12-24 28-24s28 8 28 24z" fill="black" opacity="0.06" />
      {formal && <Formal neck={formal.neck} color={formal.color} hijab={hijab} />}
      {!hijab && (
        <>
          <path d="M34.5 46h11v8.5c-3.6 3.4-7.4 3.4-11 0z" fill={skin} />
          <path d="M34.5 46h11v4c-3.6 2.4-7.4 2.4-11 0z" fill="black" opacity="0.08" />
          {!formal && (
            <path d="M33 58.6 40 65l7-6.4" fill="none" stroke="white" strokeOpacity="0.55" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          )}
        </>
      )}
      {formal?.neck === "pearl" && (
        <g fill="white">
          {[34.5, 36.6, 38.9, 41.1, 43.4, 45.5].map((cx, k) => (
            <circle key={cx} cx={cx} cy={k === 0 || k === 5 ? 57.6 : k === 1 || k === 4 ? 59 : 59.6} r="1.05" />
          ))}
        </g>
      )}

      {/* ── Kulaklar ve kafa ── */}
      {!hijab && (
        <>
          <ellipse cx="24.6" cy="38.5" rx="3.1" ry="3.9" fill={skin} />
          <ellipse cx="55.4" cy="38.5" rx="3.1" ry="3.9" fill={skin} />
        </>
      )}
      <ellipse cx="40" cy={hijab ? 38 : 36.5} rx={hijab ? 14 : 15.5} ry={hijab ? 15.5 : 17} fill={skin} />
      {s === "bald" && <ellipse cx="33" cy="25" rx="5" ry="2.6" fill="white" opacity="0.28" transform="rotate(-20 33 25)" />}

      {/* ── Ön saç / başlık ── */}
      {s === "short" && <path d="M24 37c-1.5-14 6.5-21 16.5-21S58 23 56 37c-1-6-3.5-9.5-8-11-5 3.5-15 3.5-20.5 1.5-1.9 2.5-2.9 5.5-3.5 9.5z" fill={hair} />}
      {s === "side" && <path d="M24 38c-2-16 7-22.5 17-22.5S58.5 23 56 38c-1-8-5-12.5-11-14-5 4-14 7-21 14z" fill={hair} />}
      {s === "spiky" && <path d="M24.5 35 23 24l6 2 1-9 6 5 4-8 4 8 6-5 1 9 6-2-1.5 11C52 28 46 26 40 26s-12 2-15.5 9z" fill={hair} />}
      {s === "curly" && (
        <g fill={hair}>
          <ellipse cx="40" cy="24" rx="14.5" ry="8.5" />
          {[
            [25.5, 31],
            [28, 23.5],
            [34, 18.5],
            [41, 16.8],
            [48, 18.6],
            [53.5, 23.6],
            [55, 31],
          ].map(([cx, cy]) => (
            <circle key={`${cx}`} cx={cx} cy={cy} r="5.4" />
          ))}
        </g>
      )}
      {s === "afro" && <path d="M25 33c1-9 7-13.5 15-13.5S54 24 55 33c-4-4-9-5.5-15-5.5S29 29 25 33z" fill={hair} />}
      {s === "long" && <path d="M24.5 38c-.5-12 6.5-19.5 15.5-19.5S56 26 55.5 38c-2.5-7-6.5-11-11-12.5-3.5 4.5-13.5 7.5-20 12.5z" fill={hair} />}
      {s === "bob" && <path d="M24.5 33c0-11 6.5-15.5 15.5-15.5S55.5 22 55.5 33c-5.5-3.5-25.5-3.5-31 0z" fill={hair} />}
      {(s === "bun" || s === "ponytail") && <path d="M24.5 36c-1-13 6.5-19 15.5-19s16.5 6 15.5 19c-2.5-7-8.5-10.5-15.5-10.5S27 29 24.5 36z" fill={hair} />}
      {s === "buzz" && <path d="M24.6 33c-.1-10.5 6.9-15.5 15.4-15.5S55.5 22.5 55.4 33c-4.4-5-9.4-6.5-15.4-6.5S29 28 24.6 33z" fill={hair} opacity="0.9" />}
      {hijab && <path d="M25.5 33c.5-9 6.5-12.5 14.5-12.5S54 24 54.5 33c-3.5-5-8.5-6.5-14.5-6.5S29 28 25.5 33z" fill={hat} />}
      {hijab && <path d="M25.5 33c.5-9 6.5-12.5 14.5-12.5S54 24 54.5 33c-3.5-5-8.5-6.5-14.5-6.5S29 28 25.5 33z" fill="black" opacity="0.12" />}
      {s === "beanie" && (
        <>
          <path d="M25.5 33c-1.5 2-1.5 6 0 8M54.5 33c1.5 2 1.5 6 0 8" stroke={hair} strokeWidth="3.4" strokeLinecap="round" />
          <path d="M23.5 32c-.5-12 7.5-18.5 16.5-18.5S57 20 56.5 32z" fill={hat} />
          <rect x="21.5" y="28.5" width="37" height="7" rx="3" fill={hat} />
          <rect x="21.5" y="28.5" width="37" height="7" rx="3" fill="black" opacity="0.16" />
          <circle cx="40" cy="12.5" r="4.2" fill="white" opacity="0.92" />
        </>
      )}
      {s === "cap" && (
        <>
          <path d="M25.5 33c-1 2-1 5 .4 7.5M54.5 33c1 2 1 5-.4 7.5" stroke={hair} strokeWidth="3" strokeLinecap="round" />
          <path d="M24 31.5C24 20.5 31 15 40 15s16 5.5 16 16.5z" fill={hat} />
          <path d="M38 29.8c8-2 18-1.5 25 1.5-3 2.6-13 2.6-25 1.6z" fill={hat} />
          <path d="M38 29.8c8-2 18-1.5 25 1.5-3 2.6-13 2.6-25 1.6z" fill="black" opacity="0.18" />
          <circle cx="40" cy="15.6" r="1.6" fill="black" opacity="0.2" />
        </>
      )}

      {/* ── Sakal (ağızdan önce) ── */}
      {has("beard") && <path d="M24.8 39c0 12.5 7 17.8 15.2 17.8S55.2 51.5 55.2 39c-2 6.5-6.5 9.6-15.2 9.6S26.8 45.5 24.8 39z" fill={hair} />}

      {/* ── Yüz ── */}
      {has("blush") && (
        <g fill="var(--av-blush)" opacity="0.5">
          <ellipse cx="30.6" cy="43.4" rx="2.7" ry="1.6" />
          <ellipse cx="49.4" cy="43.4" rx="2.7" ry="1.6" />
        </g>
      )}
      {has("freckles") && (
        <g fill={ink} opacity="0.35">
          <circle cx="30" cy="42" r="0.55" />
          <circle cx="32" cy="43.2" r="0.55" />
          <circle cx="29.4" cy="44.2" r="0.55" />
          <circle cx="50" cy="42" r="0.55" />
          <circle cx="48" cy="43.2" r="0.55" />
          <circle cx="50.6" cy="44.2" r="0.55" />
        </g>
      )}
      {/* Kaşlar */}
      {s !== "beanie" && s !== "cap" && (
        <g stroke={s === "bald" || hijab ? ink : hair} strokeOpacity={s === "bald" || hijab ? 0.55 : 1} strokeWidth="1.6" strokeLinecap="round" fill="none">
          <path d="M31.3 33.2q2.7-1.4 5.2-.2" />
          <path d="M43.5 33q2.5-1.2 5.2.2" />
        </g>
      )}
      {/* Gözler */}
      <Eye x={34} kind={spec.eyes === "wink" ? "dot" : spec.eyes} ink={ink} />
      <Eye x={46} kind={spec.eyes === "wink" ? "happy" : spec.eyes} ink={ink} />
      {/* Burun */}
      <path d="M40.2 40.4q1.5 2.1-.4 2.5" stroke={ink} strokeOpacity="0.35" strokeWidth="1.3" fill="none" strokeLinecap="round" />
      {/* Bıyık */}
      {has("mustache") && <path d="M35 44.4q5-2.8 10 0-2.5 1.4-5 .2-2.5 1.2-5-.2z" fill={hair} />}
      {/* Ağız */}
      {spec.mouth === "smile" && <path d="M36 45.2q4 3.8 8 0" stroke={ink} strokeWidth="1.8" fill="none" strokeLinecap="round" />}
      {spec.mouth === "small" && <path d="M38 45.6q2 1.5 4 0" stroke={ink} strokeWidth="1.7" fill="none" strokeLinecap="round" />}
      {spec.mouth === "open" && <ellipse cx="40" cy="46.4" rx="2.3" ry="2.7" fill={ink} />}
      {spec.mouth === "grin" && (
        <>
          <path d="M35.6 44.6h8.8q0 5.4-4.4 5.4t-4.4-5.4z" fill={ink} />
          <path d="M37.6 48.2q2.4-1.4 4.8 0-1 1.6-2.4 1.6t-2.4-1.6z" fill="var(--av-blush)" />
        </>
      )}

      {/* ── Aksesuarlar ── */}
      {has("glasses-round") && (
        <g stroke={ink} strokeWidth="1.5" fill="white" fillOpacity="0.14">
          <circle cx="34" cy="38" r="4.6" />
          <circle cx="46" cy="38" r="4.6" />
          <path d="M38.6 37.4q1.4-1 2.8 0M29.4 37.4l-4-1.2M50.6 37.4l4-1.2" fill="none" />
        </g>
      )}
      {has("glasses-square") && (
        <g stroke={ink} strokeWidth="1.5" fill="white" fillOpacity="0.14">
          <rect x="29" y="34.4" width="9.8" height="7.4" rx="2.2" />
          <rect x="41.2" y="34.4" width="9.8" height="7.4" rx="2.2" />
          <path d="M38.8 37.2q1.2-.9 2.4 0M29 37l-3.8-1M51 37l3.8-1" fill="none" />
        </g>
      )}
      {has("headphones") && (
        <>
          <path d="M21.8 39C21.6 19.5 58.4 19.5 58.2 39" stroke={ink} strokeWidth="3" fill="none" strokeLinecap="round" />
          <rect x="18.6" y="33.5" width="7" height="11" rx="3.4" fill="var(--chart-1)" />
          <rect x="54.4" y="33.5" width="7" height="11" rx="3.4" fill="var(--chart-1)" />
        </>
      )}
      {has("earring") && <circle cx="24.6" cy="43.8" r="1.4" fill="var(--sunset-3)" />}
    </svg>
  );
}

/** Resmî kıyafet: ceketin üstüne gömlek yakası, yaka kıvrımları ve kravat/papyon. */
function Formal({ neck, color = "var(--chart-1)", hijab }: { neck: "tie" | "bow" | "open" | "pearl"; color?: string; hijab: boolean }) {
  const shirt = "var(--av-shirt)";
  return (
    <g>
      {/* Gömlek / bluz ön yüzü */}
      {neck === "pearl" ? (
        <path d="M31.5 59.2Q40 64 48.5 59.2L44 82H36z" fill={shirt} />
      ) : (
        <path d="M32 58.8 40 82l8-23.2Q40 62 32 58.8z" fill={shirt} />
      )}
      {/* Yaka (ceket kıvrımları) */}
      <path d="M31.6 58.9 39 79l-5-7.5 2.2-2.6-7.6-8.4z" fill="black" opacity="0.2" />
      <path d="M48.4 58.9 41 79l5-7.5-2.2-2.6 7.6-8.4z" fill="black" opacity="0.2" />
      {/* Gömlek yakası */}
      {!hijab && neck !== "pearl" && (
        <>
          <path d="M34.6 56.4 40 61.4l-3.2 3.4-3.6-6.6z" fill={shirt} />
          <path d="M45.4 56.4 40 61.4l3.2 3.4 3.6-6.6z" fill={shirt} />
          <path d="M34.6 56.4 40 61.4l-3.2 3.4-3.6-6.6zM45.4 56.4 40 61.4l3.2 3.4 3.6-6.6z" fill="black" opacity="0.06" />
        </>
      )}
      {neck === "tie" && (
        <>
          <path d="M38.2 61.2h3.6l-.7 2.8h-2.2z" fill={color} />
          <path d="M38.9 64h2.2l1.5 11.5L40 78.6l-2.6-3.1z" fill={color} />
          <path d="M40 64h1.1l1.5 11.5L40 78.6z" fill="black" opacity="0.12" />
        </>
      )}
      {neck === "bow" && (
        <>
          <path d="M40 62.6 34.6 59.6v6zM40 62.6l5.4-3v6z" fill={color} />
          <circle cx="40" cy="62.6" r="1.6" fill={color} />
          <circle cx="40" cy="62.6" r="1.6" fill="black" opacity="0.15" />
        </>
      )}
      {/* Düğmeler */}
      <circle cx="40.2" cy="80" r="0.9" fill="black" opacity="0.25" />
    </g>
  );
}

function Eye({ x, kind, ink }: { x: number; kind: "dot" | "happy" | "sleepy"; ink: string }) {
  if (kind === "happy") return <path d={`M${x - 2.4} 38.8q2.4-3 4.8 0`} stroke={ink} strokeWidth="1.8" fill="none" strokeLinecap="round" />;
  if (kind === "sleepy") return <path d={`M${x - 2.2} 38.4q2.2 1.6 4.4 0`} stroke={ink} strokeWidth="1.7" fill="none" strokeLinecap="round" />;
  return (
    <>
      <circle cx={x} cy="38" r="2.1" fill={ink} />
      <circle cx={x + 0.7} cy="37.3" r="0.65" fill="white" />
    </>
  );
}
