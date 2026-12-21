# JustOnAir for Node.js

The official TypeScript SDK for the [JustOnAir](https://docs.justonair.com) live video API: create a stream, send video over RTMP or WHIP, and viewers watch through the hosted player or your own.

```bash
npm install justonair
```

Node 20 or newer. No dependencies. ESM and CommonJS. Also runs on Bun, Deno and edge runtimes.

## Quick start

Create an API key in the [dashboard](https://app.justonair.com) under **API keys**, and set it as `JOA_API_KEY`.

```ts
import JustOnAir from 'justonair';

const joa = new JustOnAir(); // reads JOA_API_KEY

const stream = await joa.streams.create({ name: 'Town hall' });

// For OBS or ffmpeg. Returned only here: store it.
console.log(stream.rtmp_url, stream.stream_key);
// For a browser or any WebRTC encoder.
console.log(stream.whip_url);
// The hosted player: share the link or put it in an iframe.
console.log(stream.embed_url);
```

Send video to it (a test picture, no camera needed):

```bash
ffmpeg -re -f lavfi -i "testsrc2=size=1280x720:rate=30" -f lavfi -i "sine=frequency=440" \
  -c:v libx264 -preset veryfast -b:v 2500k -g 60 -keyint_min 60 -sc_threshold 0 -pix_fmt yuv420p \
  -c:a aac -b:a 128k -f flv "$RTMP_URL/$STREAM_KEY"
```

and open `embed_url`. The [Quickstart](https://docs.justonair.com/quickstart) has the details, including OBS settings.

## Streams

```ts
const stream = await joa.streams.create({
  name: 'Yoga, Tuesday 18:00',
  profile: 'abr_basic',          // several qualities for viewers (default), or 'passthrough'
  max_resolution: 720,           // the tallest video you will send: 480, 720 (default), 1080 (trusted accounts)
  record: true,                  // an MP4 after the stream ends (default)
  recording_retention_days: 30,  // null keeps it until you delete it
  metadata: { class_id: 'c_42' },// your own JSON, never shown to viewers
  player: { show_name: true, max_height: 720, watch_minutes_limit: 60_000 },
  replay: true,                  // after the end, the hosted player plays the recording
});

await joa.streams.get(stream.id);        // status, ingest, recording, cost, viewers
await joa.streams.update(stream.id, { name: 'Yoga (moved)' });
await joa.streams.end(stream.id);        // ends a live stream, cancels a pending one

const page = await joa.streams.list({ status: 'live', limit: 20 });
for await (const s of joa.streams.listAll()) console.log(s.id, s.status);

await joa.streams.replaceKey(stream.id); // lost the key before going live
await joa.streams.playbackToken(stream.id, { expires_in: 600 }); // a short signed HLS URL
await joa.streams.viewers(stream.id);    // viewers per minute and by country
for await (const a of joa.streams.attendanceAll(stream.id)) {  // who watched: see Viewer tokens
  console.log(a.viewer_id, a.name, a.watch_seconds);
}
```

A stream waits up to 30 minutes for video (`pending`), then is `live`, and finally `ended`, `expired` (nothing connected in time) or `cancelled`. Field-by-field meaning: [API reference](https://docs.justonair.com/api-reference).

## Channels

A stable player address and a key you save in OBS once. Each time the key connects, a new stream starts with the channel's `defaults`; between streams the page waits (with a countdown when `scheduled_at` is set). Details: [Channels](https://docs.justonair.com/channels).

```ts
const channel = await joa.channels.create({
  name: 'Weekly show',
  defaults: { replay: true, chat: { enabled: true } }, // the fields of streams.create
  scheduled_at: '2026-12-24T18:00:00Z',
});
// channel.stream_key and channel.whip_url are shown only now (and by replaceKey): store them
console.log(channel.rtmp_url, channel.embed_url);

const { live_stream_id } = await joa.channels.get(channel.id);       // the stream on air, or null
await joa.channels.update(channel.id, { status: 'disabled' });        // refuse the key from now on
for await (const s of joa.streams.listAll({ channel_id: channel.id })) console.log(s.id);
await joa.channels.replaceKey(channel.id);
await joa.channels.delete(channel.id);                                // past streams and recordings stay
```

## Recordings

One MP4 of the top quality, ready a few minutes after the stream ends.

```ts
await joa.recordings.waitUntilReady(stream.id);              // polls; throws if it will never be ready
const { url } = await joa.recordings.download(stream.id);    // signed link, 1 hour by default
await joa.recordings.delete(stream.id);
```

## Webhooks

Get `stream.live`, `stream.ended`, `recording.ready`, `interaction.closed`, `credit.low` and more pushed to your server instead of polling.

```ts
const endpoint = await joa.webhooks.endpoints.create({
  url: 'https://example.com/webhooks/justonair',
  events: ['stream.live', 'stream.ended', 'recording.ready'], // leave out for every event
});
// endpoint.secret is whsec_…: store it as JOA_WEBHOOK_SECRET
```

Verify each delivery against the **raw** body, before any JSON parsing:

```ts
// Express
app.post('/webhooks/justonair', express.raw({ type: 'application/json' }), async (req, res) => {
  let event;
  try {
    event = await joa.webhooks.verify(req.body, req.headers); // uses JOA_WEBHOOK_SECRET
  } catch {
    return res.sendStatus(400);
  }
  res.sendStatus(204); // answer within 10 s, then do the work
  if (event.type === 'recording.ready') await importRecording(event.data.id);
});
```

```ts
// Next.js route handler, or anything with a Fetch API Request
export async function POST(req: Request) {
  const event = await joa.webhooks.verify(await req.text(), req.headers);
  // …
  return new Response(null, { status: 204 });
}
```

`verify` throws `WebhookVerificationError` for a bad signature, a wrong secret, a message older than 5 minutes, or missing headers. It is the [Standard Webhooks](https://www.standardwebhooks.com) format, and `verifyWebhook(body, headers, secret)` is exported on its own too. More: `joa.webhooks.endpoints.list / get / update / delete / rotateSecret / test / deliveries / retryDelivery`.

## Balance and usage

```ts
const usage = await joa.usage.get({ days: 30 });
console.log(usage.available_usd, usage.days.map((d) => [d.date, d.cost_usd]));

await joa.account.notifications.update({ low_balance_threshold_usd: '20.00' });
```

Amounts are decimal strings (`"12.345000"`), so nothing is lost to floating point.

## The hosted player

```ts
joa.embed.iframe(stream.embed_url, { title: 'Town hall' }); // the <iframe> snippet
await joa.embed.get(stream.id); // the player's public read; needs no API key
```

## Chat and reactions (beta)

Turn chat on per stream, then read and moderate it from your server. Details: [Chat and reactions](https://docs.justonair.com/chat).

```ts
const stream = await joa.streams.create({ name: 'Friday show', chat: { enabled: true, reactions: true } });

// Every message once, oldest first, polling the feed (deleted, filtered and shadow-banned ones too).
for await (const m of joa.chat.watch(stream.id)) {
  console.log(m.nickname, m.text, m.country, m.visible ? '' : '(hidden)');
  if (/buy followers/i.test(m.text)) await joa.chat.ban(stream.id, { message_id: m.id, delete_messages: true });
}

await joa.chat.post(stream.id, { text: 'Welcome!' });            // with the Host badge
await joa.chat.update(stream.id, { slow_mode_seconds: 10 });     // also paused, pinned_message_id
await joa.chat.setWords(stream.id, ['spoiler']);

// Someone else moderates from the chat page, with no API key: send them the link (works once).
const { invite_url } = await joa.chat.inviteModerator(stream.id, { name: 'Mert', active_days: 7 });

// Only your sites may embed the player and chat, or post to it.
await joa.streams.update(stream.id, { player: { allowed_domains: ['example.com', '*.example.com'] } });
```

Building your own chat UI? The public calls need no API key and work in a browser (`new JustOnAir()` without a key):

```ts
const viewer = new JustOnAir();
const session = await viewer.embed.session(streamId);              // once per browser and stream
await viewer.embed.postMessage(streamId, { token: session.token, nickname: 'Ayşe', text: 'Merhaba!' });
const chat = await viewer.embed.chat(streamId);                    // or poll https://play.joacdn.com/api/embed/{id}/chat
await viewer.embed.react(streamId, session.token, { heart: 3 }, { at: hls.playingDate ? hls.playingDate.getTime() / 1000 : null }); // batched; see reaction_sampling
```

`at` is the second of video the viewer was watching (the stream's `EXT-X-PROGRAM-DATE-TIME`), so other players draw the reaction when their own picture reaches it. Before playback starts `hls.playingDate` is null: `at` is then left out and the reactions still go through.

To float reactions over your own video player (Video.js, hls.js, Shaka, Plyr, a YouTube iframe), see [Reactions over your own player](https://docs.justonair.com/chat#reactions-over-your-own-player): a copy-paste script that takes your player's element or a selector such as `'.video-wrapper'`.

## Q&A and polls (beta)

Turn them on per stream, then create a Q&A or a poll before or during the stream. Details: [Q&A and polls](https://docs.justonair.com/interactions).

```ts
await joa.streams.update(stream.id, { interactions: { enabled: true } });

const qna = await joa.interactions.create(stream.id, { type: 'qna', state: 'open' });
const poll = await joa.interactions.create(stream.id, {
  type: 'poll',
  prompt: 'Next topic?',
  options: ['Pricing', 'Roadmap'],       // or { id, label }
  results: 'live',                       // or 'on_close', 'hidden'
});
await joa.interactions.open(stream.id, poll.id);
await joa.interactions.close(stream.id, poll.id); // final count; sends interaction.closed
console.log((await joa.interactions.get(stream.id, poll.id)).tallies);

// Chat messages and questions on one feed, oldest first.
for await (const e of joa.room.watch(stream.id)) {
  if (e.type === 'question' && e.status === 'new') {
    console.log('Q:', e.nickname, e.text);
    await joa.interactions.updateQuestion(stream.id, e.interaction_id, e.id, 'picked');
  }
}
```

More: `joa.interactions.list / update / listQuestions / listResponses / listAllResponses`, and `joa.room.events` for one page with the room's live state.

Viewers ask and vote from the hosted player, or from your own UI with the public calls (no API key):

```ts
const session = await viewer.embed.session(streamId);
await viewer.embed.askQuestion(streamId, qnaId, { token: session.token, nickname: 'Ayşe', text: 'Will it be recorded?' });
await viewer.embed.answerPoll(streamId, pollId, { voter, option_ids: ['opt_2'] }); // voter: 22 random base64url characters, kept per stream
```

## Viewer tokens

Tell JustOnAir who your logged-in viewers are: their real name in chat with a check mark, bans that follow the person, moderators from your own staff, members-only streams and attendance. Make a viewer key in the dashboard, then sign a token on your server per viewer. Details: [Viewer tokens](https://docs.justonair.com/viewer-tokens).

```ts
import { signViewerToken } from 'justonair';

// Reads JOA_VIEWER_KEY_ID (vk_…) and JOA_VIEWER_KEY_SECRET (vks_…). Valid 10 minutes unless you pass expiresIn.
const vt = await signViewerToken({ sub: user.id, name: user.fullName, role: 'viewer', stream: streamId });
const src = `${stream.embed_url}#vt=${vt}`; // the hosted player opens a session with it

await joa.chat.ban(streamId, { viewer_id: user.id }); // on every device, even before they post
```

Members-only: with `player: { require_viewer_token: true }` the stream plays only for viewers with a token. Sign it with `expiresIn` set to the length of their access. In your own player, open the session with the token, play `session.playback.url`, and renew before `playback.expires_at`:

```ts
const session = await viewer.embed.session(streamId, { viewer_token: vt });
const { playback } = await viewer.embed.renewPlayback(streamId, session.token);
```

## Errors

Every error is a `JustOnAirError`. When the API answers with an error you get an `APIError` subclass with the API's stable `code`: program against the code, show the `message` to people.

```ts
import { RateLimitError, InsufficientCreditError } from 'justonair';

try {
  await joa.streams.create();
} catch (err) {
  if (err instanceof RateLimitError && err.code === 'limit_pending_streams') {
    // err.details: { limit: 2, current: 2 }
  } else if (err instanceof InsufficientCreditError) {
    // add credit
  } else throw err;
}
```

| Class | Status | Codes |
|---|---|---|
| `BadRequestError` | 400, 422 | `invalid_request`, `idempotency_key_reused` |
| `AuthenticationError` | 401 | `unauthorized` |
| `InsufficientCreditError` | 402 | `insufficient_credit` |
| `PermissionDeniedError` | 403 | `account_pending`, `tenant_suspended` |
| `NotFoundError` | 404 | `not_found` |
| `ConflictError` | 409 | `stream_not_pending`, `stream_ended`, `recording_not_ready` |
| `RateLimitError` | 429 | `limit_*`, `rate_limited` |
| `InternalServerError` | 5xx | `no_capacity`, … |
| `APIConnectionError` / `APITimeoutError` | — | no answer |

All codes: [Errors](https://docs.justonair.com/errors).

## Retries, timeouts, idempotency

- Network errors, 5xx (including `no_capacity`) and `rate_limited` are retried twice with backoff. Account limits (`limit_*`) are not: waiting a second doesn't lift them.
- `streams.create` sends an `Idempotency-Key` for you, so a retry never makes a second stream. Pass your own (`{ idempotencyKey }`) to keep that true across restarts of your process, for example your own order or event id.
- A POST without an idempotency key is never retried, unless repeating it is harmless (a playback token, a viewer session, a poll answer). A poll answer refused with `interactions_busy` is retried after the `Retry-After` the API sends.
- Every request times out after 30 s.

```ts
const joa = new JustOnAir({ maxRetries: 0, timeoutMs: 8_000 });
await joa.streams.create(params, { idempotencyKey: `event-${eventId}`, timeoutMs: 5_000, signal });
```

## Configuration

| Option | Default | |
|---|---|---|
| `apiKey` | `JOA_API_KEY` | Not needed for `embed` and `webhooks.verify`. |
| `webhookSecret` | `JOA_WEBHOOK_SECRET` | For `webhooks.verify`. |
| `baseUrl` | `JOA_BASE_URL`, then `https://api.justonair.com` | |
| `timeoutMs` | `30000` | Per attempt. |
| `maxRetries` | `2` | |
| `fetch` | global `fetch` | For tests or a proxy. |
| `defaultHeaders` | | Sent with every request. |

Keep API keys on your server. The SDK refuses to start with a key in a browser, where anyone could read it and spend your credit (`dangerouslyAllowBrowser: true` overrides that).

## Types

Every request and response is typed from the [OpenAPI spec](https://docs.justonair.com/openapi.json), and the types are exported:

```ts
import type { Stream, CreatedStream, WebhookEvent, Usage } from 'justonair';
```

## Links

[Docs](https://docs.justonair.com) · [API reference](https://docs.justonair.com/api-reference) · [Pricing](https://docs.justonair.com/pricing) · [For AI agents](https://docs.justonair.com/agents) · [Dashboard](https://app.justonair.com)

Security reports: security@justonair.com. Everything else: [issues](https://github.com/justonair/justonair-node/issues) or hello@justonair.com.

## License

MIT
