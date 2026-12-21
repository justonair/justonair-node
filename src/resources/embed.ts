import { seg, type Core, type RequestOptions } from '../core.js';
import type {
  AnswerPollParams,
  AskedQuestion,
  AskQuestionParams,
  ChatMessage,
  ChatRead,
  Embed,
  MemberPlaybackRenewal,
  PollAnswer,
  ReactionCounts,
  ViewerPostParams,
  ViewerSession,
  ViewerSessionParams,
} from '../types.js';

export interface ReactOptions extends RequestOptions {
  /**
   * The second of video the viewer was watching when they reacted: Unix
   * seconds of the stream's `EXT-X-PROGRAM-DATE-TIME` (hls.js: `hls.playingDate`).
   * Other players then draw the reactions when their own picture reaches it.
   * Leave it out when you have no video clock; `undefined`, `null` or `NaN` are
   * not sent, so the reactions still go through.
   */
  at?: number | null;
}

const REQUEST_OPTION_KEYS = ['idempotencyKey', 'timeoutMs', 'maxRetries', 'signal', 'headers'];

export class EmbedResource {
  constructor(private readonly core: Core) {}

  /** The hosted player's public read: status and, while live, a signed URL. Needs no API key. */
  get(id: string, opts?: RequestOptions): Promise<Embed> {
    return this.core.request({ method: 'GET', path: `/v1/embed/${seg(id)}`, auth: false }, opts);
  }

  /**
   * A signed viewer session for chat, reactions, Q&A and polls (and viewer
   * beats). Once per browser and stream; keep it until `expires_at`. Pass
   * `{ viewer_token }` (a JWT your server signed for this viewer) for a session
   * that knows who the viewer is: their name in chat, bans by person, a
   * moderator role, members-only playback. Needs no API key.
   */
  session(id: string, params?: ViewerSessionParams, opts?: RequestOptions): Promise<ViewerSession>;
  /** @deprecated Pass the options third: `session(id, {}, opts)`. */
  session(id: string, opts?: RequestOptions): Promise<ViewerSession>;
  session(id: string, paramsOrOpts: ViewerSessionParams | RequestOptions = {}, opts?: RequestOptions): Promise<ViewerSession> {
    // Before 0.5.0 the second argument was the request options.
    const legacy = !('viewer_token' in paramsOrOpts) && Object.keys(paramsOrOpts).some((k) => REQUEST_OPTION_KEYS.includes(k));
    const params = legacy ? {} : (paramsOrOpts as ViewerSessionParams);
    const requestOpts = legacy ? (paramsOrOpts as RequestOptions) : opts;
    // An anonymous viewer sends no body.
    const body = params.viewer_token !== undefined ? params : undefined;
    return this.core.request(
      { method: 'POST', path: `/v1/embed/${seg(id)}/session`, body, auth: false, retrySafe: true },
      requestOpts,
    );
  }

  /**
   * Members-only streams: new signed playback URLs for a viewer-token session,
   * before the last ones reach `expires_at`. Refused once you removed the
   * viewer (a ban by `viewer_id`) or their token's `exp` passed. The hosted
   * player does this by itself. Needs no API key.
   */
  renewPlayback(id: string, token: string, opts?: RequestOptions): Promise<MemberPlaybackRenewal> {
    return this.core.request(
      { method: 'POST', path: `/v1/embed/${seg(id)}/playback`, body: { token }, auth: false, retrySafe: true },
      opts,
    );
  }

  /**
   * The public chat read (the same answer for every viewer for 2 s). In a
   * browser, read it through the CDN instead:
   * `https://play.joacdn.com/api/embed/{id}/chat`. Needs no API key.
   */
  chat(id: string, opts?: RequestOptions): Promise<ChatRead> {
    return this.core.request({ method: 'GET', path: `/v1/embed/${seg(id)}/chat`, auth: false }, opts);
  }

  /** Post as a viewer with a session token. Banned or filtered messages get the same answer (shadow). Needs no API key. */
  postMessage(id: string, params: ViewerPostParams, opts?: RequestOptions): Promise<ChatMessage> {
    return this.core.request({ method: 'POST', path: `/v1/embed/${seg(id)}/chat/messages`, body: params, auth: false }, opts);
  }

  /**
   * Send a batch of reactions (counts since the last batch, at most 10 each).
   * Send at most every `reaction_sampling.interval_seconds`, and only while
   * the session's `u` is below `reaction_sampling.rate`. Needs no API key.
   */
  async react(id: string, token: string, counts: ReactionCounts, opts: ReactOptions = {}): Promise<void> {
    const { at, ...requestOpts } = opts;
    const r = Object.entries(counts)
      .filter(([, n]) => typeof n === 'number' && n > 0)
      .map(([k, n]) => `${k}:${Math.min(Math.floor(n as number), 10)}`)
      .join(',');
    if (!r) return;
    // An invalid `at` makes the API refuse the whole batch: send it only when it is a real time.
    const query = { t: token, r, at: typeof at === 'number' && Number.isFinite(at) && at > 0 ? Math.floor(at) : undefined };
    await this.core.request({ method: 'POST', path: `/v1/embed/${seg(id)}/chat/reactions`, query, auth: false }, requestOpts);
  }

  /**
   * Ask a question in an open Q&A with a session token: 1–300 characters, no
   * links. One every 20 s, 20 per viewer per stream. A banned viewer, or a
   * question caught by the word filter, gets the same answer (shadow).
   * Needs no API key.
   */
  askQuestion(id: string, interactionId: string, params: AskQuestionParams, opts?: RequestOptions): Promise<AskedQuestion> {
    return this.core.request(
      { method: 'POST', path: `/v1/embed/${seg(id)}/interactions/${seg(interactionId)}/questions`, body: params, auth: false },
      opts,
    );
  }

  /**
   * Answer an open poll: `option_ids` holds one option id. Sending another
   * option changes the answer. A viewer-token session votes as that viewer
   * (pass `token`); anyone else passes `voter`, 22 random base64url characters
   * made once per stream and kept by the browser. Members-only streams take
   * only viewer-token sessions. `interactions_busy` is retried after the
   * time the API asks for. Needs no API key.
   */
  answerPoll(id: string, interactionId: string, params: AnswerPollParams, opts?: RequestOptions): Promise<PollAnswer> {
    return this.core.request(
      {
        method: 'POST',
        path: `/v1/embed/${seg(id)}/interactions/${seg(interactionId)}/responses`,
        body: params,
        auth: false,
        retrySafe: true,
      },
      opts,
    );
  }

  /** The iframe snippet for a stream's `embed_url`. */
  iframe(embedUrl: string, opts: { title?: string } = {}): string {
    const title = (opts.title ?? 'Live stream').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const src = embedUrl.replace(/"/g, '%22');
    return `<iframe src="${src}" title="${title}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen style="aspect-ratio:16/9;width:100%;border:0"></iframe>`;
  }
}
