"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle, Upload } from "lucide-react";

import { publishPublicStatisticsAction } from "@/app/admin/(portal)/public-actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function PublishPanel({
  status,
  missingKappa,
}: {
  // Such as "Publicerad 27 december 2026 14:05 av Armin"; null before the first.
  status: string | null;
  missingKappa: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function publish() {
    setError(null);
    startTransition(async () => {
      const result = await publishPublicStatisticsAction();
      if (result.ok) router.refresh();
      else setError(result.error);
    });
  }

  return (
    <section className="max-w-4xl rounded-xl border bg-background p-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold">
            {status ?? "Inte publicerad än"}
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Publicera läser hela databasen en gång, räknar om andelen promptar
            med P och tar med det senast beräknade κ-resultatet från
            Överensstämmelse κ. Startsidan får bara antal och andelar, aldrig
            deltagarkoder eller text.
          </p>
          {missingKappa ? (
            <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
              Den publicerade sidan saknar κ, eftersom κ-resultatet saknades
              eller var beräknat på ett äldre sätt. Beräkna κ igen och publicera
              sedan.
            </p>
          ) : null}
        </div>
        <Button type="button" onClick={publish} disabled={pending}>
          {pending ? (
            <LoaderCircle aria-hidden="true" className="animate-spin" />
          ) : (
            <Upload aria-hidden="true" />
          )}
          {pending ? "Publicerar …" : "Publicera"}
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
