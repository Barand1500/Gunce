"use client";

import { AnimatePresence, motion } from "motion/react";
import { Check, Loader2, MapPin, Search } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Floating } from "@/components/ui/floating";
import { hoursFor, useSettings } from "@/stores/settings";
import { cn } from "@/lib/utils";
import { FortuneCard, NextUpCard, TasksCard } from "./sidebar-fun";

/* ────────────────────────────────────────────────────────────────────────────
 * Kenar çubuğunun altındaki dönen widget.
 * Kim çevrimiçi · Saat + hava · Sıradaki · Görevlerim · Mesai · Günün falı
 * Kendiliğinden döner; üzerine gelince durur; fare tekerleğiyle çevrilir.
 * ──────────────────────────────────────────────────────────────────────────── */

type City = { name: string; lat: number; lon: number; tz: string; region?: string };
type Weather = { temp: number; code: number; day: boolean; at: number };

const CITY_KEY = "gunce-city";
const WEATHER_KEY = "gunce-weather";
const ROTATE_MS = 9000;
const WEATHER_TTL = 20 * 60 * 1000;

const QUICK: City[] = [
  { name: "Nevşehir", lat: 38.6244, lon: 34.7144, tz: "Europe/Istanbul" },
  { name: "Antalya", lat: 36.8969, lon: 30.7133, tz: "Europe/Istanbul" },
  { name: "İstanbul", lat: 41.0082, lon: 28.9784, tz: "Europe/Istanbul" },
  { name: "Ankara", lat: 39.9334, lon: 32.8597, tz: "Europe/Istanbul" },
  { name: "İzmir", lat: 38.4237, lon: 27.1428, tz: "Europe/Istanbul" },
];

/** WMO hava kodu → emoji + Türkçe ad */
function describe(code: number, day: boolean): { icon: string; label: string } {
  if (code === 0) return { icon: day ? "☀️" : "🌙", label: "Açık" };
  if (code <= 2) return { icon: day ? "🌤️" : "☁️", label: "Az bulutlu" };
  if (code === 3) return { icon: "☁️", label: "Bulutlu" };
  if (code <= 48) return { icon: "🌫️", label: "Sisli" };
  if (code <= 57) return { icon: "🌦️", label: "Çiseliyor" };
  if (code <= 67) return { icon: "🌧️", label: "Yağmurlu" };
  if (code <= 77) return { icon: "❄️", label: "Karlı" };
  if (code <= 82) return { icon: "🌧️", label: "Sağanak" };
  if (code <= 86) return { icon: "🌨️", label: "Kar sağanağı" };
  return { icon: "⛈️", label: "Fırtınalı" };
}

function readJSON<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** Seçili şehir (tarayıcıda saklanır) */
function useCity() {
  const [city, setCityState] = useState<City>(QUICK[0]);
  useEffect(() => {
    const saved = readJSON<City>(CITY_KEY);
    // localStorage yalnızca tarayıcıda okunabilir; hidrasyondan sonra bir kez yüklenir
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (saved?.name) setCityState(saved);
  }, []);
  const setCity = useCallback((c: City) => {
    setCityState(c);
    localStorage.setItem(CITY_KEY, JSON.stringify(c));
  }, []);
  return [city, setCity] as const;
}

