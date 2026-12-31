import React from "react";
import type { CheckStats } from "../types";

interface StatsCardProps {
  stats: CheckStats;
  isRunning: boolean;
}

export const StatsCard: React.FC<StatsCardProps> = ({ stats, isRunning }) => {
  const finished = stats.completed + stats.errors + stats.stopped;
  const progress = stats.total > 0 ? (finished / stats.total) * 100 : 0;

  const maliciousPct =
    stats.total > 0 ? (stats.malicious / stats.total) * 100 : 0;
  const warningPct = stats.total > 0 ? (stats.warning / stats.total) * 100 : 0;
  const cleanPct = stats.total > 0 ? (stats.clean / stats.total) * 100 : 0;
  const otherPct =
    stats.total > 0 ? ((stats.errors + stats.stopped) / stats.total) * 100 : 0;

  const kpis = [
    { label: "Checked", value: finished, tone: "text-ink" },
    { label: "Malicious", value: stats.malicious, tone: "text-status-danger" },
    { label: "Warning", value: stats.warning, tone: "text-status-warn" },
    { label: "Clean", value: stats.clean, tone: "text-status-clean" },
  ];

  return (
    <section className="swiss-panel overflow-hidden" aria-label="Scan summary">
      <div className="grid grid-cols-2 divide-x divide-y divide-hairline sm:grid-cols-4 sm:divide-y-0">
        {kpis.map((item) => (
          <div key={item.label} className="px-4 py-3.5">
            <p className="swiss-label">{item.label}</p>
            <p
              className={`mt-1 text-[28px] font-extrabold leading-none tracking-[-0.04em] tabular-nums ${item.tone}`}
            >
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="border-t border-hairline bg-subtle/60 px-4 py-2.5">
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-muted">
          <span>
            {isRunning
              ? `SCANNING ${finished}/${stats.total}`
              : `COMPLETE ${finished}/${stats.total}`}
            {stats.errors > 0 ? ` · ${stats.errors} ERR` : ""}
            {stats.stopped > 0 ? ` · ${stats.stopped} STOPPED` : ""}
            {stats.cached > 0 ? ` · ${stats.cached} CACHED` : ""}
          </span>
          <span className="font-semibold text-ink">{progress.toFixed(0)}%</span>
        </div>

        <div
          className="flex h-1.5 w-full overflow-hidden rounded-sm bg-hairline"
          role="progressbar"
          aria-valuenow={Math.round(progress)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Scan completion"
        >
          {maliciousPct > 0 && (
            <div
              className="h-full bg-status-danger transition-all duration-300"
              style={{ width: `${maliciousPct}%` }}
            />
          )}
          {warningPct > 0 && (
            <div
              className="h-full bg-status-warn transition-all duration-300"
              style={{ width: `${warningPct}%` }}
            />
          )}
          {cleanPct > 0 && (
            <div
              className="h-full bg-status-clean transition-all duration-300"
              style={{ width: `${cleanPct}%` }}
            />
          )}
          {otherPct > 0 && (
            <div
              className="h-full bg-muted/60 transition-all duration-300"
              style={{ width: `${otherPct}%` }}
            />
          )}
        </div>
      </div>
    </section>
  );
};
