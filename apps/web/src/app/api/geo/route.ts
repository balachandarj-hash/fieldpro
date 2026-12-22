import { NextRequest, NextResponse } from 'next/server';
import type { CountryCode, CurrencyCode } from '@fieldpro/shared-models';

export const dynamic = 'force-dynamic';

export interface GeoRegionPayload {
  detectedCountryCode: string;
  detectedCountryName: string;
  billingCountry: CountryCode;
  currency: CurrencyCode;
  currencySymbol: string;
  taxLabel: string;
  paymentProvider: 'razorpay' | 'stripe';
  timezone: string;
  source: 'edge-header' | 'ip-lookup' | 'timezone-fallback' | 'preview';
}

interface CacheEntry {
  countryCode: string;
  countryName?: string;
  timezone?: string;
  expiresAt: number;
}

const IP_CACHE = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour
const MAX_CACHE_ENTRIES = 2000;

const COUNTRY_NAME_FORMATTER = new Intl.DisplayNames(['en'], { type: 'region' });

function getCountryName(code: string, fallback?: string): string {
  const upper = code.toUpperCase();
  try {
    const formatted = COUNTRY_NAME_FORMATTER.of(upper);
    if (formatted && formatted !== upper) return formatted;
  } catch {
    // ignore invalid region code
  }
  return fallback || upper;
}

function isValidIsoCountry(val: string | null | undefined): val is string {
  if (!val) return false;
  const trimmed = val.trim().toUpperCase();
  return /^[A-Z]{2}$/.test(trimmed) && trimmed !== 'ZZ' && trimmed !== 'XX' && trimmed !== 'T1';
}

function isPublicIp(ip: string): boolean {
  const clean = ip.trim().replace(/^::ffff:/, '');
  if (!clean || clean === '0.0.0.0' || clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') {
    return false;
  }
  if (
    clean.startsWith('10.') ||
    clean.startsWith('192.168.') ||
    clean.startsWith('169.254.') ||
    clean.startsWith('fc') ||
    clean.startsWith('fd') ||
    clean.startsWith('fe80:')
  ) {
    return false;
  }
  if (/^172\.(1[6-9]|2\d|3[01])\./.test(clean)) return false;
  return true;
}

function extractClientIp(req: NextRequest): string | null {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    for (const part of forwarded.split(',')) {
      const candidate = part.trim();
      if (isPublicIp(candidate)) return candidate;
    }
  }
  const realIp = req.headers.get('x-real-ip')?.trim();
  if (realIp && isPublicIp(realIp)) return realIp;
  return null;
}

function extractEdgeCountry(req: NextRequest): string | null {
  const candidates = [
    req.headers.get('x-appengine-country'),
    req.headers.get('cf-ipcountry'),
    req.headers.get('x-vercel-ip-country'),
    req.headers.get('cloudfront-viewer-country'),
    req.headers.get('x-country-code'),
    req.headers.get('x-geo-country'),
  ];
  for (const c of candidates) {
    if (isValidIsoCountry(c)) return c.trim().toUpperCase();
  }
  // Google Cloud Load Balancer / Cloud Run sometimes provides x-client-geo-location: "IN,TN,Chennai"
  const geoLoc = req.headers.get('x-client-geo-location');
  if (geoLoc) {
    const first = geoLoc.split(',')[0]?.trim().toUpperCase();
    if (isValidIsoCountry(first)) return first;
  }
  return null;
}

function inferCountryFromTimezone(tz: string | null, acceptLanguage: string | null): string {
  const zone = (tz || '').trim();
  if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IN';
  if (zone.startsWith('America/')) {
    if (zone.includes('Toronto') || zone.includes('Vancouver') || zone.includes('Montreal')) return 'CA';
    if (zone.includes('Sao_Paulo')) return 'BR';
    if (zone.includes('Mexico')) return 'MX';
    return 'US';
  }
  if (zone.startsWith('US/') || zone === 'Pacific/Honolulu') return 'US';
  if (zone === 'Europe/London') return 'GB';
  if (zone === 'Asia/Dubai') return 'AE';
  if (zone === 'Asia/Singapore') return 'SG';
  if (zone.startsWith('Australia/')) return 'AU';
  if (zone === 'Europe/Berlin') return 'DE';
  if (zone === 'Europe/Paris') return 'FR';

  const lang = (acceptLanguage || '').split(',')[0]?.trim() || '';
  const regionMatch = lang.match(/[-_]([A-Za-z]{2})$/);
  if (regionMatch && isValidIsoCountry(regionMatch[1])) {
    return regionMatch[1].toUpperCase();
  }
  return 'US';
}