/** Open-Meteo (anahtarsız). 20 dk önbellek. */
function useWeather(city: City) {
  const [w, setW] = useState<Weather | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    const cacheKey = `${WEATHER_KEY}:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`;
    const load = async () => {
      const cached = readJSON<Weather>(cacheKey);
      if (cached && Date.now() - cached.at < WEATHER_TTL) {
        if (alive) {
          setW(cached);
          setFailed(false);
        }
        return;
      }
      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${city.lat}&longitude=${city.lon}&current=temperature_2m,weather_code,is_day&timezone=auto`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(String(res.status));
        const j = await res.json();
        const next: Weather = {
          temp: Math.round(j.current.temperature_2m),
          code: j.current.weather_code,
          day: j.current.is_day === 1,
          at: Date.now(),
        };
        localStorage.setItem(cacheKey, JSON.stringify(next));
        if (alive) {
          setW(next);
          setFailed(false);
        }
      } catch {
        if (alive) setFailed(true);
      }
    };
    load();
    const id = setInterval(load, WEATHER_TTL);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [city.lat, city.lon]);
  return { weather: w, failed };
}

/** Saniyede bir değil, dakikada bir yeter; ilk değer boş (hidrasyon uyumu) */
function useClock() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const tick = () => setNow(new Date());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 15_000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);
  return now;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function SidebarWidget({ children }: { children: React.ReactNode }) {
  const [index, setIndex] = useState(0);
  const [dir, setDir] = useState(1);
  const [paused, setPaused] = useState(false);
  const [picking, setPicking] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const lastWheel = useRef(0);
  const count = 6;

  const go = useCallback((step: number) => {
    setDir(step);
    setIndex((i) => (i + step + count) % count);
  }, []);

  // Kendiliğinden dönme
  useEffect(() => {
    if (paused || picking) return;
    const id = setInterval(() => go(1), ROTATE_MS);
    return () => clearInterval(id);
  }, [paused, picking, go, index]);

  // Fare tekerleği: sayfa kaymasın, widget dönsün
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const t = performance.now();
      if (t - lastWheel.current < 350 || Math.abs(e.deltaY) < 4) return;
      lastWheel.current = t;
      go(e.deltaY > 0 ? 1 : -1);
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [go]);

  return (
    <div
      ref={box}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative"
      title="Tekerlekle çevir"
    >
      <div className="relative h-[3.25rem] overflow-hidden rounded-xl">
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={index}
            custom={dir}
            variants={{
              enter: (d: number) => ({ y: d > 0 ? 28 : -28, opacity: 0, filter: "blur(4px)" }),
              center: { y: 0, opacity: 1, filter: "blur(0px)" },
              exit: (d: number) => ({ y: d > 0 ? -28 : 28, opacity: 0, filter: "blur(4px)" }),
            }}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="absolute inset-0"
          >
            {index === 0 && children}
            {index === 1 && <WeatherCard onPick={() => setPicking(true)} picking={picking} onClose={() => setPicking(false)} />}
            {index === 2 && <NextUpCard />}
            {index === 3 && <TasksCard />}
            {index === 4 && <WorkdayCard />}
            {index === 5 && <FortuneCard />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Noktalar */}
      <div className="mt-1 flex justify-center gap-1">
        {Array.from({ length: count }, (_, i) => (
          <button
            key={i}
            onClick={() => {
              setDir(i > index ? 1 : -1);
              setIndex(i);
            }}
            aria-label={`${i + 1}. kart`}
            className={cn(
              "h-1 rounded-full transition-all",
              i === index ? "w-4 bg-primary/70" : "w-1 bg-border hover:bg-muted-foreground/40",
            )}
          />
        ))}
      </div>
    </div>
  );
}

/* ─── Saat + hava ─────────────────────────────────────────────────────────── */

function WeatherCard({ onPick, picking, onClose }: { onPick: () => void; picking: boolean; onClose: () => void }) {
  const [city, setCity] = useCity();
  const { weather, failed } = useWeather(city);
  const now = useClock();
  const anchor = useRef<HTMLButtonElement>(null);
  const time = now?.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: city.tz }) ?? "--:--";
  const date = now?.toLocaleDateString("tr-TR", { weekday: "long", day: "numeric", month: "long", timeZone: city.tz }) ?? "";
  const d = weather ? describe(weather.code, weather.day) : null;

  return (
    <>
      <button
        ref={anchor}
        onClick={onPick}
        className="group flex h-full w-full items-center gap-3 rounded-xl p-2 text-left transition-colors hover:bg-muted/60"
      >
        <motion.span
          className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-xl"
          animate={{ rotate: [0, -6, 6, 0] }}
          transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
        >
          {d?.icon ?? (failed ? "🌡️" : <Loader2 className="size-4 animate-spin text-muted-foreground" />)}
        </motion.span>
        <span className="min-w-0 flex-1 leading-tight">
          <span className="flex items-baseline gap-1.5 whitespace-nowrap">
            <span className="font-mono text-sm font-semibold tabular-nums">{time}</span>
            {weather && <span className="text-sm font-medium">· {weather.temp}°</span>}
          </span>
          <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">
              {city.name}
              {d ? ` · ${d.label}` : failed ? " · hava alınamadı" : ""}
            </span>
          </span>
        </span>
      </button>
      <CityPicker anchor={anchor} open={picking} onClose={onClose} city={city} onPick={setCity} date={date} />
    </>
  );
}

function CityPicker({
  anchor,
  open,
  onClose,
  city,
  onPick,
  date,
}: {
  anchor: React.RefObject<HTMLElement | null>;
  open: boolean;
  onClose: () => void;
  city: City;
  onPick: (c: City) => void;
  date: string;
}) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<City[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setResults([]);
      return;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(
          `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(term)}&count=6&language=tr&format=json`,
        );
        const j = await res.json();
        if (!alive) return;
        setResults(
          (j.results ?? []).map((r: { name: string; latitude: number; longitude: number; timezone: string; admin1?: string; country?: string }) => ({
            name: r.name,
            lat: r.latitude,
            lon: r.longitude,
            tz: r.timezone || "Europe/Istanbul",
            region: [r.admin1, r.country].filter(Boolean).join(", "),
          })),
        );
      } catch {
        if (alive) setResults([]);
      } finally {
        if (alive) setLoading(false);
      }
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  const pick = (c: City) => {
    onPick(c);
    setQ("");
    onClose();
  };

  const list = q.trim().length >= 2 ? results : QUICK;

  return (
    <Floating anchor={anchor} open={open} onClose={onClose} width={272} label="Şehir seç">
      <div className="p-3">
        <p className="mb-2 text-xs text-muted-foreground capitalize">{date}</p>
        <label className="flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5 focus-within:border-primary">
          <Search className="size-3.5 text-muted-foreground" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Şehir ara…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          />
          {loading && <Loader2 className="size-3.5 animate-spin text-muted-foreground" />}
        </label>
        <ul className="mt-2 max-h-60 space-y-0.5 overflow-y-auto">
          {list.map((c) => {
            const on = c.name === city.name && Math.abs(c.lat - city.lat) < 0.05;
            return (
              <li key={`${c.name}-${c.lat}`}>
                <button
                  onClick={() => pick(c)}
                  className={cn(
                    "flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors hover:bg-muted",
                    on && "bg-primary/10 text-primary",
                  )}
                >
                  <MapPin className="size-3.5 shrink-0 opacity-60" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{c.name}</span>
                    {c.region && <span className="block truncate text-xs text-muted-foreground">{c.region}</span>}
                  </span>
                  {on && <Check className="size-3.5" />}
                </button>
              </li>
            );
          })}
          {q.trim().length >= 2 && !loading && results.length === 0 && (
            <li className="px-2.5 py-3 text-center text-xs text-muted-foreground">Bulunamadı</li>
          )}
        </ul>
      </div>
    </Floating>
  );
}

/* ─── Mesai ilerlemesi ────────────────────────────────────────────────────── */

function WorkdayCard() {
  const work = useSettings((s) => s.work);
  const now = useClock();

  let title = "Mesai";
  let sub = "";
  let pct = 0;
  let icon = "⏳";
  let bar = false;

  if (now) {
    const weekday = (now.getDay() + 6) % 7; // 0 = Pazartesi
    const m = now.getHours() * 60 + now.getMinutes();
    const today = hoursFor(work, weekday); // Cumartesi gibi günlerin kendi saati olabilir
    const start = toMin(today?.start ?? work.start);
    const end = toMin(today?.end ?? work.end);
    const lunchS = toMin(work.lunchStart);
    const lunchE = lunchS + work.lunchMin;
    const fmt = (mins: number) => {
      const h = Math.floor(mins / 60);
      const r = mins % 60;
      return h > 0 ? `${h} sa ${r} dk` : `${r} dk`;
    };

    if (!today) {
      icon = "🌴";
      title = "Bugün tatil";
      sub = "Keyfini çıkar";
    } else if (m < start) {
      icon = "☕";
      title = `Mesaiye ${fmt(start - m)}`;
      sub = `${today.start} – ${today.end}`;
    } else if (m >= end) {
      icon = "🌙";
      title = "Mesai bitti";
      sub = "Yarın görüşürüz";
      pct = 100;
    } else {
      pct = Math.round(((m - start) / (end - start)) * 100);
      bar = true;
      if (m >= lunchS && m < lunchE) {
        icon = "🍽️";
        title = `Öğle arası · ${fmt(lunchE - m)}`;
      } else if (m < lunchS && lunchS - m <= 60) {
        icon = "🥪";
        title = `Öğle arasına ${fmt(lunchS - m)}`;
      } else {
        icon = pct >= 85 ? "🏁" : "⏳";
        title = `Paydosa ${fmt(end - m)}`;
      }
    }
  }

  return (
    <div className="flex h-full items-center gap-3 rounded-xl p-2">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-lg">{icon}</span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block truncate text-sm font-medium">{title}</span>
        {bar ? (
          <span className="mt-1.5 flex items-center gap-2">
            <span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
              <motion.span
                className="block h-full rounded-full bg-primary"
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.8, ease: "easeOut" }}
              />
            </span>
            <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">%{pct}</span>
          </span>
        ) : (
          <span className="block truncate text-xs text-muted-foreground">{sub}</span>
        )}
      </span>
    </div>
  );
}
