"use client";

import type { ReactElement, ReactNode } from "react";

import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Hovering or focusing a count lists who it rests on, so researchers can see which
// participants a subset holds (DL-104). Portal only: the start page and the LaTeX
// copies never show participant codes.
export function ParticipantCodes({
  codes,
  children,
  render = <span />,
}: {
  codes: readonly string[];
  children: ReactNode;
  // The element that shows the count, such as a text in an SVG chart.
  render?: ReactElement;
}) {
  if (codes.length === 0) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger
        render={render}
        delay={150}
        tabIndex={0}
        className="cursor-help underline decoration-dotted underline-offset-2"
      >
        {children}
      </TooltipTrigger>
      <TooltipContent className="block max-w-sm text-left leading-relaxed">
        {codes.join(", ")}
      </TooltipContent>
    </Tooltip>
  );
}
