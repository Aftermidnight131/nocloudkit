// Content-Security-Policy og sikkerhedsheadere til Cloudflare Pages. Kører efter hvert `astro build` (integration i
// astro.config.ts): beregner sha256 af alle inline-scripts og inline-<style> i dist/*.html og tilføjer en `/*`-regel
// til dist/_headers. Noindex-reglerne fra public/_headers står uændret øverst.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

/** Cloudflare Web Analytics (slået til i besked 031, indlæses af public/analytics.js): kun disse to eksterne værter. */
const ANALYTICS_SCRIPT = 'https://static.cloudflareinsights.com';
const ANALYTICS_BEACON = 'https://cloudflareinsights.com';

function htmlFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? htmlFiles(p) : p.endsWith('.html') ? [p] : [];
  });
}

const sha256 = (text) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

/** Hash-værdier for inline-scripts (ikke JSON-LD, som ikke køres) og inline-styles i alle sider. */
export function inlineHashes(dist) {
  const scripts = new Set();
  const styles = new Set();
  for (const file of htmlFiles(dist)) {
    const html = readFileSync(file, 'utf8');
    for (const m of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/type="application\/ld\+json"/.test(m[1])) continue;
      scripts.add(sha256(m[2]));
    }
    for (const m of html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)) styles.add(sha256(m[1]));
  }
  return { scripts: [...scripts].sort(), styles: [...styles].sort() };
}

export function buildCsp({ scripts, styles }) {
  return [
    "default-src 'self'",
    `script-src 'self' ${[...scripts, ANALYTICS_SCRIPT].join(' ')}`,
    `style-src-elem 'self' ${styles.join(' ')}`.trim(),
    // Signaturens forhåndsvisning er HTML med style-attributter (det er sådan, en mailsignatur skal se ud).
    "style-src-attr 'unsafe-inline'",
    // https: til signaturens logo fra brugerens egen adresse; data:/blob: til QR-logo og forhåndsvisninger.
    "img-src 'self' data: blob: https:",
    `connect-src 'self' ${ANALYTICS_BEACON}`,
    "worker-src 'self'",
    "font-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
};

/** Skriver dist/_headers: indholdet fra public/_headers (noindex) + `/*` med CSP og sikkerhedsheadere. */
export function writeHeaders(dist) {
  const file = join(dist, '_headers');
  const base = readFileSync(file, 'utf8').replace(/\s+$/, '');
  if (base.includes('Content-Security-Policy')) throw new Error('dist/_headers har allerede en CSP – er scriptet kørt to gange?');
  const headers = { 'Content-Security-Policy': buildCsp(inlineHashes(dist)), ...SECURITY_HEADERS };
  const block = ['/*', ...Object.entries(headers).map(([k, v]) => `  ${k}: ${v}`)].join('\n');
  writeFileSync(file, `${base}\n\n${block}\n`);
}
