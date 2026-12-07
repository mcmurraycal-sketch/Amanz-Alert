import type { Metadata } from "next";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { timingSafeEqual } from "node:crypto";
import { getServerSupabase } from "@/lib/supabase-server";
import { CopyButton, ThisDevice } from "./AdminClient";

/**
 * Private metrics dashboard — the "start counting" half of the project.
 *
 * Access: /admin/metrics?key=<ADMIN_TOKEN>. If ADMIN_TOKEN is not set, the
 * page only renders on a local dev server and 404s in production. It is not
 * linked anywhere, is excluded from robots/sitemap, and is noindex.
 *
 * The numbers come from the admin_metrics() database function, which returns
 * aggregates only. The gate keeps the page out of view; the data itself is
 * not secret (it's the same nature of data as the public /stats page).
 */

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Metrics (private)",
  robots: { index: false, follow: false, nocache: true },
};

type LoopOutcome =
  | "pending"
  | "acknowledged"
  | "escalated"
  | "resolved"
  | "no_response"
  | "rejected";

type Loop = {
  complaint_sent_at: string;
  response_at: string | null;
  municipality: string | null;
  suburb: string | null;
  authority_name: string | null;
  channel: string;
  outcome: LoopOutcome;
};

type Place = {
  suburb: string | null;
  municipality: string | null;
  province: string | null;
  reports: number;
  last_at: string;
};

type Metrics = {
  generated_at: string;
  reports: {
    total_all: number;
    total: number;
    open: number;
    resolved: number;
    last_7d: number;
    last_30d: number;
    with_photo: number;
    corroborated: number;
    reporters: number;
    reporters_all: number;
    reporters_30d: number;
    repeat_reporters: number;
    provinces: number;
    places: number;
    last_report_at: string | null;
  };
  confirmations: number;
  complaints: { total: number; last_30d: number; reports_with_complaint: number };
  authorities: {
    total: number;
    municipalities: number;
    districts: number;
    provinces: number;
    with_email: number;
  };
  official_notices: { total: number; last_at: string | null };
  loops: {
    total: number;
    open: number;
    completed: number;
    responded: number;
    resolved: number;
    no_response: number;
    median_response_hours: number | null;
  };
  recent_loops: Loop[];
  top_places: Place[];
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isAuthorised(key: string | undefined): boolean {
  const expected = process.env.ADMIN_TOKEN;
  if (!expected) return process.env.NODE_ENV === "development";
  if (!key) return false;
  const a = Buffer.from(key);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

const TZ = "Africa/Johannesburg";

function fmtDate(iso: string | null): string {
  if (!iso) return "—";
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(iso));
}

function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-ZA", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** YYYY-MM-DD in South African time, for the ADMISSIONS.md metrics log. */
function isoDaySA(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

function daysBetween(fromIso: string, to: Date): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / 86_400_000);
}

function ago(iso: string | null, now: Date): string {
  if (!iso) return "never";
  const d = daysBetween(iso, now);
  if (d <= 0) return "today";
  if (d === 1) return "yesterday";
  if (d < 60) return `${d} days ago`;
  return `${Math.round(d / 30)} months ago`;
}

function fmtHours(h: number | null): string {
  if (h === null) return "—";
  if (h < 48) return `${h}h`;
  return `${(h / 24).toFixed(1)} days`;
}

function pct(n: number, d: number): number {
  return d > 0 ? Math.round((n / d) * 100) : 0;
}

function placeName(suburb: string | null, municipality: string | null): string {
  return [suburb, municipality].filter(Boolean).join(", ") || "Unknown";
}

function supabaseTableUrl(): string | null {
  try {
    const host = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").hostname;
    const ref = host.split(".")[0];
    return ref ? `https://supabase.com/dashboard/project/${ref}/editor` : null;
  } catch {
    return null;
  }
}

const OUTCOME_STYLE: Record<LoopOutcome, { label: string; className: string }> = {
  pending: { label: "Awaiting reply", className: "bg-slate-100 text-ink/70" },
  acknowledged: { label: "Acknowledged", className: "bg-amanzi-100 text-amanzi-700" },
  escalated: { label: "Escalated", className: "bg-amber-100 text-amber-800" },
  resolved: { label: "Resolved", className: "bg-emerald-100 text-emerald-800" },
  no_response: { label: "No response", className: "bg-alert-500/10 text-alert-600" },
  rejected: { label: "Rejected", className: "bg-alert-500/10 text-alert-600" },
};

// ---------------------------------------------------------------------------
// Small presentational pieces
// ---------------------------------------------------------------------------

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-sm font-semibold text-ink/70 uppercase tracking-wide mb-1">{title}</h2>
      {hint && <p className="text-sm text-ink/60 mb-3 max-w-prose">{hint}</p>}
      {!hint && <div className="mb-3" />}
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  sub,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "default" | "warn";
}) {
  return (
    <div className="border border-slate-200 rounded-lg bg-white p-4">
      <div className="text-xs text-ink/60 uppercase tracking-wide">{label}</div>
      <div
        className={`mt-1 text-2xl font-bold tabular-nums ${
          tone === "warn" ? "text-alert-600" : "text-ink"
        }`}
      >
        {value}
      </div>
      {sub && <div className="mt-1 text-xs text-ink/60">{sub}</div>}
    </div>
  );
}

