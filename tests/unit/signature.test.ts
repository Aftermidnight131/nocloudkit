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

const labels = {
  phone: 'Tlf.',
  mobile: 'Mobil',
  email: 'E-mail',
  website: 'Web',
  social: { linkedin: 'LinkedIn', facebook: 'Facebook', instagram: 'Instagram', x: 'X', github: 'GitHub' },
};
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
    const html = buildSignatureHtml(full, { template: 'modern', accent: '#AA0000', fontSize: 'large' }, labels)!;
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
        'Tlf. +45 33 12 34 56',
        'Mobil +45 20 12 34 56',
        'E-mail mette@eksempel.dk',
        'Web eksempel.dk',
        'Nørregade 12, 8000 Aarhus C',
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
