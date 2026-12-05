"use client";

import { usePassport } from "@/lib/discovery-hooks";
import Link from "next/link";
import { useLogRecords } from "@/lib/log-hooks";
import { useSignedIn } from "@/lib/use-signed-in";
import { PassportStamp } from "@/components/passport-stamp";
import {
  ButtonLink,
  EmptyState,
  Note,
  PageHeader,
  Plate,
  Section,
} from "@/components/ui/primitives";

export default function PassportPage() {
  const { data: stamps, isLoading } = usePassport();

  // Countries charted in the Log: the account's, plus any not yet synced.
  const { records } = useLogRecords();
  const { ready, signedIn } = useSignedIn();
  const charted = records.filter((r) => r.status === "solved");
  const unkept = charted.filter((r) => !r.synced).length;

  const first = stamps?.length
    ? stamps
        .map((s) => (s.firstVisitedAt ? new Date(s.firstVisitedAt) : null))
        .filter((d): d is Date => Boolean(d))
        .sort((a, b) => a.getTime() - b.getTime())[0]
    : null;

  return (
    <section className="space-y-8">
      <PageHeader
        corner="Sheet 03 · Passport"
        title="Passport"
        marginalia={
          stamps && stamps.length > 0
            ? `${stamps.length} ${stamps.length === 1 ? "stamp" : "stamps"}${
                first
                  ? ` · first entry ${first.toLocaleDateString(undefined, {
                      month: "short",
                      year: "numeric",
                    })}`
                  : ""
              }`
            : "Everywhere you've been"
        }
      />

      {isLoading && <Note>Turning the pages…</Note>}

      {stamps && stamps.length === 0 && (
        <EmptyState
          title="No stamps yet"
          body="Mark a trip as completed and its country is stamped in here — the passport fills as you go."
          action={
            <ButtonLink href="/trips" variant="primary" cartouche>
              Go to your trips
            </ButtonLink>
          }
        />
      )}

      {stamps && stamps.length > 0 && (
        <Plate className="p-8 sm:p-12">
          <div className="flex flex-wrap justify-center gap-8 sm:justify-start">
            {stamps.map((stamp, i) => (
              <PassportStamp key={stamp.code} stamp={stamp} index={i} />
            ))}
          </div>
        </Plate>
      )}

      {charted.length > 0 && (
        <Section
          heading="Charted in the Log"
          aside={`${charted.length} ${charted.length === 1 ? "country" : "countries"}`}
        >
          <Plate className="p-8 sm:p-12">
            <div className="flex flex-wrap justify-center gap-8 sm:justify-start">
              {charted.map((h, i) => (
                <PassportStamp
                  key={h.no}
                  index={i + 3}
                  stamp={{
                    code: h.code,
                    name: h.name,
                    firstVisitedAt: `${h.date}T12:00:00Z`,
                    visitCount: 1,
                  }}
                  label="Charted"
                  tone="charted"
                  footnote={`No. ${h.no} · ${h.cluesUsed} ${h.cluesUsed === 1 ? "clue" : "clues"}`}
                />
              ))}
            </div>
          </Plate>
          {ready && !signedIn && unkept > 0 && (
            <Note>
              Kept on this device only.{" "}
              <Link
                href="/sign-in?redirect_url=%2Fpassport"
                className="font-medium text-brass-ink underline decoration-brass/50 underline-offset-2"
              >
                Sign in
              </Link>{" "}
              to keep {unkept === 1 ? "it" : "them"} on your account.
            </Note>
          )}
        </Section>
      )}
    </section>
  );
}
