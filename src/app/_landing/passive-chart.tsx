import { formatWholeShare, plural } from "@/app/_landing/format";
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

const x = (index: number) => LEFT + (PLOT_WIDTH * (index + 0.5)) / 4;
const y = (share: number) => TOP + PLOT_HEIGHT * (1 - share);

export function PassiveChart({ lessons }: { lessons: PublicLesson[] }) {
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
          <line
            key={point.index}
            x1={x(previous.index)}
            y1={y(previous.share)}
            x2={x(point.index)}
            y2={y(point.share)}
            stroke={COLOUR}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeDasharray={
              point.index - previous.index > 1 ? "5 4" : undefined
            }
          />
        );
      })}
      {points.map((point) => (
        <g key={point.index}>
          <circle
            data-group
            cx={x(point.index)}
            cy={y(point.share)}
            r={6}
            fill={COLOUR}
            strokeWidth={2}
            className="stroke-background"
          >
            <title>{`Lesson ${point.index + 1}: ${formatWholeShare(point.share)}, ${plural(lessons[point.index].students, "student", "students")}`}</title>
          </circle>
          <text
            x={x(point.index) + 12}
            y={y(point.share) - 10}
            className="fill-foreground stroke-background text-[13px] font-semibold [paint-order:stroke]"
            strokeWidth={4}
          >
            {formatWholeShare(point.share)}
          </text>
        </g>
      ))}
    </svg>
  );
}
