import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DESIGN,
  EMPTY_SIGNATURE,
  TEMPLATES,
  buildSignatureDocument,
  buildSignatureHtml,
  buildSignatureText,
  checkImageUrl,
  displayUrl,
  escapeHtml,
  mailHref,
  telHref,
  webUrl,
  type SignatureInput,
} from '../../src/lib/signature';
import { formatPhoneDisplay } from '../../src/lib/phone';
import da from '../../src/i18n/da.json';
import en from '../../src/i18n/en.json';

const labels = da.tools.signature.ui.labels;
const sig = (over: Partial<SignatureInput>): SignatureInput => ({ ...EMPTY_SIGNATURE, ...over });
const full = sig({
  firstName: 'Mette',
  lastName: 'Sørensen',
  title: 'Indehaver',
  company: 'Sørensens Blomster ApS',
  phone: '+45 33 12 34 56',
  mobile: '+45 20 12 34 56',
  email: 'mette@eksempel.dk',
  website: 'eksempel.dk',
  address: 'Nørregade 12, 8000 Aarhus C',
  logoUrl: 'https://eksempel.dk/logo.png',
  linkedin: 'https://www.linkedin.com/company/eksempel',
  github: 'github.com/eksempel',
});

/** Alle tags i HTML'en (uden lukke-tags). */
const tags = (html: string) => [...html.matchAll(/<([a-z0-9]+)[\s>]/gi)].map((m) => m[1].toLowerCase());