function FunnelRow({ label, value, of }: { label: string; value: number; of: number }) {
  const width = of > 0 ? Math.max(2, pct(value, of)) : 0;
  return (
    <div>
      <div className="flex items-baseline justify-between text-sm">
        <span className="text-ink/80">{label}</span>
        <span className="tabular-nums text-ink font-medium">
          {value}
          {of > 0 && <span className="text-ink/50 font-normal"> · {pct(value, of)}%</span>}
        </span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-slate-100 overflow-hidden">
        <div className="h-full rounded-full bg-amanzi-500" style={{ width: `${width}%` }} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function AdminMetricsPage({
  searchParams,
}: {
  searchParams: Promise<{ key?: string | string[] }>;
}) {
  const sp = await searchParams;
  const key = Array.isArray(sp.key) ? sp.key[0] : sp.key;
  if (!isAuthorised(key)) notFound();

  const supabase = await getServerSupabase();
  const { data, error } = await supabase.rpc("admin_metrics");

  if (error || !data) {
    return (
      <div className="flex-1 max-w-4xl mx-auto w-full p-4 md:p-8">
        <h1 className="text-2xl font-bold mb-2">Metrics</h1>
        <p className="text-alert-600 text-sm">
          Couldn&apos;t load metrics{error?.message ? `: ${error.message}` : "."}
        </p>
      </div>
    );
  }

  const m = data as Metrics;
  const now = new Date(m.generated_at);
  const r = m.reports;
  const loops = m.loops;
  const tableUrl = supabaseTableUrl();

  const ownDevicesExcluded = r.total_all !== r.total || r.reporters_all !== r.reporters;
  const daysSinceLastReport = r.last_report_at ? daysBetween(r.last_report_at, now) : null;
  const stale = daysSinceLastReport === null || daysSinceLastReport > 30;

  const metricsLogRow = `| ${isoDaySA(now)} | ${r.reporters} | ${r.total} | ${r.open} | ${r.places} places · ${r.provinces} provinces | ${loops.total} loops (${loops.completed} closed) · ${m.complaints.total} complaints drafted |`;

  return (
    <div className="flex-1 max-w-4xl mx-auto w-full p-4 md:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-bold">Metrics</h1>
        <span className="text-xs text-ink/50">Updated {fmtDateTime(m.generated_at)} SAST</span>
      </div>
      <p className="text-sm text-ink/70 mt-1 max-w-prose">
        Private. Not linked, not indexed. Headline numbers exclude devices registered as
        your own, so they never overclaim.
      </p>

      {!ownDevicesExcluded && (
        <div className="mt-4 border border-amber-200 bg-amber-50 rounded-lg p-3 text-sm text-amber-900">
          Your own test reports are still counted as users. Scroll to <strong>This device</strong>{" "}
          at the bottom on each phone or laptop you&apos;ve tested from, and register it.
        </div>
      )}

      {/* 1. Accountability loops — the metric that matters */}
      <Section
        title="Accountability loops"
        hint="One complaint taken all the way through: sent → reply (or silence) → outcome documented. A documented non-response still counts as a closed loop. This is the number that's hard to copy."
      >
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat label="Loops opened" value={loops.total} />
          <Stat label="Awaiting outcome" value={loops.open} />
          <Stat
            label="Closed"
            value={loops.completed}
            sub={
              loops.completed > 0
                ? `${loops.resolved} resolved · ${loops.no_response} no reply`
                : undefined
            }
          />
          <Stat
            label="Median reply time"
            value={fmtHours(loops.median_response_hours)}
            sub={
              loops.total > 0
                ? `${loops.responded} of ${loops.total} replied (${pct(loops.responded, loops.total)}%)`
                : undefined
            }
          />
        </div>

        {loops.total === 0 ? (
          <div className="mt-4 border border-dashed border-slate-300 rounded-lg p-4 text-sm text-ink/80 space-y-2">
            <p className="font-medium text-ink">No loops logged yet.</p>
            <p>
              Loop #1 is the single most valuable thing for this project&apos;s story. Next time
              the water goes off: file the complaint through the app, then log it here and keep
              the evidence.
            </p>
            <p className="text-ink/70">
              To log one: Supabase → Table Editor → <code className="font-mono text-xs">accountability_loops</code> →
              Insert row. Only <code className="font-mono text-xs">complaint_sent_at</code> is required. If 14 days
              pass with no reply, set <code className="font-mono text-xs">outcome</code> to{" "}
              <code className="font-mono text-xs">no_response</code>. That still counts.
            </p>
            {tableUrl && (
              <a
                href={tableUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block text-amanzi-700 font-medium underline underline-offset-2"
              >
                Open the Supabase table editor
              </a>
            )}
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-ink/70 text-xs uppercase tracking-wide">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Sent</th>
                  <th className="text-left px-3 py-2 font-medium">Where</th>
                  <th className="text-left px-3 py-2 font-medium hidden md:table-cell">To</th>
                  <th className="text-left px-3 py-2 font-medium">Outcome</th>
                  <th className="text-right px-3 py-2 font-medium">Reply</th>
                </tr>
              </thead>
              <tbody>
                {m.recent_loops.map((l, i) => {
                  const style = OUTCOME_STYLE[l.outcome];
                  const reply = l.response_at
                    ? fmtHours(
                        Math.round(
                          ((new Date(l.response_at).getTime() -
                            new Date(l.complaint_sent_at).getTime()) /
                            3_600_000) *
                            10
                        ) / 10
                      )
                    : `waiting ${daysBetween(l.complaint_sent_at, now)}d`;
                  return (
                    <tr key={i} className="border-t border-slate-200">
                      <td className="px-3 py-2 whitespace-nowrap">{fmtDate(l.complaint_sent_at)}</td>
                      <td className="px-3 py-2">{placeName(l.suburb, l.municipality)}</td>
                      <td className="px-3 py-2 hidden md:table-cell text-ink/70">
                        {l.authority_name ?? "—"}
                        <span className="text-ink/40"> · {l.channel.replace("_", " ")}</span>
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${style.className}`}
                        >
                          {style.label}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums text-ink/70 whitespace-nowrap">
                        {reply}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* 2. Civic-action funnel */}
      <Section
        title="From report to action"
        hint="How far each outage travels: logged, backed up by a neighbour, resolved, and turned into a formal complaint."
      >
        <div className="border border-slate-200 rounded-lg bg-white p-4 space-y-4">
          <FunnelRow label="Outages reported" value={r.total} of={r.total} />
          <FunnelRow label="Corroborated by a neighbour" value={r.corroborated} of={r.total} />
          <FunnelRow label="Marked resolved" value={r.resolved} of={r.total} />
          <FunnelRow
            label="Led to a formal complaint"
            value={m.complaints.reports_with_complaint}
            of={r.total}
          />
        </div>
        <p className="mt-2 text-xs text-ink/60">
          {m.complaints.total} complaint{m.complaints.total === 1 ? "" : "s"} drafted in-app in
          total ({m.complaints.last_30d} in the last 30 days). The app can only see that a draft
          was opened. Whether it was actually sent is what loops record.
        </p>
      </Section>

      {/* 3. Reach */}
      <Section title="Reach">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat
            label="People reporting"
            value={r.reporters}
            sub={`${r.reporters_30d} active in last 30 days`}
          />
          <Stat
            label="Came back"
            value={r.repeat_reporters}
            sub="reported more than once"
          />
          <Stat label="Provinces" value={`${r.provinces} / 9`} sub={`${r.places} distinct places`} />
          <Stat
            label="Last report"
            value={ago(r.last_report_at, now)}
            sub={`${r.last_7d} this week · ${r.last_30d} this month`}
            tone={stale ? "warn" : "default"}
          />
        </div>

        {m.top_places.length > 0 && (
          <div className="mt-4 overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-ink/70 text-xs uppercase tracking-wide">
                <tr>
                  <th className="text-left px-3 py-2 font-medium">Place</th>
                  <th className="text-left px-3 py-2 font-medium hidden md:table-cell">Province</th>
                  <th className="text-right px-3 py-2 font-medium">Reports</th>
                  <th className="text-right px-3 py-2 font-medium">Last</th>
                </tr>
              </thead>
              <tbody>
                {m.top_places.map((p, i) => (
                  <tr key={i} className="border-t border-slate-200">
                    <td className="px-3 py-2">{placeName(p.suburb, p.municipality)}</td>
                    <td className="px-3 py-2 hidden md:table-cell text-ink/70">{p.province ?? "—"}</td>
                    <td className="px-3 py-2 text-right tabular-nums text-ink font-medium">{p.reports}</td>
                    <td className="px-3 py-2 text-right text-ink/70 whitespace-nowrap">
                      {fmtDate(p.last_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Section>

      {/* 4. Infrastructure */}
      <Section title="Infrastructure">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Stat
            label="Authorities routable"
            value={m.authorities.total}
            sub={`${m.authorities.municipalities} municipalities · ${m.authorities.districts} districts`}
          />
          <Stat
            label="Provinces covered"
            value={`${m.authorities.provinces} / 9`}
            sub={`${m.authorities.with_email} with a verified email`}
          />
          <Stat label="Neighbour confirmations" value={m.confirmations} />
          <Stat
            label="Official notices"
            value={m.official_notices.total}
            sub={`last: ${ago(m.official_notices.last_at, now)}`}
          />
        </div>
      </Section>

      {/* 5. Metrics-log row for ADMISSIONS.md */}
      <Section
        title="Metrics log row"
        hint="Paste into the metrics table in ADMISSIONS.md. Columns: date, users, reports, active, coverage, notes."
      >
        <div className="flex items-start gap-2">
          <pre className="flex-1 min-w-0 overflow-x-auto text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3">
            {metricsLogRow}
          </pre>
          <CopyButton text={metricsLogRow} />
        </div>
      </Section>

      {/* 6. This device */}
      <Section title="This device">
        <ThisDevice />
      </Section>
    </div>
  );
}
