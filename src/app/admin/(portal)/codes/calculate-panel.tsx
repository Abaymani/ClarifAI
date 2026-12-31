"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Calculator, LoaderCircle, RefreshCw } from "lucide-react";

import { calculateCodeOccurrencesAction } from "@/app/admin/(portal)/code-actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function CalculatePanel({
  status,
}: {
  // Such as "Beräknad 31 december 2026 14:02 av Armin"; null before the first.
  status: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function calculate() {
    setError(null);
    startTransition(async () => {
      const result = await calculateCodeOccurrencesAction();
      if (result.ok) router.refresh();
      else setError(result.error);
    });
  }

  return (
    <section className="max-w-4xl rounded-xl border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {status ?? "Inte beräknad än"}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Beräkna läser alla sessioner en gång och sparar var AI:n gett varje
            kod, men ingen text. Sidan läser sedan bara det sparade resultatet,
            och Slumpa prompt läser bara promptens egen session. Ny AI-kodning
            syns först när någon beräknar igen.
          </p>
        </div>
        <Button type="button" onClick={calculate} disabled={pending}>
          {pending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : status ? (
            <RefreshCw aria-hidden="true" />
          ) : (
            <Calculator aria-hidden="true" />
          )}
          {pending ? "Beräknar …" : status ? "Beräkna igen" : "Beräkna"}
        </Button>
      </div>
      {error ? (
        <Alert variant="destructive" className="mt-3">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </section>
  );
}
