import React, { useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileJson,
  Loader2,
  Search,
} from "lucide-react";
import type { IPCheckResult, RiskMode } from "../types";
import { exportResultsToCsv, exportResultsToJson } from "../hooks/useIPChecker";
import { classifyRisk } from "../utils/ip";
import { CountryFlag } from "./CountryFlag";

interface IPResultsListProps {
  results: IPCheckResult[];
  riskMode: RiskMode;
}

type StatusFilter =
  "all" | "malicious" | "warning" | "clean" | "pending" | "stopped" | "error";

type SortKey = "ip" | "score" | "reports" | "country" | "isp" | "lastReported";
type SortDirection = "asc" | "desc";

const textCollator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

function getStateDisplay(
  result: IPCheckResult,
  riskMode: RiskMode,
): {
  label: string;
  toneClass: string;
  dotClass: string;
} {
  if (result.status === "pending") {
    return {
      label: "PENDING",
      toneClass: "text-muted",
      dotClass: "bg-muted",
    };
  }
  if (result.status === "error") {
    return {
      label: "ERROR",
      toneClass: "text-status-danger",
      dotClass: "bg-status-danger",
    };
  }
  if (result.status === "stopped") {
    return {
      label: "STOPPED",
      toneClass: "text-status-warn",
      dotClass: "bg-status-warn",
    };
  }
  const level = classifyRisk(result, riskMode);
  if (level === "malicious") {
    return {
      label: "MALICIOUS",
      toneClass: "text-status-danger",
      dotClass: "bg-status-danger",
    };
  }
  if (level === "warning") {
    return {
      label: "WARNING",
      toneClass: "text-status-warn",
      dotClass: "bg-status-warn",
    };
  }
  return {
    label: "CLEAN",
    toneClass: "text-status-clean",
    dotClass: "bg-status-clean",
  };
}

