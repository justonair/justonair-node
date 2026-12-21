# Changelog

## 0.5.0 (unreleased)

Catches up with the API: every endpoint is covered again. Types regenerated from the OpenAPI spec (API 1.15.0).

- **Channels:** `joa.channels` with `create`, `get`, `list`, `listAll`, `update`, `delete`, `replaceKey`. A stable player address and a key saved in the encoder once; each connect starts a stream. `streams.list({ channel_id })`, and `channel_id` on streams.
- **Q&A and polls (beta):** `joa.interactions` with `create`, `list`, `get`, `update`, `open`, `close`, `listQuestions`, `updateQuestion`, `listResponses`, `listAllResponses`. `interactions` settings on `streams.create` and `streams.update`, and the `interaction.closed` webhook.
- **Room events:** `joa.room.events` and `joa.room.watch` (an async iterator) follow chat messages and Q&A questions on one feed, with the room's live state. Items are typed by `type` (`message` or `question`).
- **Viewer tokens:** `signViewerToken(claims, { keyId, secret, expiresIn })` signs one on your server (reads `JOA_VIEWER_KEY_ID` and `JOA_VIEWER_KEY_SECRET`; Web Crypto). `embed.session(id, { viewer_token })`. `streams.attendance` and `streams.attendanceAll`: who watched and for how long. Members-only streams (`player.require_viewer_token`) and `embed.renewPlayback`. Bans by `viewer_id`.
- **Public calls:** `embed.askQuestion`, `embed.answerPoll`, and `at` (the video clock) on `embed.react`.
- **Replay:** `replay` on streams and channel defaults.
- **Retries:** a poll answer refused with `interactions_busy` is retried after the API's `Retry-After`.
- `embed.session(id, opts)` still works, but the options now go third: `embed.session(id, {}, opts)`.

## 0.4.0 (2026-10-09)

`chat.inviteModerator(id, { name, active_days })`: choose how long a moderator stays one after opening their link (1-30 days, default 30). Moderators carry `active_days` and `active_until`. Passing just a name still works. Types regenerated from the OpenAPI spec.

## 0.3.0 (2026-10-08)

Chat moderators: `chat.inviteModerator` (a single-use link), `chat.listModerators`, `chat.removeModerator`. `player.allowed_domains` on streams (the sites allowed to embed the player and chat, and to post to chat). Chat messages and bans say who acted (`deleted_by`, `created_by`, owner or moderator). Types regenerated from the OpenAPI spec.

## 0.2.0 (2026-10-08)

Viewer chat and reactions (beta): `joa.chat` with `feed`, `watch` (an async iterator over new messages), `post` (Host or Moderator badge), `deleteMessage`, `update` (slow mode, pause, pin), `clear`, `ban`, `unban`, `listBans`, `getWords`, `setWords`; `chat` settings on `streams.create` and `streams.update`. Public calls for your own chat UI, no key needed: `embed.session`, `embed.chat`, `embed.postMessage`, `embed.react`. Types regenerated from the OpenAPI spec, which also brings the thumbnail settings (`thumbnail` on streams, `poster_url` on the embed read).

## 0.1.0 (2026-09-30)

First release: streams (create with automatic idempotency, get, list, listAll, update, end, replaceKey, playbackToken, viewers), recordings (download, delete, waitUntilReady), webhook endpoints and deliveries, webhook verification (Standard Webhooks, Web Crypto), usage, notification settings, the public embed read and the iframe snippet. Typed from the OpenAPI spec. Retries with backoff for network errors, 5xx and `rate_limited`; typed errors with the API's stable codes.
