import { describe, expect, it } from 'vitest';
import {
  normalizePasscode,
  sha256Hex,
  verifyAccessCode,
} from '../src/components/PasswordGate';

describe('FlowerLab Entry Passcode Gate', () => {
  it('computes standard SHA-256 digests accurately', () => {
    expect(sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });

  it('normalizes Latin, Persian, and Arabic-Indic digits and rejects invalid passcodes', () => {
    expect(normalizePasscode(' ۱۲۳۴۵۶۷۸ ')).toBe('12345678');
    expect(normalizePasscode('١٢٣٤٥٦٧٨')).toBe('12345678');
    expect(normalizePasscode(' 90876543 ')).toBe('90876543');

    expect(verifyAccessCode('')).toBe(false);
    expect(verifyAccessCode('00000000')).toBe(false);
    expect(verifyAccessCode('12345678')).toBe(false);
  });
});