describe('e-mailsignatur', () => {
  for (const template of TEMPLATES) {
    it(`${template}: kun tabeller, inline-styles og simple tekst-elementer`, () => {
      const html = buildSignatureHtml(full, { ...DEFAULT_DESIGN, template }, labels)!;
      expect(html.startsWith('<table')).toBe(true);
      expect(new Set(tags(html))).toEqual(new Set(tags(html).filter((t) => ['table', 'tbody', 'tr', 'td', 'a', 'span', 'strong', 'br', 'img'].includes(t))));
      expect(html).not.toMatch(/<style|<div|<p[\s>]|<svg|class=|<link|<script|@import|font-face/i);
      // Al formatering sidder i style-attributter på elementerne.
      expect(html).toMatch(/<table[^>]+style="[^"]*font-family:Arial/);
      expect(html).not.toContain('data:');
    });
  }

  it('escaper alt brugerinput: <script>, " og &', () => {
    const evil = '<script>alert("x")</script> & "citat" \'enkelt\'';
    const html = buildSignatureHtml(sig({ firstName: evil, company: evil, address: evil, phone: evil, email: evil }), DEFAULT_DESIGN, labels)!;
    expect(html).not.toContain('<script');
    expect(html).not.toContain('"citat"');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &quot;citat&quot; &#39;enkelt&#39;');
    expect(buildSignatureText(sig({ firstName: 'A & B' }), labels)).toBe('A & B');
  });

  it('telefon som tel:, e-mail som mailto:, hjemmeside og sociale links som https', () => {
    const html = buildSignatureHtml(full, DEFAULT_DESIGN, labels)!;
    expect(html).toContain('href="tel:+4533123456"');
    expect(html).toContain('href="tel:+4520123456"');
    expect(html).toContain('href="mailto:mette@eksempel.dk"');
    expect(html).toContain('href="https://eksempel.dk/"');
    expect(html).toContain('>eksempel.dk</a>');
    expect(html).toContain('href="https://www.linkedin.com/company/eksempel"');
    expect(html).toContain('href="https://github.com/eksempel"');
    expect(html).toContain('>GitHub</a>');
    // Kun udfyldte sociale links vises.
    expect(html).not.toContain('Facebook');
  });

  it('farlige og ugyldige links kommer ikke med', () => {
    expect(webUrl('javascript:alert(1)')).toBeNull();
    expect(webUrl('data:text/html,hej')).toBeNull();
    expect(webUrl('ftp://eksempel.dk')).toBeNull();
    expect(webUrl('localhost')).toBeNull();
    expect(webUrl('http://eksempel.dk')).toBe('http://eksempel.dk/');
    const html = buildSignatureHtml(sig({ firstName: 'A', website: 'javascript:alert(1)', linkedin: 'javascript:alert(1)' }), DEFAULT_DESIGN, labels)!;
    expect(html).not.toContain('javascript:');
    expect(mailHref('ikke en adresse')).toBeNull();
    expect(mailHref('a@b.dk"onclick=x')).toBeNull();
    expect(telHref('ring')).toBeNull();
    expect(displayUrl('https://www.eksempel.dk/')).toBe('eksempel.dk');
  });

  it('logo kun fra en offentlig https-adresse', () => {
    expect(checkImageUrl('')).toBe('empty');
    expect(checkImageUrl('https://eksempel.dk/logo.png')).toBe('ok');
    expect(checkImageUrl('http://eksempel.dk/logo.png')).toBe('insecure');
    expect(checkImageUrl('data:image/png;base64,AAAA')).toBe('data');
    expect(checkImageUrl('logo.png')).toBe('invalid');
    expect(checkImageUrl('https://localhost/logo.png')).toBe('invalid');
    expect(buildSignatureHtml(sig({ firstName: 'A', logoUrl: 'http://eksempel.dk/logo.png' }), DEFAULT_DESIGN, labels)).not.toContain('<img');
    const html = buildSignatureHtml(full, DEFAULT_DESIGN, labels)!;
    expect(html).toMatch(/<img src="https:\/\/eksempel\.dk\/logo\.png" alt="Sørensens Blomster ApS" width="80"/);
    // Kompakt har intet logo.
    expect(buildSignatureHtml(full, { ...DEFAULT_DESIGN, template: 'compact' }, labels)).not.toContain('<img');
  });

  it('accentfarve og skriftstørrelse slår igennem; ugyldig farve falder tilbage', () => {
    const html = buildSignatureHtml(full, { ...DEFAULT_DESIGN, template: 'modern', accent: '#AA0000', fontSize: 'large' }, labels)!;
    expect(html).toContain('font-size:16px');
    expect(html).toContain('color:#aa0000');
    expect(html).toContain('border-top:2px solid #aa0000');
    expect(buildSignatureHtml(full, { ...DEFAULT_DESIGN, accent: 'rød;background:url(x)' }, labels)).not.toContain('url(x)');
  });

  it('tom formular giver ingen signatur; logo alene er ikke nok', () => {
    expect(buildSignatureHtml(EMPTY_SIGNATURE, DEFAULT_DESIGN, labels)).toBeNull();
    expect(buildSignatureHtml(sig({ logoUrl: 'https://eksempel.dk/logo.png' }), DEFAULT_DESIGN, labels)).toBeNull();
    expect(buildSignatureText(sig({ firstName: '  ' }), labels)).toBeNull();
  });

  it('ren tekst-udgave', () => {
    expect(buildSignatureText(full, labels)).toBe(
      [
        'Mette Sørensen',
        'Indehaver, Sørensens Blomster ApS',
        'Telefon +45 33 12 34 56',
        'Mobil +45 20 12 34 56',
        'E-mail mette@eksempel.dk',
        'Web eksempel.dk',
        'Adresse Nørregade 12, 8000 Aarhus C',
        'LinkedIn: https://www.linkedin.com/company/eksempel',
        'GitHub: https://github.com/eksempel',
      ].join('\n'),
    );
  });

  it('HTML-fil uden <style>', () => {
    const doc = buildSignatureDocument('<table></table>', 'Signatur <x>', 'da');
    expect(doc).toMatch(/^<!doctype html>\n<html lang="da">/);
    expect(doc).toContain('<meta charset="utf-8">');
    expect(doc).toContain('<title>Signatur &lt;x&gt;</title>');
    expect(doc).not.toContain('<style');
    expect(escapeHtml('&<>"\'')).toBe('&amp;&lt;&gt;&quot;&#39;');
  });
});

