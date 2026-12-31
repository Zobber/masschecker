import type {
  IPCheckResult,
  ParsedIPInput,
  RiskLevel,
  RiskMode,
} from "../types";

const IPV4_REGEX =
  /^(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;

const HEX_GROUP_REGEX = /^[0-9a-fA-F]{1,4}$/;

export function isValidIPv4(ip: string): boolean {
  return IPV4_REGEX.test(ip);
}

export function isValidIPv6(ip: string): boolean {
  if (!ip.includes(":") || ip.includes(":::")) return false;

  const doubleColonParts = ip.split("::");
  if (doubleColonParts.length > 2) return false;

  const hasCompression = doubleColonParts.length === 2;
  const left = doubleColonParts[0] ? doubleColonParts[0].split(":") : [];
  const rightRaw = hasCompression
    ? doubleColonParts[1]
      ? doubleColonParts[1].split(":")
      : []
    : [];

  let ipv4Embedded = false;
  const right = [...rightRaw];
  const targetGroups = hasCompression ? right : left;
  const lastGroup = targetGroups[targetGroups.length - 1];

  if (lastGroup && lastGroup.includes(".")) {
    if (!isValidIPv4(lastGroup)) return false;
    targetGroups.pop();
    ipv4Embedded = true;
  }

  for (const group of left) {
    if (!HEX_GROUP_REGEX.test(group)) return false;
  }
  for (const group of right) {
    if (!HEX_GROUP_REGEX.test(group)) return false;
  }

  const totalGroups = left.length + right.length + (ipv4Embedded ? 2 : 0);
  if (hasCompression) {
    return totalGroups < 8;
  }
  return totalGroups === 8;
}

export function isValidIP(ip: string): boolean {
  return isValidIPv4(ip) || isValidIPv6(ip);
}

export function isPrivateOrReservedIPv4(ip: string): boolean {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return false;
  const [a, b] = parts;

  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8 (RFC 1918)
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 (CGNAT)
  if (a === 127) return true; // 127.0.0.0/8 (Loopback)
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 (Link-local)
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12 (RFC 1918)
  if (a === 192 && b === 168) return true; // 192.168.0.0/16 (RFC 1918)
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

export function isPrivateOrReservedIP(ip: string): boolean {
  if (isValidIPv4(ip)) {
    return isPrivateOrReservedIPv4(ip);
  }
  if (!isValidIPv6(ip)) return false;

  const lower = ip.toLowerCase();
  if (lower === "::" || lower === "::1") return true;
  if (lower.startsWith("::ffff:")) {
    const mapped = lower.slice(7);
    if (isValidIPv4(mapped)) return isPrivateOrReservedIPv4(mapped);
  }
  const firstGroup = lower.split(":")[0];
  if (firstGroup) {
    const val = Number.parseInt(firstGroup, 16);
    if ((val & 0xfe00) === 0xfc00) return true; // fc00::/7 Unique local
    if ((val & 0xffc0) === 0xfe80) return true; // fe80::/10 Link-local
    if ((val & 0xff00) === 0xff00) return true; // ff00::/8 Multicast
  }
  return false;
}

function normalizeCandidate(raw: string): string {
  let token = raw.trim().replace(/^["'`(<{]+|["'`)>}.,;]+$/g, "");
  // Handle bracketed IPv6 with optional port, e.g. [2001:db8::1]:443
  const bracketV6 = /^\[([^\]]+)\](?::\d+)?$/.exec(token);
  if (bracketV6) {
    return bracketV6[1];
  }
  token = token.replace(/^\[+|\]+$/g, "");
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(token)) {
    // Handle IPv4:port, e.g. 185.220.101.1:443
    return token.slice(0, token.lastIndexOf(":"));
  }
  return token;
}

export function parseIPInput(
  content: string,
  options: { skipPrivate?: boolean } = {},
): ParsedIPInput {
  const skipPrivate = options.skipPrivate ?? true;
  const rawTokens = content
    .split(/[\n\r,;\t|\s]+/)
    .map(normalizeCandidate)
    .filter(Boolean);

  const seen = new Set<string>();
  const ips: string[] = [];
  let duplicates = 0;
  let privateSkipped = 0;
  let invalid = 0;

  for (const token of rawTokens) {
    if (!isValidIP(token)) {
      invalid += 1;
      continue;
    }
    const key = token.toLowerCase();
    if (seen.has(key)) {
      duplicates += 1;
      continue;
    }
    if (skipPrivate && isPrivateOrReservedIP(token)) {
      seen.add(key);
      privateSkipped += 1;
      continue;
    }
    seen.add(key);
    ips.push(token);
  }

  return { ips, duplicates, privateSkipped, invalid };
}

export function classifyRisk(
  result: Pick<IPCheckResult, "abuseConfidenceScore" | "totalReports">,
  mode: RiskMode,
): RiskLevel {
  if (mode === "score") {
    if (result.abuseConfidenceScore >= 75) return "malicious";
    if (result.abuseConfidenceScore >= 25) return "warning";
    return "clean";
  }
  if (result.totalReports > 100) return "malicious";
  if (result.totalReports > 0) return "warning";
  return "clean";
}

const FORMULA_TRIGGER_REGEX = /^[=+\-@\t\r]/;

export function escapeCsvCell(value: string | number): string {
  let str = String(value);
  if (FORMULA_TRIGGER_REGEX.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
