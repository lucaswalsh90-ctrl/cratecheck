import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center px-6 text-center">
      <main className="flex flex-col items-center gap-8 max-w-md">
        <div className="w-32 h-32 rounded-full bg-black border-4 border-surface-2 grid place-items-center shadow-2xl">
          <div className="w-24 h-24 rounded-full border border-border grid place-items-center">
            <div className="w-9 h-9 rounded-full bg-accent" />
          </div>
        </div>

        <div>
          <h1 className="text-4xl font-bold tracking-tight">CrateCheck</h1>
          <p className="text-lg text-muted mt-3">
            Snap any vinyl record and instantly see what it&apos;s worth — the exact
            pressing, priced by condition.
          </p>
        </div>

        <ul className="text-sm text-muted space-y-1.5">
          <li>📷 Point at the cover — no typing</li>
          <li>💿 Tells originals from reissues (up to 100× the value)</li>
          <li>💵 Live Discogs prices by condition</li>
        </ul>

        <Link
          href="/scan"
          className="rounded-full bg-accent text-black font-semibold px-10 py-4 text-lg"
        >
          Scan a record
        </Link>
        <p className="text-xs text-muted">3 free scans a day · no signup</p>
      </main>
    </div>
  );
}
