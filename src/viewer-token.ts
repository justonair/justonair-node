import { JustOnAirError } from './errors.js';

/** Viewer tokens may be valid for at most this long. */
export const VIEWER_TOKEN_MAX_SECONDS = 24 * 3600;
const DEFAULT_EXPIRES_IN = 600;
const KEY_ID = /^vk_[a-z0-9]{20}$/;
const SCOPE_ID = /^(str|chn)_[a-z0-9]{8,40}$/;

export interface ViewerTokenClaims {
  /** Your id for this viewer, 1–64 characters. Never changes for the same person. */
  sub: string;
  /** The name chat shows, with a check mark, 1–40 characters. Leave out to let the viewer pick a nickname. */
  name?: string | null;
  /** `viewer` (default) or `moderator`: the Moderator badge and tools. */
  role?: 'viewer' | 'moderator';
  /** A stream (`str_…`) or channel (`chn_…`) id: the token works only there. Leave out for any of your streams. */
  stream?: string;
}

export interface SignViewerTokenOptions {
  /** The viewer key's id, `vk_…`. Defaults to `process.env.JOA_VIEWER_KEY_ID`. */
  keyId?: string;
  /** The viewer key's secret, `vks_…`. Defaults to `process.env.JOA_VIEWER_KEY_SECRET`. Keep it on your server. */
  secret?: string;
  /**
   * Seconds until the token is refused. Default 600: on an ordinary stream it
   * is only used when the page opens. On a members-only stream it is also when
   * the viewer's video stops, so give the length of their access. At most 24 h.
   */
  expiresIn?: number;
  /** For tests: the current time in ms. */
  now?: number;
}

/**
 * Signs a viewer token (a JWT, HS256) on your server for one logged-in
 * viewer: their name in chat with a check mark, bans that follow the person,
 * moderators from your own staff, members-only streams and attendance. Put it
 * after `#vt=` on the player's link, or pass it to `embed.session`.
 * See https://docs.justonair.com/viewer-tokens.
 *
 * ```ts
 * const vt = await signViewerToken({ sub: user.id, name: user.fullName, stream: streamId });
 * const src = `${stream.embed_url}#vt=${vt}`;
 * ```
 *
 * Uses Web Crypto, so it runs on Node 20+, Deno, Bun and edge runtimes.
 */
export async function signViewerToken(claims: ViewerTokenClaims, opts: SignViewerTokenOptions = {}): Promise<string> {
  if (isBrowser()) {
    throw new JustOnAirError('Sign viewer tokens on your server: a viewer key secret in a browser lets anyone sign in as anyone.');
  }
  const keyId = opts.keyId ?? env('JOA_VIEWER_KEY_ID');
  const secret = opts.secret ?? env('JOA_VIEWER_KEY_SECRET');
  if (!keyId || !KEY_ID.test(keyId)) {
    throw new JustOnAirError('No viewer key id (vk_…). Pass { keyId } or set JOA_VIEWER_KEY_ID. Make viewer keys in the dashboard.');
  }
  if (!secret) throw new JustOnAirError('No viewer key secret (vks_…). Pass { secret } or set JOA_VIEWER_KEY_SECRET.');
  if (typeof claims.sub !== 'string' || claims.sub.length === 0 || claims.sub.length > 64) {
    throw new JustOnAirError('`sub` is required: your id for this viewer, 1 to 64 characters.');
  }
  if (claims.role !== undefined && claims.role !== 'viewer' && claims.role !== 'moderator') {
    throw new JustOnAirError('`role` must be "viewer" or "moderator".');
  }
  if (claims.stream !== undefined && !SCOPE_ID.test(claims.stream)) {
    throw new JustOnAirError('`stream` must be a stream id (str_…) or a channel id (chn_…).');
  }
  const expiresIn = opts.expiresIn ?? DEFAULT_EXPIRES_IN;
  if (!Number.isFinite(expiresIn) || expiresIn <= 0 || expiresIn > VIEWER_TOKEN_MAX_SECONDS) {
    throw new JustOnAirError(`\`expiresIn\` must be 1 to ${VIEWER_TOKEN_MAX_SECONDS} seconds.`);
  }
  const exp = Math.floor((opts.now ?? Date.now()) / 1000) + Math.floor(expiresIn);

  const payload: Record<string, unknown> = { sub: claims.sub };
  if (claims.name !== undefined && claims.name !== null) payload.name = claims.name;
  if (claims.role !== undefined) payload.role = claims.role;
  if (claims.stream !== undefined) payload.stream = claims.stream;
  payload.exp = exp;

  const head = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT', kid: keyId }));
  const body = b64url(JSON.stringify(payload));
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) throw new JustOnAirError('Web Crypto is not available. Use Node 20 or newer.');
  const key = await subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = await subtle.sign('HMAC', key, new TextEncoder().encode(`${head}.${body}`));
  return `${head}.${body}.${b64url(new Uint8Array(mac))}`;
}

function b64url(input: string | Uint8Array): string {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const env = (name: string): string | undefined => {
  const v = typeof process !== 'undefined' ? process.env?.[name] : undefined;
  return v && v.trim() ? v.trim() : undefined;
};

const isBrowser = () =>
  typeof window !== 'undefined' && typeof (window as { document?: unknown }).document !== 'undefined';
