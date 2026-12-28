// Types only: the module's runtime reaches node:crypto, which the browser lacks.
import type {
  AgreementTranscript,
  AgreementVariant,
  AlphaShortfall,
  Coder,
  CoderPair,
  Difference,
  Interval,
  PairAgreement,
} from "@/lib/admin/coder-agreement";
import { landisKoch, type LandisKochBand } from "@/lib/admin/cohen-kappa";
import type { IcapLevel } from "@/lib/admin/icap-counts";
import { ALPHA_MINIMUMS } from "@/lib/admin/krippendorff-alpha";
import { compareParticipantCodes } from "@/lib/admin/participant-codes";
import { researcherName } from "@/lib/admin/researchers";

export type AgreementCode = { code: string; name: string; level: IcapLevel };

// Intervals from fewer transcripts are shown but marked as unreliable (DL-077).
export const UNCERTAIN_BELOW = 10;

export const PAIR_CODERS: Record<CoderPair, [Coder, Coder]> = {
  "R1-R2": ["R1", "R2"],
  "AI-R1": ["AI", "R1"],
  "AI-R2": ["AI", "R2"],
};

const ALPHA = new Intl.NumberFormat("sv-SE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const SIGNED = new Intl.NumberFormat("sv-SE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
  signDisplay: "exceptZero",
});
const UNCERTAIN_STYLE =
  "rounded-md bg-amber-100 px-1.5 py-0.5 text-xs font-medium text-amber-900 dark:bg-amber-950/50 dark:text-amber-200";

// "801 L2, 801 L3, 805 L1": the transcripts a pair's n counts, under the codes the
// portal shows them by (DL-104). They are the variant's lesson's transcripts that
// both coders coded, or all three on that base, as the calculation picks them.
// Empty when they do not add up to n, so a result stored under other rules never
// gets a wrong list.
export function pairTranscriptLabels(
  transcripts: readonly AgreementTranscript[],
  variant: Pick<AgreementVariant, "lesson" | "base">,
  pair: Pick<PairAgreement, "pair" | "transcripts">,
  studyCodes: Record<string, string>,
): string[] {
  const needed: readonly Coder[] =
    variant.base === "allThree" ? ["R1", "R2", "AI"] : PAIR_CODERS[pair.pair];
  const shared = transcripts.filter(
    (transcript) =>
      (variant.lesson === null || transcript.lesson === variant.lesson) &&
      needed.every((coder) => transcript.coders.includes(coder)),
  );
  if (shared.length !== pair.transcripts) return [];
  return shared
    .map((transcript) => ({
      code: studyCodes[transcript.sessionId] ?? transcript.participantCode,
      lesson: transcript.lesson,
    }))
    .sort(
      (a, b) => compareParticipantCodes(a.code, b.code) || a.lesson - b.lesson,
    )
    .map(({ code, lesson }) => `${code} L${lesson}`);
}

export function coderName(coder: Coder): string {
  return coder === "AI" ? "AI" : researcherName(coder);
}

export function pairName(pair: CoderPair): string {
  const [first, second] = PAIR_CODERS[pair];
  return `${coderName(first)} – ${coderName(second)}`;
}

export function formatAlpha(value: number | null): string {
  return value === null ? "–" : ALPHA.format(value);
}

// Kappa is shown like alpha, with two decimals.
export const formatKappa = formatAlpha;

// Landis and Koch's (1977) bands, with their English names so they can be found in
// the literature (DL-095).
export const LANDIS_KOCH: {
  band: LandisKochBand;
  range: string;
  name: string;
  english: string;
}[] = [
  {
    band: "poor",
    range: "under 0,00",
    name: "Sämre än slumpen",
    english: "poor",
  },
  { band: "slight", range: "0,00–0,20", name: "Obetydlig", english: "slight" },
  { band: "fair", range: "0,21–0,40", name: "Någorlunda", english: "fair" },
  {
    band: "moderate",
    range: "0,41–0,60",
    name: "Måttlig",
    english: "moderate",
  },
  {
    band: "substantial",
    range: "0,61–0,80",
    name: "Betydande",
    english: "substantial",
  },
  {
    band: "almostPerfect",
    range: "0,81–1,00",
    name: "Nästan perfekt",
    english: "almost perfect",
  },
];

// Such as "Måttlig (moderate)".
export function landisKochName(value: number): string {
  const { name, english } = LANDIS_KOCH.find(
    (entry) => entry.band === landisKoch(value),
  )!;
  return `${name} (${english})`;
}

// "till" rather than a dash when a bound is negative, so the minus sign can't be
// mistaken for the dash.
export function formatInterval(
  interval: Interval | null,
  label: string,
): string {
  if (!interval) return `${label} kan inte beräknas`;
  const [low, high] = interval.map((bound) => ALPHA.format(bound));
  return `${label} ${low}${interval[0] < 0 ? " till " : "–"}${high}`;
}

// A signed change with its interval, such as "+0,03 (95 % KI 0,01–0,05)".
export function formatChange(difference: Difference | null): string {
  if (!difference) return "kan inte beräknas";
  return `${SIGNED.format(difference.estimate)} (${formatInterval(difference.interval, "95 % KI")})`;
}

export function formatDifference(difference: Difference | null): string {
  return `Jämfört med ${pairName("R1-R2")}: ${formatChange(difference)}`;
}

const MINIMUM = new Intl.NumberFormat("sv-SE", {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});

// Krippendorff's q for both minimums, such as "q: 0,03 under 0,800 · 0,00 under
// 0,667" (DL-090).
export function formatShortfall(q: AlphaShortfall): string {
  return `q: ${formatShare(q.reliable)} under ${MINIMUM.format(ALPHA_MINIMUMS.reliable)} · ${formatShare(q.tentative)} under ${MINIMUM.format(ALPHA_MINIMUMS.tentative)}`;
}

// A share that rounds to 0 or 1 without being it would claim more certainty than
// 2,000 draws give.
function formatShare(share: number): string {
  if (share > 0 && share < 0.005) return "< 0,01";
  if (share < 1 && share > 0.995) return "> 0,99";
  return ALPHA.format(share);
}

export function Uncertain({
  transcripts,
  long = false,
}: {
  transcripts: number;
  long?: boolean;
}) {
  if (transcripts >= UNCERTAIN_BELOW) return null;
  return (
    <span
      className={UNCERTAIN_STYLE}
      title={`Färre än ${UNCERTAIN_BELOW} transkript`}
    >
      {long ? `Osäkert: färre än ${UNCERTAIN_BELOW} transkript` : "Osäkert"}
    </span>
  );
}
