import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { JustOnAirError, signViewerToken } from '../src/index.js';

const KEY_ID = 'vk_abcdefghij0123456789';
const SECRET = 'vks_test-secret';
const NOW = 1_764_590_400_000;

const decode = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

describe('signViewerToken', () => {
  it('signs an HS256 JWT the way the API checks it', async () => {
    const t = await signViewerToken(
      { sub: 'user-123', name: 'Ayşe Yılmaz', role: 'moderator', stream: 'str_e1bzk3dxw9z9allei6n7' },
      { keyId: KEY_ID, secret: SECRET, now: NOW },
    );
    const [h, p, sig] = t.split('.');
    expect(decode(h!)).toEqual({ alg: 'HS256', typ: 'JWT', kid: KEY_ID });
    expect(decode(p!)).toEqual({ sub: 'user-123', name: 'Ayşe Yılmaz', role: 'moderator', stream: 'str_e1bzk3dxw9z9allei6n7', exp: NOW / 1000 + 600 });
    // As apps/api verifies it: HMAC-SHA256 over "header.payload", the whole secret string as the key.
    expect(sig).toBe(createHmac('sha256', SECRET).update(`${h}.${p}`).digest('base64url'));
  });

  it('leaves out what is not given, and takes expiresIn', async () => {
    const t = await signViewerToken({ sub: '42' }, { keyId: KEY_ID, secret: SECRET, now: NOW, expiresIn: 3600 });
    expect(decode(t.split('.')[1]!)).toEqual({ sub: '42', exp: NOW / 1000 + 3600 });
  });

  it('reads the key from JOA_VIEWER_KEY_ID and JOA_VIEWER_KEY_SECRET', async () => {
    process.env.JOA_VIEWER_KEY_ID = KEY_ID;
    process.env.JOA_VIEWER_KEY_SECRET = SECRET;
    try {
      const t = await signViewerToken({ sub: '42' });
      expect(decode(t.split('.')[0]!).kid).toBe(KEY_ID);
    } finally {
      delete process.env.JOA_VIEWER_KEY_ID;
      delete process.env.JOA_VIEWER_KEY_SECRET;
    }
  });

  it('refuses what the API would refuse', async () => {
    const opts = { keyId: KEY_ID, secret: SECRET };
    await expect(signViewerToken({ sub: '' }, opts)).rejects.toBeInstanceOf(JustOnAirError);
    await expect(signViewerToken({ sub: 'x'.repeat(65) }, opts)).rejects.toBeInstanceOf(JustOnAirError);
    await expect(signViewerToken({ sub: '1', stream: 'abc' }, opts)).rejects.toBeInstanceOf(JustOnAirError);
    await expect(signViewerToken({ sub: '1' }, { ...opts, expiresIn: 86_401 })).rejects.toBeInstanceOf(JustOnAirError);
    await expect(signViewerToken({ sub: '1' }, { keyId: 'nope', secret: SECRET })).rejects.toBeInstanceOf(JustOnAirError);
    await expect(signViewerToken({ sub: '1' }, { keyId: KEY_ID })).rejects.toBeInstanceOf(JustOnAirError);
  });
});
