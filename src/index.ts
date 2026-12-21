import { JustOnAir } from './client.js';

export default JustOnAir;
export { JustOnAir };
export type { ClientOptions, RequestOptions, FetchLike } from './core.js';
export { DEFAULT_BASE_URL } from './core.js';
export * from './errors.js';
export { verifyWebhook, sign as signWebhook, WEBHOOK_TOLERANCE_SECONDS } from './webhook-signature.js';
export type { VerifyOptions, WebhookHeaders } from './webhook-signature.js';
export { signViewerToken, VIEWER_TOKEN_MAX_SECONDS } from './viewer-token.js';
export type { SignViewerTokenOptions, ViewerTokenClaims } from './viewer-token.js';
export type { WaitOptions } from './resources/recordings.js';
export type { WatchOptions } from './resources/chat.js';
export type { RoomWatchOptions } from './resources/room.js';
export type { ReactOptions } from './resources/embed.js';
export type * from './types.js';
export { VERSION } from './version.js';
