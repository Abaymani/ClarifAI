"use client";

import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
  type MotionValue,
} from "motion/react";

import { formatWholeShare, plural } from "@/app/_landing/format";
import { EASE_OUT, useRevealed } from "@/app/_landing/reveal";
import type { PublicLesson } from "@/lib/public/statistics";

// The portal's P colour (DL-080), so both pages read the same.
const COLOUR = "#e34948";
const WIDTH = 720;
const HEIGHT = 300;
const LEFT = 44;
const RIGHT = 12;
const TOP = 30;
const BOTTOM = 44;
const PLOT_WIDTH = WIDTH - LEFT - RIGHT;
const PLOT_HEIGHT = HEIGHT - TOP - BOTTOM;

// The line rises from 0 % and overshoots a little before it settles; later
// switches move it straight to the new values (DL-106).
const RISE = {
  type: "spring",
  visualDuration: 1.1,
  bounce: 0.3,
  delay: 0.2,
} as const;
const MOVE = { type: "spring", visualDuration: 0.6, bounce: 0.15 } as const;

const x = (index: number) => LEFT + (PLOT_WIDTH * (index + 0.5)) / 4;
const y = (share: number) => TOP + PLOT_HEIGHT * (1 - share);

// One moving share per lesson; there are always four.
function useLessonShares(
  lessons: readonly PublicLesson[],
): MotionValue<number>[] {
  const first = useMotionValue(lessons[0]?.share ?? 0);
  const second = useMotionValue(lessons[1]?.share ?? 0);
  const third = useMotionValue(lessons[2]?.share ?? 0);
  const fourth = useMotionValue(lessons[3]?.share ?? 0);
  return useMemo(
    () => [first, second, third, fourth],
    [first, second, third, fourth],
  );
}

export function PassiveChart({ lessons }: { lessons: PublicLesson[] }) {
  const shown = useRevealed();
  const reduced = useReducedMotion();
  const shares = useLessonShares(lessons);
  const risen = useRef(false);

  // The server draws the final values, so the chart is right without
  // JavaScript. In the browser the line drops to 0 % before the first paint,
  // while the chart is still hidden, and rises once it is in view.
  useLayoutEffect(() => {
    if (!reduced) for (const share of shares) share.jump(0);
  }, [reduced, shares]);

  useEffect(() => {
    if (!shown) return;
    const first = !risen.current;
    risen.current = true;
    const controls = lessons.flatMap((lesson, index) => {
      if (lesson.share === null) return [];
      if (reduced) {
        shares[index].jump(lesson.share);
        return [];
      }
      return [animate(shares[index], lesson.share, first ? RISE : MOVE)];
    });
    return () => controls.forEach((control) => control.stop());
  }, [lessons, reduced, shares, shown]);

  const points = lessons.flatMap((lesson, index) =>
    lesson.share === null ? [] : [{ index, share: lesson.share }],
  );
  const divider = LEFT + PLOT_WIDTH / 2;

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className="w-full"
      role="img"
      aria-label={lessons
        .map(
          (lesson, index) =>
            `Lesson ${index + 1}: ${lesson.share === null ? "no data" : formatWholeShare(lesson.share)}, ${plural(lesson.students, "student", "students")}`,
        )
        .join(". ")}
    >
      {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
        <g key={tick}>
          <line
            x1={LEFT}
            x2={WIDTH - RIGHT}
            y1={y(tick)}
            y2={y(tick)}
            className="stroke-border"
          />
          <text
            x={LEFT - 8}
            y={y(tick) + 4}
            textAnchor="end"
            className="fill-muted-foreground text-[11px]"
          >
            {formatWholeShare(tick)}
          </text>
        </g>
      ))}

      {/* Students first reflected with ClarifAI at the end of lesson 2. */}
      <line
        x1={divider}
        x2={divider}
        y1={TOP - 22}
        y2={TOP + PLOT_HEIGHT}
        strokeDasharray="4 4"
        className="stroke-muted-foreground/50"
      />
      {(["Pre-intervention", "Post-intervention"] as const).map(
        (label, half) => (
          <text
            key={label}
            x={LEFT + (PLOT_WIDTH * (half * 2 + 1)) / 4}
            y={TOP - 12}
            textAnchor="middle"
            className="fill-muted-foreground text-[12px] font-medium"
          >
            {label}
          </text>
        ),
      )}

      {lessons.map((lesson, index) => (
        <g key={index}>
          {/* The students fade in behind the rising line, lesson by lesson. */}
          <motion.g
            data-reveal
            initial={{ opacity: 0 }}
            animate={shown ? { opacity: 1 } : undefined}
            transition={
              reduced
                ? { duration: 0 }
                : { duration: 0.8, ease: EASE_OUT, delay: 0.5 + index * 0.12 }
            }
          >
            {lesson.studentShares.map((share, student) => (
              <circle
                key={student}
                data-student
                // Spread sideways so students with the same share stay visible.
                cx={x(index) + (((student * 37) % 23) - 11) * 2}
                cy={y(share)}
                r={3.5}
                fill={COLOUR}
                opacity={0.22}
              />
            ))}
          </motion.g>
          <text
            x={x(index)}
            y={HEIGHT - 22}
            textAnchor="middle"
            className="fill-foreground text-[13px]"
          >
            Lesson {index + 1}
          </text>
          <text
            x={x(index)}
            y={HEIGHT - 6}
            textAnchor="middle"
            className="fill-muted-foreground text-[11px]"
          >
            n = {lesson.students}
          </text>
        </g>
      ))}

      {points.slice(1).map((point, i) => {
        const previous = points[i];
        return (
          <Segment
            key={point.index}
            from={previous.index}
            to={point.index}
            fromShare={shares[previous.index]}
            toShare={shares[point.index]}
          />
        );
      })}
      {points.map((point) => (
        <GroupPoint
          key={point.index}
          index={point.index}
          share={shares[point.index]}
          title={`Lesson ${point.index + 1}: ${formatWholeShare(point.share)}, ${plural(lessons[point.index].students, "student", "students")}`}
        />
      ))}
    </svg>
  );
}

function Segment({
  from,
  to,
  fromShare,
  toShare,
}: {
  from: number;
  to: number;
  fromShare: MotionValue<number>;
  toShare: MotionValue<number>;
}) {
  const y1 = useTransform(fromShare, y);
  const y2 = useTransform(toShare, y);
  return (
    <motion.line
      x1={x(from)}
      y1={y1}
      x2={x(to)}
      y2={y2}
      stroke={COLOUR}
      strokeWidth={2.5}
      strokeLinecap="round"
      // Dashed across a lesson without students.
      strokeDasharray={to - from > 1 ? "5 4" : undefined}
    />
  );
}

function GroupPoint({
  index,
  share,
  title,
}: {
  index: number;
  share: MotionValue<number>;
  title: string;
}) {
  const cy = useTransform(share, y);
  const labelY = useTransform(share, (value) => y(value) - 10);
  // The label counts along with the point, so it always reads its height.
  const label = useTransform(share, (value) =>
    formatWholeShare(Math.max(0, value)),
  );
  return (
    <g>
      <motion.circle
        data-group
        cx={x(index)}
        cy={cy}
        r={6}
        fill={COLOUR}
        strokeWidth={2}
        className="stroke-background"
      >
        <title>{title}</title>
      </motion.circle>
      <motion.text
        x={x(index) + 12}
        y={labelY}
        aria-hidden="true"
        className="fill-foreground stroke-background text-[13px] font-semibold [paint-order:stroke]"
        strokeWidth={4}
      >
        {label}
      </motion.text>
    </g>
  );
}
