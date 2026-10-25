// /robots.txt – tillader alt og peger på sitemap'et (bygget af SITE.url).
import type { APIRoute } from 'astro';
import { SITE } from '../config/site';
import { buildRobots } from '../lib/seo';

export const GET: APIRoute = () => new Response(buildRobots(SITE.url), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