function cacheIpResult(ip: string, countryCode: string, countryName?: string, timezone?: string) {
  const entry: CacheEntry = {
    countryCode: countryCode.toUpperCase(),
    countryName,
    timezone,
    expiresAt: Date.now() + CACHE_TTL_MS,
  };
  if (IP_CACHE.size >= MAX_CACHE_ENTRIES) {
    const firstKey = IP_CACHE.keys().next().value;
    if (firstKey) IP_CACHE.delete(firstKey);
  }
  IP_CACHE.set(ip, entry);
  return {
    countryCode: entry.countryCode,
    countryName: entry.countryName,
    timezone: entry.timezone,
  };
}

async function fetchJsonWithTimeout(url: string, timeoutMs: number): Promise<unknown | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function lookupIpCountry(ip: string): Promise<{
  countryCode: string;
  countryName?: string;
  timezone?: string;
} | null> {
  const cached = IP_CACHE.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return {
      countryCode: cached.countryCode,
      countryName: cached.countryName,
      timezone: cached.timezone,
    };
  }

  // Provider 1: api.country.is (fast Cloudflare-edge MaxMind GeoLite2 lookup)
  const primary = (await fetchJsonWithTimeout(
    `https://api.country.is/${encodeURIComponent(ip)}`,
    1500,
  )) as { country?: string } | null;
  if (primary && isValidIsoCountry(primary.country)) {
    return cacheIpResult(ip, primary.country);
  }

  // Provider 2: ipwho.is fallback
  const fallback = (await fetchJsonWithTimeout(
    `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country,country_code,timezone`,
    1800,
  )) as {
    success?: boolean;
    country?: string;
    country_code?: string;
    timezone?: { id?: string };
  } | null;
  if (fallback?.success && isValidIsoCountry(fallback.country_code)) {
    return cacheIpResult(ip, fallback.country_code, fallback.country, fallback.timezone?.id);
  }

  return null;
}

function buildRegionPayload(
  rawCountryCode: string,
  source: GeoRegionPayload['source'],
  countryNameOverride?: string,
  timezoneOverride?: string,
): GeoRegionPayload {
  const code = rawCountryCode.toUpperCase();
  const isIndia = code === 'IN';
  const isUS = code === 'US';

  return {
    detectedCountryCode: code,
    detectedCountryName: getCountryName(code, countryNameOverride),
    billingCountry: isIndia ? 'IN' : 'US',
    currency: isIndia ? 'INR' : 'USD',
    currencySymbol: isIndia ? '₹' : '$',
    taxLabel: isIndia ? 'GST' : isUS ? 'Sales Tax' : 'Tax / VAT',
    paymentProvider: isIndia ? 'razorpay' : 'stripe',
    timezone: timezoneOverride || (isIndia ? 'Asia/Kolkata' : 'America/New_York'),
    source,
  };
}

export async function GET(req: NextRequest) {
  // Optional preview query param for QA/testing only (e.g. /api/geo?previewCountry=GB)
  const preview = req.nextUrl.searchParams.get('previewCountry');
  if (isValidIsoCountry(preview)) {
    const payload = buildRegionPayload(preview, 'preview');
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  }

  // 1. Prefer zero-latency Cloud / Edge geo headers (Google Cloud Load Balancer / Cloud Run / Cloudflare)
  const edgeCountry = extractEdgeCountry(req);
  const clientTz = req.nextUrl.searchParams.get('tz');
  if (edgeCountry) {
    const payload = buildRegionPayload(edgeCountry, 'edge-header', undefined, clientTz || undefined);
    return NextResponse.json(payload, {
      headers: { 'Cache-Control': 'private, no-store, max-age=0' },
    });
  }

  // 2. Resolve real client public IP via cached server-side geolocation
  const clientIp = extractClientIp(req);
  if (clientIp) {
    const lookedUp = await lookupIpCountry(clientIp);
    if (lookedUp) {
      const payload = buildRegionPayload(
        lookedUp.countryCode,
        'ip-lookup',
        lookedUp.countryName,
        lookedUp.timezone || clientTz || undefined,
      );
      return NextResponse.json(payload, {
        headers: { 'Cache-Control': 'private, no-store, max-age=0' },
      });
    }
  }

  // 3. Graceful fallback using client timezone / Accept-Language
  const inferred = inferCountryFromTimezone(clientTz, req.headers.get('accept-language'));
  const payload = buildRegionPayload(inferred, 'timezone-fallback', undefined, clientTz || undefined);
  return NextResponse.json(payload, {
    headers: { 'Cache-Control': 'private, no-store, max-age=0' },
  });
}
