"use client";

import { useEffect, useState } from "react";

export function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        } catch {
          // Clipboard blocked (e.g. insecure context) — the text is still selectable.
        }
      }}
      className="shrink-0 border border-slate-200 rounded px-2.5 py-1 text-xs font-medium bg-white hover:bg-slate-50 text-ink"
    >
      {copied ? "Copied" : label}
    </button>
  );
}

/**
 * Shows this browser's anonymous reporter fingerprint (the `amanzi_fp` value
 * the app stores on first report) and the SQL to exclude it from the headline
 * metrics. Read-only: it never creates a fingerprint.
 */
export function ThisDevice() {
  const [fp, setFp] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    try {
      setFp(window.localStorage.getItem("amanzi_fp"));
    } catch {
      setFp(null);
    }
  }, []);

  if (fp === undefined) return null;

  if (!fp) {
    return (
      <p className="text-sm text-ink/60">
        This browser hasn&apos;t filed a report, so it has no fingerprint and isn&apos;t
        affecting the numbers.
      </p>
    );
  }

  const sql = `insert into internal_fingerprints (fingerprint, label) values ('${fp}', 'My device') on conflict do nothing;`;

  return (
    <div className="space-y-2">
      <p className="text-sm text-ink/70">
        This browser&apos;s fingerprint:{" "}
        <code className="font-mono text-xs bg-slate-50 border border-slate-200 rounded px-1.5 py-0.5 break-all">
          {fp}
        </code>
      </p>
      <p className="text-sm text-ink/70">
        If this is your own phone or laptop, run this once in the Supabase SQL editor so your
        test reports stop counting as users:
      </p>
      <div className="flex items-start gap-2">
        <pre className="flex-1 min-w-0 overflow-x-auto text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap break-all">
          {sql}
        </pre>
        <CopyButton text={sql} />
      </div>
    </div>
  );
}
