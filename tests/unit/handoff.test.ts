import { describe, expect, it } from 'vitest';
import { parseHandoff, signatureToVcard, splitAddress } from '../../src/lib/handoff';
import { EMPTY_SIGNATURE } from '../../src/lib/signature';
import { EMPTY_VCARD } from '../../src/lib/vcard';

describe('e-mailsignatur → vCard', () => {
  it('kun felter, vCard har; logo og sociale links kommer ikke med', () => {
    const card = signatureToVcard({
      ...EMPTY_SIGNATURE,
      firstName: ' Søren ',
      lastName: 'Ørsted',
      title: 'Ejer',
      company: 'Å & "Co" <ApS>',
      phone: '+45 33 12 34 56',
      mobile: '+45 20 12 34 56',
      email: 'soren@eksempel.dk',
      website: 'https://eksempel.dk',
      address: 'Ågade 1, 8000 Aarhus C',
      logoUrl: 'https://eksempel.dk/logo.png',
      linkedin: 'https://www.linkedin.com/in/x',
    });
    expect(card).toEqual({
      ...EMPTY_VCARD,
      firstName: 'Søren',
      lastName: 'Ørsted',
      title: 'Ejer',
      org: 'Å & "Co" <ApS>',
      phone: '+45 33 12 34 56',
      mobile: '+45 20 12 34 56',
      email: 'soren@eksempel.dk',
      url: 'https://eksempel.dk',
      street: 'Ågade 1',
      postalCode: '8000',
      city: 'Aarhus C',
    });
    expect(JSON.stringify(card)).not.toContain('logo');
    expect(JSON.stringify(card)).not.toContain('linkedin');
  });

  it('adressen deles kun, når postnummer og by kan genkendes', () => {
    expect(splitAddress('Nørregade 12, 8000 Aarhus C')).toEqual({ street: 'Nørregade 12', postalCode: '8000', city: 'Aarhus C' });
    expect(splitAddress('12 High Street, Bristol BS1 2AW')).toEqual({ street: '12 High Street, Bristol BS1 2AW', postalCode: '', city: '' });
    expect(splitAddress('')).toEqual({ street: '', postalCode: '', city: '' });
  });

  it('overførte data tjekkes: kun kendte tekstfelter', () => {
    expect(parseHandoff(null)).toBeNull();
    expect(parseHandoff('ikke json')).toBeNull();
    expect(parseHandoff('"tekst"')).toBeNull();
    expect(parseHandoff(JSON.stringify({ firstName: 'A', note: 7, logoUrl: 'x', ondt: '<script>' }))).toEqual({ ...EMPTY_VCARD, firstName: 'A' });
  });
});
