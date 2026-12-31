import Link from "next/link";
import { ArrowRight } from "lucide-react";

import { Reveal } from "@/app/_landing/reveal";

export function FrameworkLink() {
  return (
    <Reveal>
      <Link
        href="/framework"
        className="group flex flex-col gap-5 rounded-2xl bg-primary px-6 py-7 text-primary-foreground shadow-sm transition-[translate,box-shadow] duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring sm:flex-row sm:items-center sm:justify-between sm:px-8"
      >
        <span className="flex flex-col gap-1.5">
          <span className="font-heading text-2xl font-semibold tracking-tight sm:text-3xl">
            See the full coding framework with examples
          </span>
          <span className="max-w-xl text-primary-foreground/70">
            The passive, active and constructive prompt codes and the sequence
            codes behind these figures.
          </span>
        </span>
        <span
          aria-hidden="true"
          className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary-foreground text-primary transition-transform duration-300 ease-out group-hover:translate-x-1.5"
        >
          <ArrowRight className="size-5" />
        </span>
      </Link>
    </Reveal>
  );
}
