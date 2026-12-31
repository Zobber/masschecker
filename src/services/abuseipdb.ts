import type {
  IPCheckResult,
  MaxAgeOption,
  ParsedIPInput,
  RateLimitInfo,
} from "../types";
import { isValidIP, parseIPInput } from "../utils/ip";

const API_KEY = import.meta.env.VITE_ABUSEIPDB_API_KEY?.trim() ?? "";
const CACHE_PREFIX = "masschecker:v2:";
const CACHE_TTL_MS = 30 * 60 * 1000;

interface AbuseIPDBResponse {
  data: {
    ipAddress: string;
    isPublic: boolean;
    ipVersion: number;
    isWhitelisted: boolean;
    abuseConfidenceScore: number;
    countryCode: string | null;
    countryName: string | null;
    usageType: string;
    isp: string | null;
    domain: string | null;
    totalReports: number;
    numDistinctUsers: number;
    lastReportedAt: string | null;
    hostnames: string[];
    isTor: boolean;
  };
}

interface CacheEntry {
  storedAt: number;
  result: IPCheckResult;
}

export interface CheckIPResponse {
  result: IPCheckResult;
  rateLimit?: RateLimitInfo;
}

function readCache(
  ip: string,
  maxAgeInDays: MaxAgeOption,
): IPCheckResult | null {
  try {
    const raw = sessionStorage.getItem(
      `${CACHE_PREFIX}${maxAgeInDays}:${ip.toLowerCase()}`,
    );
    if (!raw) return null;
    const entry = JSON.parse(raw) as CacheEntry;
    if (Date.now() - entry.storedAt > CACHE_TTL_MS) {
      sessionStorage.removeItem(
        `${CACHE_PREFIX}${maxAgeInDays}:${ip.toLowerCase()}`,
      );
      return null;
    }
    return { ...entry.result, cached: true };
  } catch {
    return null;
  }
}

function writeCache(
  ip: string,
  maxAgeInDays: MaxAgeOption,
  result: IPCheckResult,
): void {
  try {
    const entry: CacheEntry = {
      storedAt: Date.now(),
      result: { ...result, cached: false },
    };
    sessionStorage.setItem(
      `${CACHE_PREFIX}${maxAgeInDays}:${ip.toLowerCase()}`,
      JSON.stringify(entry),
    );
  } catch {
    // Ignore storage quota errors
  }
}

function extractRateLimit(headers: Headers): RateLimitInfo | undefined {
  const limitRaw = headers.get("x-ratelimit-limit");
  const remainingRaw = headers.get("x-ratelimit-remaining");
  if (!limitRaw || !remainingRaw) return undefined;
  const limit = Number.parseInt(limitRaw, 10);
  const remaining = Number.parseInt(remainingRaw, 10);
  if (Number.isNaN(limit) || Number.isNaN(remaining)) return undefined;
  return { limit, remaining };
}

export function clearCheckCache(): void {
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key?.startsWith("masschecker:")) keysToRemove.push(key);
    }
    for (const key of keysToRemove) {
      sessionStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function hasApiKey(): boolean {
  return API_KEY.length > 0;
}

export class AbuseIPDBService {
  static isValidIP(ip: string): boolean {
    return isValidIP(ip);
  }

  static parseIPInput(
    content: string,
    options?: { skipPrivate?: boolean },
  ): ParsedIPInput {
    return parseIPInput(content, options);
  }

  static async checkIP(
    ip: string,
    options: {
      maxAgeInDays?: MaxAgeOption;
      useCache?: boolean;
      signal?: AbortSignal;
    } = {},
  ): Promise<CheckIPResponse> {
    const maxAgeInDays = options.maxAgeInDays ?? 90;
    const useCache = options.useCache ?? true;

    if (!isValidIP(ip)) {
      return {
        result: {
          ip,
          status: "error",
          totalReports: 0,
          isWhitelisted: false,
          isTor: false,
          abuseConfidenceScore: 0,
          error: `Invalid IP address format: ${ip}`,
        },
      };
    }

    if (!API_KEY) {
      return {
        result: {
          ip,
          status: "error",
          totalReports: 0,
          isWhitelisted: false,
          isTor: false,
          abuseConfidenceScore: 0,
          error: "VITE_ABUSEIPDB_API_KEY is not configured",
          errorCode: 401,
        },
      };
    }

    if (useCache) {
      const cached = readCache(ip, maxAgeInDays);
      if (cached) return { result: cached };
    }

    const params = new URLSearchParams({
      ipAddress: ip,
      maxAgeInDays: String(maxAgeInDays),
    });

    try {
      const response = await fetch(`/api/v2/check?${params.toString()}`, {
        method: "GET",
        headers: {
          Key: API_KEY,
          Accept: "application/json",
        },
        signal: options.signal,
      });

      const rateLimit = extractRateLimit(response.headers);

      if (!response.ok) {
        let message = `API request failed (${response.status})`;
        if (response.status === 401) {
          message = "Invalid API key or unauthorized access (401)";
        } else if (response.status === 422) {
          message = "Invalid or uncheckable IP address (422)";
        } else if (response.status === 429) {
          message = "Daily API rate limit exceeded (429)";
        }
        return {
          result: {
            ip,
            status: "error",
            totalReports: 0,
            isWhitelisted: false,
            isTor: false,
            abuseConfidenceScore: 0,
            error: message,
            errorCode: response.status,
          },
          rateLimit,
        };
      }

      const payload = (await response.json()) as AbuseIPDBResponse;
      const data = payload.data;

      const result: IPCheckResult = {
        ip,
        status: "completed",
        totalReports: data.totalReports,
        lastReportedAt: data.lastReportedAt ?? undefined,
        countryName: data.countryName ?? undefined,
        countryCode: data.countryCode ?? undefined,
        domain: data.domain ?? undefined,
        isp: data.isp ?? undefined,
        usageType: data.usageType,
        isWhitelisted: Boolean(data.isWhitelisted),
        isTor: Boolean(data.isTor),
        abuseConfidenceScore: data.abuseConfidenceScore,
        cached: false,
      };

      if (useCache) {
        writeCache(ip, maxAgeInDays, result);
      }

      return { result, rateLimit };
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        throw error;
      }
      return {
        result: {
          ip,
          status: "error",
          totalReports: 0,
          isWhitelisted: false,
          isTor: false,
          abuseConfidenceScore: 0,
          error:
            error instanceof Error
              ? error.message
              : "Network error: unable to reach AbuseIPDB API",
        },
      };
    }
  }
}
