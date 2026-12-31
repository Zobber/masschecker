export type IPStatus = "pending" | "completed" | "error" | "stopped";

export type RiskLevel = "malicious" | "warning" | "clean";

export type RiskMode = "score" | "reports";

export type MaxAgeOption = 30 | 90 | 365;

export interface RateLimitInfo {
  limit: number;
  remaining: number;
}

export interface IPCheckResult {
  ip: string;
  status: IPStatus;
  totalReports: number;
  lastReportedAt?: string;
  countryName?: string;
  countryCode?: string;
  domain?: string;
  isp?: string;
  usageType?: string;
  isWhitelisted: boolean;
  isTor: boolean;
  abuseConfidenceScore: number;
  cached?: boolean;
  error?: string;
  errorCode?: number;
}

export interface CheckStats {
  total: number;
  completed: number;
  inProgress: number;
  errors: number;
  stopped: number;
  malicious: number;
  warning: number;
  clean: number;
  cached: number;
}

export interface ParsedIPInput {
  ips: string[];
  duplicates: number;
  privateSkipped: number;
  invalid: number;
}
