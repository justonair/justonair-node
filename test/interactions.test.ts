import { describe, expect, it } from 'vitest';
import JustOnAir, { RateLimitError } from '../src/index.js';
import { apiError, json, mockFetch } from './helpers.js';

const KEY = 'joa_live_test';
const ID = 'str_e1bzk3dxw9z9allei6n7';
const IXN = 'ixn_k2m9x0q4b7c1d8e3a9f5';

const poll = (over: Record<string, unknown> = {}) => ({
  object: 'interaction',
  id: IXN,
  stream_id: ID,
  type: 'poll',
  state: 'draft',
  prompt: 'Next topic?',
  options: [
    { id: 'opt_1', label: 'Pricing' },
    { id: 'opt_2', label: 'Roadmap' },
  ],
  results: 'live',
  closes_at: null,
  opened_at: null,
  closed_at: null,
  close_reason: null,
  created_at: '2026-12-01T12:00:00.000Z',
  questions: null,
  tallies: { opt_1: 0, opt_2: 0 },
  response_count: 0,
  ...over,
});

const question = (seq: number, over: Record<string, unknown> = {}) => ({
  object: 'question',
  id: `qst_${seq}`,
  interaction_id: IXN,
  seq,
  updated_seq: seq,
  text: `question ${seq}`,
  nickname: 'Ayşe',
  status: 'new',
  status_changed_at: null,
  session_id: 'vsn_x',
  viewer_id: null,
  verified: false,
  fingerprint: 'a3f9c1',
  network: '85.105.12.0/24',
  country: 'TR',
  asn: 'Turk Telekom',
  filtered: false,
  shadow: false,
  created_at: '2026-12-01T12:00:00.000Z',
  ...over,
});

