import Link from "next/link";
import { Camera, Disc3, BadgeDollarSign, ArrowRight } from "lucide-react";
import RecordMark from "@/components/RecordMark";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center px-6 text-center">
      <main className="flex flex-col items-center gap-8 max-w-md">
        <RecordMark size={128} />

        <div>
          <h1 className="font-display text-5xl font-bold tracking-tight">CrateCheck</h1>
          <p className="text-lg text-muted mt-3">
            Snap any vinyl record and instantly see what it&apos;s worth — the exact
            pressing, priced by condition.
          </p>
        </div>

        <ul className="flex flex-col gap-3 text-left w-full max-w-xs">
          {[
            { Icon: Camera, t: "Point at the cover — no typing" },
            { Icon: Disc3, t: "Tells originals from reissues (up to 100× the value)" },
            { Icon: BadgeDollarSign, t: "Real Discogs prices by condition — not a chatbot guess" },
          ].map(({ Icon, t }) => (
            <li key={t} className="flex items-center gap-3">
              <span className="w-9 h-9 rounded-full bg-surface border border-border flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-accent" />
              </span>
              <span className="text-sm text-foreground/90">{t}</span>
            </li>
          ))}
        </ul>

        <Link
          href="/scan"
          className="press flex items-center gap-2 rounded-full bg-accent text-white font-semibold px-10 py-4 text-lg"
        >
          Scan a record <ArrowRight className="w-5 h-5" />
        </Link>
        <p className="text-xs text-muted">Free · no signup · works on your phone</p>
      </main>
    </div>
  );
}
