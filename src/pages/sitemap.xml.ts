// /sitemap.xml – bygges af SITE.url (se src/lib/seo.ts).
import type { APIRoute } from 'astro';
import { SITE } from '../config/site';
import { buildSitemap } from '../lib/seo';

export const GET: APIRoute = () => new Response(buildSitemap(SITE.url), { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
