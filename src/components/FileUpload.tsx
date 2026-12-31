import React, { useCallback, useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  RefreshCw,
  RotateCcw,
  Square,
  Trash2,
  Upload,
} from "lucide-react";
import { AbuseIPDBService, clearCheckCache } from "../services/abuseipdb";
import type { MaxAgeOption, RiskMode } from "../types";

interface FileUploadProps {
  onStartCheck: (
    ips: string[],
    options: { maxAgeInDays: MaxAgeOption; useCache: boolean },
  ) => void;
  onStopCheck: () => void;
  onRetryUnfinished: () => void;
  onResetResults: () => void;
  riskMode: RiskMode;
  onRiskModeChange: (mode: RiskMode) => void;
  isProcessing: boolean;
  hasResults: boolean;
  retryableCount: number;
}

const ALLOWED_EXTENSIONS = [".txt", ".csv", ".log"];
const MAX_FILE_BYTES = 2 * 1024 * 1024;

export const FileUpload: React.FC<FileUploadProps> = ({
  onStartCheck,
  onStopCheck,
  onRetryUnfinished,
  onResetResults,
  riskMode,
  onRiskModeChange,
  isProcessing,
  hasResults,
  retryableCount,
}) => {
  const [rawText, setRawText] = useState("");
  const [fileName, setFileName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [maxAgeInDays, setMaxAgeInDays] = useState<MaxAgeOption>(90);
  const [useCache, setUseCache] = useState(true);
  const [skipPrivate, setSkipPrivate] = useState(true);
  const [cacheNotice, setCacheNotice] = useState<string | null>(null);

  const parsed = useMemo(
    () => AbuseIPDBService.parseIPInput(rawText, { skipPrivate }),
    [rawText, skipPrivate],
  );

  const processFile = useCallback(
    async (file: File) => {
      const lowerName = file.name.toLowerCase();
      if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
        setError("Allowed formats: .txt, .csv, or .log.");
        return;
      }
      if (file.size > MAX_FILE_BYTES) {
        setError("File size must be under 2 MB.");
        return;
      }

      try {
        const text = await file.text();
        const result = AbuseIPDBService.parseIPInput(text, { skipPrivate });
        if (result.ips.length === 0) {
          setError(
            result.privateSkipped > 0
              ? "Only private or reserved IPs were found. Uncheck 'Skip private IPs' to include them."
              : "No valid IPv4 or IPv6 addresses found in the file.",
          );
          return;
        }
        setRawText(text);
        setFileName(file.name);
        setError(null);
      } catch {
        setError("Unable to read file. Please try again.");
      }
    },
    [skipPrivate],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      if (isProcessing) return;
      const file = e.dataTransfer.files[0];
      if (file) void processFile(file);
    },
    [isProcessing, processFile],
  );

  const handleFileInput = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) void processFile(file);
      e.target.value = "";
    },
    [processFile],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (parsed.ips.length === 0) {
      setError("Enter at least one valid public IPv4 or IPv6 address.");
      return;
    }
    setError(null);
    onStartCheck(parsed.ips, { maxAgeInDays, useCache });
  };

  const handleClearCache = () => {
    clearCheckCache();
    setCacheNotice("Cleared");
    window.setTimeout(() => setCacheNotice(null), 1800);
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col gap-5"
      aria-label="Scan configuration"
    >
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <label htmlFor="ip-intake" className="swiss-label">
            01 / Target Addresses
          </label>
          {rawText.length > 0 && !isProcessing && (
            <button
              type="button"
              onClick={() => {
                setRawText("");
                setFileName(null);
                setError(null);
              }}
              className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted underline-offset-2 hover:text-ink hover:underline"
            >
              Clear
            </button>
          )}
        </div>

        <textarea
          id="ip-intake"
          value={rawText}
          onChange={(e) => {
            setRawText(e.target.value);
            setError(null);
          }}
          placeholder={
            "185.220.101.1\n45.155.205.233:443\n2001:4860:4860::8888\n8.8.8.8, 1.1.1.1"
          }
          rows={7}
          disabled={isProcessing}
          spellCheck={false}
          className="swiss-input resize-y font-mono text-[12px] leading-relaxed"
        />

        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums text-muted">
          <div className="flex flex-wrap items-center gap-2.5">
            <span>
              <strong className="font-semibold text-ink">
                {parsed.ips.length}
              </strong>{" "}
              valid
            </span>
            {parsed.duplicates > 0 && (
              <span className="text-status-warn">
                {parsed.duplicates} dupes
              </span>
            )}
            {parsed.privateSkipped > 0 && (
              <span className="text-muted">
                {parsed.privateSkipped} private
              </span>
            )}
            {parsed.invalid > 0 && (
              <span className="text-status-danger">
                {parsed.invalid} ignored
              </span>
            )}
          </div>
          {fileName && (
            <span
              className="max-w-[130px] truncate text-[10px]"
              title={fileName}
            >
              {fileName}
            </span>
          )}
        </div>
      </div>

      <div
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isProcessing) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        className={`rounded-md border border-dashed px-3.5 py-3 transition-colors ${
          isDragging
            ? "border-signal bg-signal/5"
            : "border-hairline-strong bg-subtle/70"
        }`}
      >
        <input
          type="file"
          id="file-upload"
          className="hidden"
          accept=".txt,.csv,.log"
          onChange={handleFileInput}
          disabled={isProcessing}
        />
        <label
          htmlFor="file-upload"
          className={`flex items-center justify-between gap-3 text-xs ${
            isProcessing ? "cursor-not-allowed opacity-60" : "cursor-pointer"
          }`}
        >
          <span className="inline-flex items-center gap-2 text-muted">
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span>Drop .txt, .csv, or .log</span>
          </span>
          <span className="font-mono text-[11px] font-semibold text-ink underline-offset-2 hover:underline">
            Browse
          </span>
        </label>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <span className="swiss-label">02 / Scan Parameters</span>
          <button
            type="button"
            onClick={handleClearCache}
            className="inline-flex items-center gap-1 font-mono text-[10px] font-medium uppercase tracking-wider text-muted transition-colors hover:text-ink"
          >
            <Trash2 className="h-3 w-3" />
            {cacheNotice ?? "Clear cache"}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block rounded-md border border-hairline bg-paper px-3 py-2">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Lookback
            </span>
            <select
              value={maxAgeInDays}
              disabled={isProcessing}
              onChange={(e) =>
                setMaxAgeInDays(Number(e.target.value) as MaxAgeOption)
              }
              className="mt-1 w-full bg-transparent font-mono text-xs font-semibold text-ink focus:outline-none"
            >
              <option value={30}>30 days</option>
              <option value={90}>90 days</option>
              <option value={365}>365 days</option>
            </select>
          </label>

          <label className="block rounded-md border border-hairline bg-paper px-3 py-2">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Risk rule
            </span>
            <select
              value={riskMode}
              onChange={(e) => onRiskModeChange(e.target.value as RiskMode)}
              className="mt-1 w-full bg-transparent font-mono text-xs font-semibold text-ink focus:outline-none"
            >
              <option value="score">Score &gt;= 75%</option>
              <option value="reports">Reports &gt; 100</option>
            </select>
          </label>

          <label className="flex cursor-pointer flex-col justify-between rounded-md border border-hairline bg-paper px-3 py-2 select-none">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Session cache
            </span>
            <span className="mt-1 flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-ink">
                {useCache ? "Enabled" : "Bypass"}
              </span>
              <input
                type="checkbox"
                checked={useCache}
                disabled={isProcessing}
                onChange={(e) => setUseCache(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-hairline-strong"
              />
            </span>
          </label>

          <label className="flex cursor-pointer flex-col justify-between rounded-md border border-hairline bg-paper px-3 py-2 select-none">
            <span className="block font-mono text-[10px] uppercase tracking-wider text-muted">
              Private IPs
            </span>
            <span className="mt-1 flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-ink">
                {skipPrivate ? "Skip" : "Include"}
              </span>
              <input
                type="checkbox"
                checked={skipPrivate}
                disabled={isProcessing}
                onChange={(e) => setSkipPrivate(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-hairline-strong"
              />
            </span>
          </label>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-status-danger/35 bg-status-danger/10 px-3 py-2 text-xs text-status-danger"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex flex-col gap-2">
        {isProcessing ? (
          <button
            type="button"
            onClick={onStopCheck}
            className="swiss-btn-danger w-full py-2.5 text-xs"
          >
            <Square className="h-3.5 w-3.5 fill-current" />
            Stop scan
          </button>
        ) : (
          <button
            type="submit"
            disabled={parsed.ips.length === 0}
            className="swiss-btn-signal w-full py-2.5 text-[13px]"
          >
            <span>
              {parsed.ips.length > 0
                ? `Inspect ${parsed.ips.length} ${parsed.ips.length === 1 ? "Address" : "Addresses"}`
                : "Inspect Addresses"}
            </span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}

        {!isProcessing && retryableCount > 0 && (
          <button
            type="button"
            onClick={onRetryUnfinished}
            className="swiss-btn-outline w-full py-2 text-xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Retry failed / stopped ({retryableCount})
          </button>
        )}

        {hasResults && !isProcessing && (
          <button
            type="button"
            onClick={onResetResults}
            className="swiss-btn-outline w-full py-2 text-xs"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear results
          </button>
        )}
      </div>
    </form>
  );
};
