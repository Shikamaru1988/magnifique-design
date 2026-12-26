import { describe, expect, it, afterEach } from 'vitest';
import { validateProductionAuthConfig } from '../apps/api/middleware/auth.ts';

describe('validateProductionAuthConfig', () => {
  const origSecret = process.env.ADMIN_SESSION_SECRET;
  const origPasscode = process.env.ADMIN_PASSCODE;

  afterEach(() => {
    if (origSecret === undefined) delete process.env.ADMIN_SESSION_SECRET;
    else process.env.ADMIN_SESSION_SECRET = origSecret;

    if (origPasscode === undefined) delete process.env.ADMIN_PASSCODE;
    else process.env.ADMIN_PASSCODE = origPasscode;
  });

  it('throws when ADMIN_SESSION_SECRET is missing or shorter than 32 chars', () => {
    delete process.env.ADMIN_SESSION_SECRET;
    process.env.ADMIN_PASSCODE = 'strong-passcode-1234';
    expect(() => validateProductionAuthConfig()).toThrow(/ADMIN_SESSION_SECRET/);

    process.env.ADMIN_SESSION_SECRET = 'too-short';
    expect(() => validateProductionAuthConfig()).toThrow(/ADMIN_SESSION_SECRET/);
  });

  it('throws when ADMIN_PASSCODE is missing, shorter than 12 chars, or default', () => {
    process.env.ADMIN_SESSION_SECRET = 'a'.repeat(32);
    delete process.env.ADMIN_PASSCODE;
    expect(() => validateProductionAuthConfig()).toThrow(/ADMIN_PASSCODE/);

    process.env.ADMIN_PASSCODE = 'short';
    expect(() => validateProductionAuthConfig()).toThrow(/ADMIN_PASSCODE/);

    process.env.ADMIN_PASSCODE = 'admin123456';
    expect(() => validateProductionAuthConfig()).toThrow(/ADMIN_PASSCODE/);
  });

  it('passes when both ADMIN_SESSION_SECRET (>=32) and ADMIN_PASSCODE (>=12, non-default) are set', () => {
    process.env.ADMIN_SESSION_SECRET = 'a'.repeat(32);
    process.env.ADMIN_PASSCODE = 'production-passcode-9876';
    expect(() => validateProductionAuthConfig()).not.toThrow();
  });
});