export const IPResultsList: React.FC<IPResultsListProps> = ({
  results,
  riskMode,
}) => {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [sortKey, setSortKey] = useState<SortKey>("score");
  const [sortDir, setSortDir] = useState<SortDirection>("desc");
  const [sortAnnouncement, setSortAnnouncement] = useState("");
  const [copiedIp, setCopiedIp] = useState<string | null>(null);
  const [copiedMalicious, setCopiedMalicious] = useState(false);

  const maliciousCount = useMemo(
    () =>
      results.filter(
        (r) =>
          r.status === "completed" && classifyRisk(r, riskMode) === "malicious",
      ).length,
    [results, riskMode],
  );

  const filteredAndSorted = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();

    const filtered = results.filter((result) => {
      const matchesSearch =
        !query ||
        result.ip.toLowerCase().includes(query) ||
        (result.isp?.toLowerCase().includes(query) ?? false) ||
        (result.countryCode?.toLowerCase().includes(query) ?? false) ||
        (result.countryName?.toLowerCase().includes(query) ?? false) ||
        (result.domain?.toLowerCase().includes(query) ?? false);

      if (!matchesSearch) return false;

      switch (statusFilter) {
        case "malicious":
          return (
            result.status === "completed" &&
            classifyRisk(result, riskMode) === "malicious"
          );
        case "warning":
          return (
            result.status === "completed" &&
            classifyRisk(result, riskMode) === "warning"
          );
        case "clean":
          return (
            result.status === "completed" &&
            classifyRisk(result, riskMode) === "clean"
          );
        case "pending":
          return result.status === "pending";
        case "stopped":
          return result.status === "stopped";
        case "error":
          return result.status === "error";
        default:
          return true;
      }
    });

    const factor = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "ip":
          return textCollator.compare(a.ip, b.ip) * factor;
        case "score":
          return (a.abuseConfidenceScore - b.abuseConfidenceScore) * factor;
        case "reports":
          return (a.totalReports - b.totalReports) * factor;
        case "country":
          return (
            textCollator.compare(a.countryCode ?? "", b.countryCode ?? "") *
            factor
          );
        case "isp":
          return textCollator.compare(a.isp ?? "", b.isp ?? "") * factor;
        case "lastReported": {
          const timeA = a.lastReportedAt ? Date.parse(a.lastReportedAt) : 0;
          const timeB = b.lastReportedAt ? Date.parse(b.lastReportedAt) : 0;
          return (timeA - timeB) * factor;
        }
        default:
          return 0;
      }
    });
  }, [results, riskMode, searchTerm, statusFilter, sortKey, sortDir]);

  const handleSort = (key: SortKey, label: string) => {
    const nextDir: SortDirection =
      sortKey === key
        ? sortDir === "asc"
          ? "desc"
          : "asc"
        : key === "ip" || key === "country" || key === "isp"
          ? "asc"
          : "desc";
    setSortKey(key);
    setSortDir(nextDir);
    setSortAnnouncement(
      `Sorted by ${label}, ${nextDir === "asc" ? "ascending" : "descending"}, ${filteredAndSorted.length} rows`,
    );
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown aria-hidden="true" className="h-3 w-3 opacity-35" />;
    }
    return sortDir === "asc" ? (
      <ArrowUp aria-hidden="true" className="h-3 w-3 text-ink" />
    ) : (
      <ArrowDown aria-hidden="true" className="h-3 w-3 text-ink" />
    );
  };

  const getAriaSort = (
    key: SortKey,
  ): "ascending" | "descending" | undefined => {
    if (sortKey !== key) return undefined;
    return sortDir === "asc" ? "ascending" : "descending";
  };

  const copySingleIp = async (ip: string) => {
    try {
      await navigator.clipboard.writeText(ip);
      setCopiedIp(ip);
      window.setTimeout(() => setCopiedIp(null), 1500);
    } catch {
      // Ignore clipboard errors
    }
  };

  const copyMaliciousIps = async () => {
    const list = results
      .filter(
        (r) =>
          r.status === "completed" && classifyRisk(r, riskMode) === "malicious",
      )
      .map((r) => r.ip)
      .join("\n");
    if (!list) return;
    try {
      await navigator.clipboard.writeText(list);
      setCopiedMalicious(true);
      window.setTimeout(() => setCopiedMalicious(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <section className="swiss-panel overflow-hidden" aria-label="Results">
      <div role="status" className="sr-only">
        {sortAnnouncement}
      </div>

      <div className="flex flex-col gap-3 border-b border-hairline px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter IP, ISP, country code or name..."
              className="swiss-input py-1.5 pl-8"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            aria-label="Filter by status"
            className="swiss-input w-full py-1.5 sm:w-40"
          >
            <option value="all">All ({results.length})</option>
            <option value="malicious">Malicious</option>
            <option value="warning">Warning</option>
            <option value="clean">Clean</option>
            <option value="pending">Pending</option>
            <option value="stopped">Stopped</option>
            <option value="error">Errors</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {maliciousCount > 0 && (
            <>
              <button
                type="button"
                onClick={() => void copyMaliciousIps()}
                className="swiss-btn-outline py-1.5"
              >
                {copiedMalicious ? (
                  <Check className="h-3.5 w-3.5 text-status-clean" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copiedMalicious
                  ? "Copied"
                  : `Copy Malicious (${maliciousCount})`}
              </button>
              <button
                type="button"
                onClick={() => exportResultsToCsv(results, riskMode, true)}
                className="swiss-btn-danger py-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Malicious CSV
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => exportResultsToJson(results, riskMode)}
            className="swiss-btn-outline py-1.5"
          >
            <FileJson className="h-3.5 w-3.5" />
            JSON
          </button>
          <button
            type="button"
            onClick={() => exportResultsToCsv(results, riskMode, false)}
            className="swiss-btn-ink py-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
        </div>
      </div>

      <div
        className="overflow-x-auto focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
        role="region"
        aria-labelledby="results-table-caption"
        tabIndex={0}
      >
        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
          <caption id="results-table-caption" className="sr-only">
            IP reputation scan results
          </caption>
          <thead className="border-b border-hairline bg-subtle font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-muted">
            <tr>
              <th scope="col" aria-sort={getAriaSort("ip")} className="p-0">
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("ip", "IP")}
                  className="flex w-full items-center gap-1 px-4 py-2.5 text-left hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>IP</span>
                  {renderSortIcon("ip")}
                </button>
              </th>
              <th scope="col" className="px-4 py-2.5">
                State
              </th>
              <th scope="col" aria-sort={getAriaSort("score")} className="p-0">
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("score", "Score")}
                  className="flex w-full items-center justify-end gap-1 px-4 py-2.5 text-right hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>Score</span>
                  {renderSortIcon("score")}
                </button>
              </th>
              <th
                scope="col"
                aria-sort={getAriaSort("reports")}
                className="p-0"
              >
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("reports", "Reports")}
                  className="flex w-full items-center justify-end gap-1 px-4 py-2.5 text-right hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>Reports</span>
                  {renderSortIcon("reports")}
                </button>
              </th>
              <th
                scope="col"
                aria-sort={getAriaSort("country")}
                className="p-0"
              >
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("country", "Country")}
                  className="flex w-full items-center gap-1 px-4 py-2.5 text-left hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>Country</span>
                  {renderSortIcon("country")}
                </button>
              </th>
              <th scope="col" aria-sort={getAriaSort("isp")} className="p-0">
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("isp", "ISP")}
                  className="flex w-full items-center gap-1 px-4 py-2.5 text-left hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>ISP / Detail</span>
                  {renderSortIcon("isp")}
                </button>
              </th>
              <th
                scope="col"
                aria-sort={getAriaSort("lastReported")}
                className="p-0"
              >
                <button
                  type="button"
                  aria-description="Sortable"
                  onClick={() => handleSort("lastReported", "Last seen")}
                  className="flex w-full items-center gap-1 px-4 py-2.5 text-left hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-signal"
                >
                  <span>Last seen</span>
                  {renderSortIcon("lastReported")}
                </button>
              </th>
              <th scope="col" className="px-3 py-2.5 text-right">
                <span className="sr-only">Copy</span>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-hairline">
            {filteredAndSorted.map((result) => {
              const state = getStateDisplay(result, riskMode);
              return (
                <tr
                  key={result.ip}
                  className="group transition-colors hover:bg-subtle/60"
                >
                  <td className="whitespace-nowrap px-4 py-2.5 font-mono font-semibold text-ink">
                    <div className="flex items-center gap-1.5">
                      <a
                        href={`https://www.abuseipdb.com/check/${encodeURIComponent(result.ip)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 underline-offset-2 hover:text-signal hover:underline"
                      >
                        <span>{result.ip}</span>
                        <ExternalLink
                          aria-hidden="true"
                          className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-60"
                        />
                      </a>
                      {result.isTor && (
                        <span className="rounded border border-status-danger/35 bg-status-danger/10 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-status-danger">
                          TOR
                        </span>
                      )}
                      {result.isWhitelisted && (
                        <span className="rounded border border-status-clean/35 bg-status-clean/10 px-1 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-status-clean">
                          ALLOW
                        </span>
                      )}
                      {result.cached && (
                        <span className="rounded border border-hairline bg-subtle px-1 py-0.5 text-[9px] font-medium uppercase tracking-wider text-muted">
                          cache
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-2.5">
                    <span
                      className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] font-semibold tracking-wider ${state.toneClass}`}
                    >
                      {result.status === "pending" ? (
                        <Loader2
                          aria-hidden="true"
                          className="h-3 w-3 animate-spin"
                        />
                      ) : (
                        <span
                          aria-hidden="true"
                          className={`h-[7px] w-[7px] rounded-[1.5px] ${state.dotClass}`}
                        />
                      )}
                      {state.label}
                    </span>
                  </td>

                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-ink">
                    {result.status === "completed"
                      ? `${result.abuseConfidenceScore}%`
                      : "-"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-2.5 text-right font-mono tabular-nums text-ink">
                    {result.status === "completed"
                      ? result.totalReports.toLocaleString()
                      : "-"}
                  </td>

                  <td className="whitespace-nowrap px-4 py-2.5">
                    {result.status === "completed" ? (
                      <CountryFlag
                        countryCode={result.countryCode}
                        countryName={result.countryName}
                      />
                    ) : (
                      <span className="font-mono text-muted">-</span>
                    )}
                  </td>

                  <td
                    className="max-w-[230px] truncate px-4 py-2.5 text-muted"
                    title={
                      result.status === "error"
                        ? result.error
                        : (result.isp ?? result.domain ?? undefined)
                    }
                  >
                    {result.status === "error" ? (
                      <span className="text-status-danger">
                        {result.error ?? "Request failed"}
                      </span>
                    ) : result.status === "stopped" ? (
                      <span className="text-status-warn">Stopped by user</span>
                    ) : result.status === "pending" ? (
                      "Checking..."
                    ) : (
                      (result.isp ?? result.domain ?? "Unknown")
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] tabular-nums text-muted">
                    {result.status === "completed"
                      ? result.lastReportedAt
                        ? new Date(result.lastReportedAt)
                            .toISOString()
                            .split("T")[0]
                        : "Never"
                      : "-"}
                  </td>

                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => void copySingleIp(result.ip)}
                      aria-label={`Copy ${result.ip}`}
                      className="rounded p-1 text-muted transition-colors hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-signal"
                    >
                      {copiedIp === result.ip ? (
                        <Check className="h-3.5 w-3.5 text-status-clean" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filteredAndSorted.length === 0 && (
        <div className="px-4 py-10 text-center font-mono text-xs text-muted">
          No addresses match the current search and status filter.
        </div>
      )}
    </section>
  );
};