describe('hilsen, etiketter og telefonformat (besked 021)', () => {
  it('hilsenen står på sin egen linje over navnet i alle skabeloner og på begge sprog, aldrig større end navnet', () => {
    for (const [dict, text] of [
      [da, 'Med venlig hilsen'],
      [en, 'Kind regards'],
    ] as const) {
      for (const template of TEMPLATES) {
        const html = buildSignatureHtml(full, { ...DEFAULT_DESIGN, template, greeting: 'g1' }, dict.tools.signature.ui.labels)!;
        const g = html.indexOf(text);
        expect(g, template).toBeGreaterThan(-1);
        expect(g, template).toBeLessThan(html.indexOf('Mette Sørensen'));
        // Egen række (egen <tr>) og ingen egen skriftstørrelse.
        expect(html.slice(html.lastIndexOf('<tr>', g), g)).not.toContain('Mette');
        expect(html.slice(html.lastIndexOf('<span', g), g)).not.toContain('font-size');
      }
    }
    expect(buildSignatureHtml(full, DEFAULT_DESIGN, labels)).not.toContain('Med venlig hilsen');
    expect(buildSignatureText(full, labels, { ...DEFAULT_DESIGN, greeting: 'g4' })!.split('\n')[0]).toBe('Mvh.');
  });

  it('egen hilsen escapes og forkortes til 40 tegn', () => {
    const evil = sig({ ...full, greetingText: '<script>alert(1)</script> "Hej" & farvel' });
    const html = buildSignatureHtml(evil, { ...DEFAULT_DESIGN, greeting: 'custom' }, labels)!;
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&quot;Hej&quot; &amp; farvel'.slice(0, 20));
    expect(buildSignatureText(sig({ ...full, greetingText: 'x'.repeat(60) }), labels, { ...DEFAULT_DESIGN, greeting: 'custom' })!.split('\n')[0]).toHaveLength(40);
    // Egen hilsen alene er ikke en signatur.
    expect(buildSignatureHtml(sig({ greetingText: 'Hej' }), { ...DEFAULT_DESIGN, greeting: 'custom' }, labels)).toBeNull();
  });

  it('etiketter: fulde ord, korte eller ingen – også foran adressen; fed eller i accentfarven', () => {
    const lines = (labelStyle: 'full' | 'short' | 'none') => buildSignatureText(full, labels, { ...DEFAULT_DESIGN, labelStyle })!.split('\n');
    expect(lines('full')).toContain('Adresse Nørregade 12, 8000 Aarhus C');
    expect(lines('short')).toEqual(expect.arrayContaining(['Tlf. +45 33 12 34 56', 'Mob. +45 20 12 34 56', 'Mail mette@eksempel.dk', 'Adr. Nørregade 12, 8000 Aarhus C']));
    expect(lines('none')).toEqual(expect.arrayContaining(['+45 33 12 34 56', 'mette@eksempel.dk', 'Nørregade 12, 8000 Aarhus C']));
    const classic = buildSignatureHtml(full, DEFAULT_DESIGN, labels)!;
    expect(classic).toContain('font-weight:bold;">Adresse</span>');
    expect(classic).toContain('color:#222222;font-weight:bold;">Telefon</span>');
    const modern = buildSignatureHtml(full, { ...DEFAULT_DESIGN, template: 'modern' }, labels)!;
    expect(modern).toContain(`color:${DEFAULT_DESIGN.accent};font-weight:bold;">Telefon</span>`);
    expect(buildSignatureHtml(full, { ...DEFAULT_DESIGN, labelStyle: 'none' }, labels)).not.toContain('>Telefon<');
  });

  it('telefonnumre vises i par, mens tel:-linket er det rene nummer; e-mail vises som skrevet', () => {
    expect(formatPhoneDisplay('22221966')).toBe('22 22 19 66');
    expect(formatPhoneDisplay('+4522221966')).toBe('+45 22 22 19 66');
    expect(formatPhoneDisplay('0045 22 22 19 66')).toBe('+45 22 22 19 66');
    expect(formatPhoneDisplay('+46  70 123 45 67')).toBe('+46 70 123 45 67');
    expect(formatPhoneDisplay('ring på kontoret')).toBe('ring på kontoret');
    expect(telHref('22 22 19 66')).toBe('tel:+4522221966');
    expect(telHref('+46 70 123 45 67')).toBe('tel:+46701234567');
    const html = buildSignatureHtml(sig({ firstName: 'A', phone: '22221966', email: 'Mette.Sorensen@Eksempel.DK' }), DEFAULT_DESIGN, labels)!;
    expect(html).toContain('href="tel:+4522221966"');
    expect(html).toContain('>22 22 19 66</a>');
    expect(html).toContain('>Mette.Sorensen@Eksempel.DK</a>');
  });
});
