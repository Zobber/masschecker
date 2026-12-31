import { useCallback, useMemo, useRef, useState } from "react";
import type {
  CheckStats,
  IPCheckResult,
  MaxAgeOption,
  RateLimitInfo,
  RiskMode,
} from "../types";
import { AbuseIPDBService } from "../services/abuseipdb";
import { classifyRisk, escapeCsvCell } from "../utils/ip";

const REQUEST_DELAY_MS = 1500;

function sleepWithAbort(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = window.setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      window.clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportResultsToCsv(
  results: IPCheckResult[],
  riskMode: RiskMode,
  onlyMalicious = false,
): boolean {
  const rows = onlyMalicious
    ? results.filter(
        (r) =>
          r.status === "completed" && classifyRisk(r, riskMode) === "malicious",
      )
    : results;

  if (rows.length === 0) return false;

  const headers = [
    "IP",
    "Status",
    "Verdict",
    "Abuse Score",
    "Total Reports",
    "Country Code",
    "Country Name",
    "ISP",
    "Domain",
    "Usage Type",
    "Tor",
    "Whitelisted",
    "Last Reported",
    "Cached",
    "Error",
  ];

  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.ip,
        r.status,
        r.status === "completed" ? classifyRisk(r, riskMode) : r.status,
        r.abuseConfidenceScore,
        r.totalReports,
        r.countryCode ?? "",
        r.countryName ?? "",
        r.isp ?? "",
        r.domain ?? "",
        r.usageType ?? "",
        r.isTor ? "yes" : "no",
        r.isWhitelisted ? "yes" : "no",
        r.lastReportedAt ?? "",
        r.cached ? "yes" : "no",
        r.error ?? "",
      ]
        .map(escapeCsvCell)
        .join(","),
    ),
  ];

  const date = new Date().toISOString().split("T")[0];
  triggerDownload(
    new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" }),
    onlyMalicious
      ? `masschecker-malicious-${date}.csv`
      : `masschecker-results-${date}.csv`,
  );
  return true;
}

export function exportResultsToJson(
  results: IPCheckResult[],
  riskMode: RiskMode,
): boolean {
  if (results.length === 0) return false;
  const payload = {
    exportedAt: new Date().toISOString(),
    riskMode,
    count: results.length,
    results: results.map((r) => ({
      ...r,
      verdict: r.status === "completed" ? classifyRisk(r, riskMode) : r.status,
    })),
  };
  const date = new Date().toISOString().split("T")[0];
  triggerDownload(
    new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json;charset=utf-8;",
    }),
    `masschecker-results-${date}.json`,
  );
  return true;
}

export interface CheckOptions {
  maxAgeInDays: MaxAgeOption;
  useCache: boolean;
}

export const useIPChecker = (riskMode: RiskMode) => {
  const [results, setResults] = useState<IPCheckResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [rateLimit, setRateLimit] = useState<RateLimitInfo | null>(null);
  const [haltReason, setHaltReason] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const lastOptionsRef = useRef<CheckOptions>({
    maxAgeInDays: 90,
    useCache: true,
  });

  const stats = useMemo<CheckStats>(() => {
    let completed = 0;
    let inProgress = 0;
    let errors = 0;
    let stopped = 0;
    let malicious = 0;
    let warning = 0;
    let clean = 0;
    let cached = 0;

    for (const r of results) {
      if (r.cached) cached += 1;
      if (r.status === "completed") {
        completed += 1;
        const level = classifyRisk(r, riskMode);
        if (level === "malicious") malicious += 1;
        else if (level === "warning") warning += 1;
        else clean += 1;
      } else if (r.status === "pending") {
        inProgress += 1;
      } else if (r.status === "error") {
        errors += 1;
      } else if (r.status === "stopped") {
        stopped += 1;
      }
    }

    return {
      total: results.length,
      completed,
      inProgress,
      errors,
      stopped,
      malicious,
      warning,
      clean,
      cached,
    };
  }, [results, riskMode]);

  const stopChecking = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsRunning(false);
    setResults((prev) =>
      prev.map((result) =>
        result.status === "pending" ? { ...result, status: "stopped" } : result,
      ),
    );
  }, []);

  const runQueue = useCallback(
    async (
      targets: Array<{ index: number; ip: string }>,
      options: CheckOptions,
    ) => {
      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      lastOptionsRef.current = options;
      setHaltReason(null);
      setIsRunning(true);

      try {
        for (let step = 0; step < targets.length; step++) {
          if (controller.signal.aborted) break;

          const { index, ip } = targets[step];
          const { result, rateLimit: nextRateLimit } =
            await AbuseIPDBService.checkIP(ip, {
              maxAgeInDays: options.maxAgeInDays,
              useCache: options.useCache,
              signal: controller.signal,
            });

          if (nextRateLimit) {
            setRateLimit(nextRateLimit);
          }

          if (controller.signal.aborted) break;

          const isFatalApiError =
            result.status === "error" &&
            (result.errorCode === 429 || result.errorCode === 401);

          setResults((prev) => {
            const updated = [...prev];
            updated[index] = result;
            if (isFatalApiError) {
              for (let j = step + 1; j < targets.length; j++) {
                const pendingIndex = targets[j].index;
                if (updated[pendingIndex]?.status === "pending") {
                  updated[pendingIndex] = {
                    ...updated[pendingIndex],
                    status: "stopped",
                  };
                }
              }
            }
            return updated;
          });

          if (isFatalApiError) {
            setHaltReason(
              result.errorCode === 429
                ? "Scan halted automatically: AbuseIPDB daily rate limit (429) reached."
                : "Scan halted automatically: API key rejected (401 Unauthorized).",
            );
            break;
          }

          if (step < targets.length - 1 && !result.cached) {
            await sleepWithAbort(REQUEST_DELAY_MS, controller.signal);
          }
        }
      } catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          throw error;
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
          setIsRunning(false);
        }
      }
    },
    [],
  );

  const checkIPs = useCallback(
    async (ips: string[], options: CheckOptions) => {
      const initialResults: IPCheckResult[] = ips.map((ip) => ({
        ip,
        status: "pending",
        totalReports: 0,
        isWhitelisted: false,
        isTor: false,
        abuseConfidenceScore: 0,
      }));
      setResults(initialResults);
      await runQueue(
        ips.map((ip, index) => ({ index, ip })),
        options,
      );
    },
    [runQueue],
  );

  const retryUnfinished = useCallback(async () => {
    const targets: Array<{ index: number; ip: string }> = [];
    results.forEach((item, index) => {
      if (item.status === "error" || item.status === "stopped") {
        targets.push({ index, ip: item.ip });
      }
    });
    if (targets.length === 0) return;

    setResults((prev) =>
      prev.map((item) =>
        item.status === "error" || item.status === "stopped"
          ? {
              ...item,
              status: "pending",
              error: undefined,
              errorCode: undefined,
            }
          : item,
      ),
    );

    await runQueue(targets, lastOptionsRef.current);
  }, [results, runQueue]);

  const resetResults = useCallback(() => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setIsRunning(false);
    setHaltReason(null);
    setResults([]);
  }, []);

  return {
    results,
    stats,
    isRunning,
    rateLimit,
    haltReason,
    checkIPs,
    retryUnfinished,
    stopChecking,
    resetResults,
  };
};
