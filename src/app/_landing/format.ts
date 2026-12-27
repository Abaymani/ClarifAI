// English figures for the public start page, in APA style: a true minus sign, no
// leading zero on p, and intervals in brackets.
import type { CoderPair, Interval } from "@/lib/admin/coder-agreement";
import { landisKoch, type LandisKochBand } from "@/lib/admin/cohen-kappa";

const LOCALE = "en-GB";
const SHARE = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const WHOLE_SHARE = new Intl.NumberFormat(LOCALE, {
  style: "percent",
  maximumFractionDigits: 0,
});
const ONE_DECIMAL = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const SIGNED_ONE_DECIMAL = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
  signDisplay: "exceptZero",
});
const TWO_DECIMALS = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const THREE_DECIMALS = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const COUNT = new Intl.NumberFormat(LOCALE);
const DATE = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: "long",
  timeZone: "Europe/Stockholm",
});

export const DASH = "–";

function minus(text: string): string {
  return text.replace(/-/g, "−");
}

export function formatShare(value: number | null): string {
  return value === null ? DASH : SHARE.format(value);
}

export function formatWholeShare(value: number): string {
  return WHOLE_SHARE.format(value);
}

// A change in percentage points, such as "−9.5 pp".
export function formatPoints(value: number | null): string {
  return value === null
    ? DASH
    : `${minus(SIGNED_ONE_DECIMAL.format(value * 100))} pp`;
}

export function formatUnsignedPoints(value: number | null): string {
  return value === null ? DASH : `${ONE_DECIMAL.format(value * 100)} pp`;
}

export function formatPointsInterval(interval: Interval | null): string {
  if (!interval) return DASH;
  const [low, high] = interval.map((bound) =>
    minus(SIGNED_ONE_DECIMAL.format(bound * 100)),
  );
  return `[${low}, ${high}]`;
}

// Statistics and κ, with two decimals.
export function formatStatistic(value: number | null): string {
  return value === null ? DASH : minus(TWO_DECIMALS.format(value));
}

export function formatInterval(interval: Interval | null): string {
  if (!interval) return DASH;
  return `[${formatStatistic(interval[0])}, ${formatStatistic(interval[1])}]`;
}

export function formatP(p: number | null): string {
  if (p === null) return `p = ${DASH}`;
  if (p < 0.001) return "p < .001";
  return `p = ${THREE_DECIMALS.format(p).replace(/^0/, "")}`;
}

export function formatCount(value: number): string {
  return COUNT.format(value);
}

export function formatDate(iso: string): string {
  return DATE.format(new Date(iso));
}

export function plural(count: number, one: string, many: string): string {
  return `${formatCount(count)} ${count === 1 ? one : many}`;
}

// Landis and Koch (1977).
const BANDS: Record<LandisKochBand, string> = {
  poor: "Poor",
  slight: "Slight",
  fair: "Fair",
  moderate: "Moderate",
  substantial: "Substantial",
  almostPerfect: "Almost perfect",
};

export function bandName(kappa: number): string {
  return BANDS[landisKoch(kappa)];
}

// The researchers are not named on the public page.
const PAIRS: Record<CoderPair, string> = {
  "R1-R2": "Human 1 – Human 2",
  "AI-R1": "AI – Human 1",
  "AI-R2": "AI – Human 2",
};

export function pairName(pair: CoderPair): string {
  return PAIRS[pair];
}
