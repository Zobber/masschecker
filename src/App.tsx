import { useState } from "react";
import { AlertTriangle, Moon, Sun } from "lucide-react";
import { BrandMark } from "./components/BrandMark";
import { FileUpload } from "./components/FileUpload";
import { IPResultsList } from "./components/IPResultsList";
import { StatsCard } from "./components/StatsCard";
import { ThemeProvider } from "./context/ThemeContext";
import { useTheme } from "./context/theme-context";
import { useIPChecker } from "./hooks/useIPChecker";
import { hasApiKey } from "./services/abuseipdb";
import type { RiskMode } from "./types";

function WorkbenchShell() {
  const { theme, toggleTheme } = useTheme();
  const [riskMode, setRiskMode] = useState<RiskMode>("score");
  const {
    results,
    stats,
    isRunning,
    rateLimit,
    haltReason,
    checkIPs,
    retryUnfinished,
    stopChecking,
    resetResults,
  } = useIPChecker(riskMode);
  const apiKeyReady = hasApiKey();
  const retryableCount = stats.errors + stats.stopped;

  return (
    <div className="flex min-h-screen flex-col bg-paper text-ink">
      <header className="sticky top-0 z-20 border-b border-hairline bg-surface">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <BrandMark size={28} />
            <span className="text-[16px] font-extrabold tracking-[-0.03em] text-ink">
              MassChecker
            </span>
            <span className="hidden items-center gap-2 border-l border-hairline-strong pl-3 font-mono text-[10px] font-medium uppercase tracking-[0.1em] text-muted sm:inline-flex">
              <span
                aria-hidden="true"
                className={`h-2 w-2 rounded-[2px] ${
                  apiKeyReady ? "bg-status-clean" : "bg-status-warn"
                }`}
              />
              {apiKeyReady ? "AbuseIPDB v2 · Ready" : "API Key Missing"}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden font-mono text-[10px] uppercase tracking-[0.08em] tabular-nums text-muted md:inline">
              {rateLimit
                ? `Quota: ${rateLimit.remaining.toLocaleString()} / ${rateLimit.limit.toLocaleString()} left`
                : "Quota safe: 1.5s"}
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light theme"
                  : "Switch to dark theme"
              }
              className="swiss-btn-outline px-2.5 py-1.5 font-mono text-[11px]"
            >
              {theme === "dark" ? (
                <>
                  <Sun aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon aria-hidden="true" className="h-3.5 w-3.5" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-[1440px] flex-1 grid-cols-1 lg:grid-cols-[340px_1fr]">
        <aside className="border-b border-hairline bg-surface p-5 lg:border-b-0 lg:border-r">
          <div className="lg:sticky lg:top-[76px]">
            {!apiKeyReady && (
              <div
                role="status"
                className="mb-4 rounded-md border border-status-warn/40 bg-status-warn/10 px-3 py-2.5 text-xs text-status-warn"
              >
                Set{" "}
                <code className="font-mono font-semibold">
                  VITE_ABUSEIPDB_API_KEY
                </code>{" "}
                in <code className="font-mono">.env</code> and restart dev to
                run live checks.
              </div>
            )}

            <FileUpload
              onStartCheck={checkIPs}
              onStopCheck={stopChecking}
              onRetryUnfinished={() => void retryUnfinished()}
              onResetResults={resetResults}
              riskMode={riskMode}
              onRiskModeChange={setRiskMode}
              isProcessing={isRunning}
              hasResults={results.length > 0}
              retryableCount={retryableCount}
            />
          </div>
        </aside>

        <main className="flex flex-col gap-5 p-5 sm:p-6">
          {haltReason && (
            <div
              role="alert"
              className="flex items-center gap-2.5 rounded-lg border border-status-danger/40 bg-status-danger/10 px-4 py-3 text-xs font-medium text-status-danger"
            >
              <AlertTriangle className="h-4 w-4 shrink-0" />
              <span>{haltReason}</span>
            </div>
          )}

          {results.length === 0 ? (
            <section className="swiss-panel flex flex-1 flex-col justify-between p-6 sm:p-8">
              <div className="max-w-xl">
                <p className="swiss-label">Swiss Signal Lab · Ready</p>
                <h1 className="mt-2 text-2xl font-extrabold tracking-[-0.03em] text-ink sm:text-[28px]">
                  Bulk IP reputation workbench
                </h1>
                <p className="mt-2.5 text-sm leading-relaxed text-muted">
                  Paste IPv4 or IPv6 addresses on the left or drop a .txt, .csv,
                  or .log file. Results stream into a sortable table with
                  country flags, Tor and whitelist badges, live quota tracking,
                  and CSV or JSON export.
                </p>
              </div>

              <div className="mt-8 grid grid-cols-1 gap-3 border-t border-hairline pt-6 sm:grid-cols-3">
                <div className="rounded-md border border-hairline bg-paper p-4">
                  <p className="swiss-label">Classification</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    Default by confidence score:{" "}
                    <span className="font-semibold text-status-clean">
                      Clean
                    </span>{" "}
                    &lt;25%,{" "}
                    <span className="font-semibold text-status-warn">
                      Warning
                    </span>{" "}
                    25-74%,{" "}
                    <span className="font-semibold text-status-danger">
                      Malicious
                    </span>{" "}
                    75%+. Switchable to report count.
                  </p>
                </div>

                <div className="rounded-md border border-hairline bg-paper p-4">
                  <p className="swiss-label">Quota &amp; Safety</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    Skips private RFC 1918 and loopback IPs, caches results for
                    30 minutes, and halts automatically on HTTP 429 or 401.
                  </p>
                </div>

                <div className="rounded-md border border-hairline bg-paper p-4">
                  <p className="swiss-label">Clean Exports</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">
                    Country flags render visually while search and CSV/JSON
                    exports stay plain ISO text with CSV formula-injection
                    protection.
                  </p>
                </div>
              </div>
            </section>
          ) : (
            <>
              <StatsCard stats={stats} isRunning={isRunning} />
              <IPResultsList results={results} riskMode={riskMode} />
            </>
          )}
        </main>
      </div>

      <footer className="border-t border-hairline bg-surface px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-muted">
          <span>
            Powered by{" "}
            <a
              href="https://www.abuseipdb.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink underline-offset-2 hover:underline"
            >
              AbuseIPDB API v2
            </a>
          </span>
          <a
            href="https://github.com/Zobber/masschecker"
            target="_blank"
            rel="noopener noreferrer"
            className="text-ink underline-offset-2 hover:underline"
          >
            Zobber/masschecker
          </a>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <WorkbenchShell />
    </ThemeProvider>
  );
}

export default App;