describe('interactions (owner)', () => {
  it('create, list, get, open, close, update: the right method, path and body', async () => {
    const { fetch, calls } = mockFetch(
      json(201, poll()),
      json(200, { object: 'list', data: [poll()], has_more: false }),
      json(200, poll()),
      json(200, poll({ state: 'open' })),
      json(200, poll({ state: 'closed', close_reason: 'owner' })),
      json(200, poll({ prompt: 'Next?' })),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    await joa.interactions.create(ID, { type: 'poll', prompt: 'Next topic?', options: ['Pricing', 'Roadmap'] });
    expect((await joa.interactions.list(ID)).data).toHaveLength(1);
    await joa.interactions.get(ID, IXN);
    expect((await joa.interactions.open(ID, IXN)).state).toBe('open');
    expect((await joa.interactions.close(ID, IXN)).close_reason).toBe('owner');
    await joa.interactions.update(ID, IXN, { prompt: 'Next?' });
    const base = `/v1/streams/${ID}/interactions`;
    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      `POST ${base}`,
      `GET ${base}`,
      `GET ${base}/${IXN}`,
      `PATCH ${base}/${IXN}`,
      `PATCH ${base}/${IXN}`,
      `PATCH ${base}/${IXN}`,
    ]);
    expect(calls.map((c) => c.body)).toEqual([
      { type: 'poll', prompt: 'Next topic?', options: ['Pricing', 'Roadmap'] },
      undefined,
      undefined,
      { state: 'open' },
      { state: 'closed' },
      { prompt: 'Next?' },
    ]);
  });

  it('questions: list with a cursor and status, then mark one answered', async () => {
    const { fetch, calls } = mockFetch(
      json(200, { object: 'list', data: [question(3)], next_after: 3, has_more: false }),
      json(200, question(3, { status: 'answered', updated_seq: 9 })),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const page = await joa.interactions.listQuestions(ID, IXN, { after: 2, status: 'new' });
    expect(page.data[0]!.fingerprint).toBe('a3f9c1');
    expect((await joa.interactions.updateQuestion(ID, IXN, 'qst_3', 'answered')).status).toBe('answered');
    expect(calls[0]!.url.toString()).toBe(`https://api.justonair.com/v1/streams/${ID}/interactions/${IXN}/questions?after=2&status=new`);
    expect(`${calls[1]!.method} ${calls[1]!.url.pathname}`).toBe(`PATCH /v1/streams/${ID}/interactions/${IXN}/questions/qst_3`);
    expect(calls[1]!.body).toEqual({ status: 'answered' });
  });

  it('listAllResponses walks every page by next_after', async () => {
    const answer = (voter: string) => ({ object: 'interaction_response', interaction_id: IXN, voter, viewer_id: null, option_ids: ['opt_1'], shadow: false, fingerprint: null, created_at: '2026-12-01T12:00:00.000Z', updated_at: '2026-12-01T12:00:00.000Z' });
    const { fetch, calls } = mockFetch(
      json(200, { object: 'list', data: [answer('b:1'), answer('b:2')], next_after: 'b:2', has_more: true }),
      json(200, { object: 'list', data: [answer('b:3')], next_after: null, has_more: false }),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const voters: string[] = [];
    for await (const r of joa.interactions.listAllResponses(ID, IXN, { limit: 2 })) voters.push(r.voter);
    expect(voters).toEqual(['b:1', 'b:2', 'b:3']);
    expect(calls.map((c) => c.url.search)).toEqual(['?limit=2', '?limit=2&after=b%3A2']);
  });
});

describe('room', () => {
  const room = { chat_state: 'open', window: 'open', interactions_enabled: true, slow_mode_seconds: 0, effective_slow_mode_seconds: 0, slow_mode_auto: false, paused: false, pinned_message_id: null, cleared_at: null, moderation_group: null, busy: false, reactions: {}, totals: {}, interactions: [] };
  const events = (items: unknown[], nextAfter: number, hasMore = false) => ({ object: 'room_events', stream_id: ID, room, items, next_after: nextAfter, has_more: hasMore });
  const msg = (seq: number) => ({ type: 'message', updated_seq: seq, id: `msg_${seq}`, seq, nickname: 'Mert', text: 'hi' });

  it('events: GET with the cursor', async () => {
    const { fetch, calls } = mockFetch(json(200, events([msg(1)], 1)));
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const page = await joa.room.events(ID, { after: 0, limit: 50 });
    expect(page.items[0]!.type).toBe('message');
    expect(calls[0]!.url.toString()).toBe(`https://api.justonair.com/v1/streams/${ID}/room/events?after=0&limit=50`);
  });

  it('watch: yields messages and questions once, in order, following next_after', async () => {
    const { fetch, calls } = mockFetch(
      json(200, events([msg(1), { type: 'question', ...question(2) }], 2, true)),
      json(200, events([], 2)),
      json(200, events([{ type: 'question', ...question(2, { status: 'picked', updated_seq: 3 }) }], 3)),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const seen: string[] = [];
    for await (const e of joa.room.watch(ID, { intervalSeconds: 0 })) {
      seen.push(e.type === 'question' ? `${e.id}:${e.status}` : e.id);
      if (e.updated_seq === 3) break;
    }
    expect(seen).toEqual(['msg_1', 'qst_2:new', 'qst_2:picked']);
    expect(calls.map((c) => c.url.searchParams.get('after'))).toEqual(['0', '2', '2']);
  });

  it('watch: stops when the signal aborts', async () => {
    const ctl = new AbortController();
    const { fetch } = mockFetch(json(200, events([msg(1)], 1)));
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    let n = 0;
    for await (const _ of joa.room.watch(ID, { signal: ctl.signal, intervalSeconds: 60 })) {
      n++;
      ctl.abort();
    }
    expect(n).toBe(1);
  });
});

describe('attendance', () => {
  const row = (viewer: string) => ({ object: 'attendance', viewer_id: viewer, name: null, watch_seconds: 600, replay_seconds: 0, first_seen_at: '2026-12-01T12:00:00.000Z', last_seen_at: '2026-12-01T12:10:00.000Z' });

  it('attendanceAll walks every page by next_after', async () => {
    const { fetch, calls } = mockFetch(
      json(200, { object: 'list', data: [row('u1'), row('u2')], has_more: true, next_after: 'u2', total: 3 }),
      json(200, { object: 'list', data: [row('u3')], has_more: false, next_after: null, total: 3 }),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const ids: string[] = [];
    for await (const a of joa.streams.attendanceAll(ID, { limit: 2 })) ids.push(a.viewer_id);
    expect(ids).toEqual(['u1', 'u2', 'u3']);
    expect(calls.map((c) => `${c.url.pathname}${c.url.search}`)).toEqual([
      `/v1/streams/${ID}/attendance?limit=2`,
      `/v1/streams/${ID}/attendance?limit=2&after=u2`,
    ]);
  });
});

describe('embed: viewer tokens, Q&A and polls (no key)', () => {
  const session = { object: 'viewer_session', token: 'vs1.x', session_id: 'vsn_x', u: 0.42, expires_at: '2026-12-02T12:00:00.000Z' };

  it('session: no body when anonymous, viewer_token when given, old (id, opts) still works', async () => {
    const { fetch, calls } = mockFetch(json(201, session), json(201, session), json(201, session));
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await joa.embed.session(ID);
    await joa.embed.session(ID, { viewer_token: 'eyJ.x.y' });
    await joa.embed.session(ID, { headers: { 'x-trace': '1' } });
    expect(calls.map((c) => c.body)).toEqual([undefined, { viewer_token: 'eyJ.x.y' }, undefined]);
    expect(calls[2]!.headers['x-trace']).toBe('1');
    for (const c of calls) expect(c.headers.authorization).toBeUndefined();
  });

  it('renewPlayback, askQuestion, answerPoll: the right path and body, no key', async () => {
    const { fetch, calls } = mockFetch(
      json(200, { object: 'member_playback', playback: { url: 'https://live.joacdn.com/x/master.m3u8', replay_url: null, expires_at: '2026-12-01T12:05:00.000Z' } }),
      json(201, { object: 'question', id: 'qst_1', interaction_id: IXN, text: 'When?', created_at: '2026-12-01T12:00:00.000Z' }),
      json(200, { object: 'interaction_response', interaction_id: IXN, option_ids: ['opt_2'] }),
    );
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    expect((await joa.embed.renewPlayback(ID, 'vs1.x')).playback?.url).toContain('master.m3u8');
    await joa.embed.askQuestion(ID, IXN, { token: 'vs1.x', nickname: 'Ayşe', text: 'When?' });
    expect((await joa.embed.answerPoll(ID, IXN, { voter: 'AAAAAAAAAAAAAAAAAAAAAA', option_ids: ['opt_2'] })).option_ids).toEqual(['opt_2']);
    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      `POST /v1/embed/${ID}/playback`,
      `POST /v1/embed/${ID}/interactions/${IXN}/questions`,
      `POST /v1/embed/${ID}/interactions/${IXN}/responses`,
    ]);
    expect(calls.map((c) => c.body)).toEqual([
      { token: 'vs1.x' },
      { token: 'vs1.x', nickname: 'Ayşe', text: 'When?' },
      { voter: 'AAAAAAAAAAAAAAAAAAAAAA', option_ids: ['opt_2'] },
    ]);
    for (const c of calls) expect(c.headers.authorization).toBeUndefined();
  });

  it('answerPoll retries interactions_busy after Retry-After', async () => {
    const { fetch, calls } = mockFetch(
      apiError(429, 'interactions_busy', 'Busy', { retry_after_seconds: 0 }, { 'retry-after': '0' }),
      json(200, { object: 'interaction_response', interaction_id: IXN, option_ids: ['opt_1'] }),
    );
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await joa.embed.answerPoll(ID, IXN, { token: 'vs1.x', option_ids: ['opt_1'] });
    expect(calls).toHaveLength(2);
  });

  it('answerPoll retries interactions_busy from details.retry_after_seconds when Retry-After is hidden (browsers, CORS)', async () => {
    const { fetch, calls } = mockFetch(
      apiError(429, 'interactions_busy', 'Busy', { retry_after_seconds: 0 }),
      json(200, { object: 'interaction_response', interaction_id: IXN, option_ids: ['opt_1'] }),
    );
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await joa.embed.answerPoll(ID, IXN, { token: 'vs1.x', option_ids: ['opt_1'] });
    expect(calls).toHaveLength(2);
  });

  it('answerPoll does not retry interactions_busy without a time to come back', async () => {
    const { fetch, calls } = mockFetch(apiError(429, 'interactions_busy', 'This stream takes no more of these.'));
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await expect(joa.embed.answerPoll(ID, IXN, { voter: 'AAAAAAAAAAAAAAAAAAAAAA', option_ids: ['opt_1'] })).rejects.toBeInstanceOf(RateLimitError);
    expect(calls).toHaveLength(1);
  });

  it('askQuestion does not retry: question_rate_limited is a RateLimitError', async () => {
    const { fetch, calls } = mockFetch(apiError(429, 'question_rate_limited', 'Wait', { retry_after_seconds: 12 }, { 'retry-after': '12' }));
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    const err = await joa.embed.askQuestion(ID, IXN, { token: 'vs1.x', text: 'again' }).catch((e) => e);
    expect(err).toBeInstanceOf(RateLimitError);
    expect(err.code).toBe('question_rate_limited');
    expect(calls).toHaveLength(1);
  });

  it('react sends the video clock as at, whole seconds', async () => {
    const { fetch, calls } = mockFetch(new Response(null, { status: 204 }), new Response(null, { status: 204 }));
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await joa.embed.react(ID, 'vs1.x', { heart: 2 }, { at: 1764590400.7 });
    await joa.embed.react(ID, 'vs1.x', { clap: 1 });
    expect(calls[0]!.url.searchParams.get('at')).toBe('1764590400');
    expect(calls[1]!.url.searchParams.has('at')).toBe(false);
  });

  it('react leaves out an at that is not a real time, and still sends the batch', async () => {
    const { fetch, calls } = mockFetch(new Response(null, { status: 204 }), new Response(null, { status: 204 }), new Response(null, { status: 204 }));
    const joa = new JustOnAir({ apiKey: undefined, fetch });
    await joa.embed.react(ID, 'vs1.x', { heart: 1 }, { at: Number.NaN });
    await joa.embed.react(ID, 'vs1.x', { heart: 1 }, { at: null });
    await joa.embed.react(ID, 'vs1.x', { heart: 1 }, { at: Infinity });
    expect(calls).toHaveLength(3);
    for (const c of calls) {
      expect(c.url.searchParams.has('at')).toBe(false);
      expect(c.url.searchParams.get('r')).toBe('heart:1');
    }
  });
});
