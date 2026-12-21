import { describe, expect, it } from 'vitest';
import JustOnAir from '../src/index.js';
import { json, mockFetch } from './helpers.js';

const KEY = 'joa_live_test';
const CH = 'chn_7q2m4b8c1d5e6f3k9x0a';

const channel = (over: Record<string, unknown> = {}) => ({
  id: CH,
  object: 'channel',
  name: 'Weekly show',
  status: 'active',
  profile: 'abr_basic',
  rtmp_url: 'rtmp://ingest-1.justonair.com:1935/abr-basic',
  embed_url: `https://play.joacdn.com/${CH}`,
  live_stream_id: null,
  scheduled_at: null,
  defaults: {},
  stream_key_rotated_at: null,
  created_at: '2026-12-01T12:00:00.000Z',
  updated_at: '2026-12-01T12:00:00.000Z',
  deleted_at: null,
  ...over,
});

describe('channels', () => {
  it('create, get, update, delete, replaceKey hit the right routes', async () => {
    const { fetch, calls } = mockFetch(
      json(201, { ...channel(), stream_key: 'sk_1', whip_url: 'https://ingest-1.justonair.com/whip/x' }),
      json(200, channel({ live_stream_id: 'str_e1bzk3dxw9z9allei6n7' })),
      json(200, channel({ status: 'disabled' })),
      json(200, channel({ deleted_at: '2026-12-02T12:00:00.000Z' })),
      json(200, { ...channel(), stream_key: 'sk_2', whip_url: 'https://ingest-1.justonair.com/whip/y' }),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const created = await joa.channels.create({ name: 'Weekly show', defaults: { replay: true, chat: { enabled: true } } });
    expect(created.stream_key).toBe('sk_1');
    expect((await joa.channels.get(CH)).live_stream_id).toBe('str_e1bzk3dxw9z9allei6n7');
    expect((await joa.channels.update(CH, { status: 'disabled' })).status).toBe('disabled');
    expect((await joa.channels.delete(CH)).deleted_at).not.toBeNull();
    expect((await joa.channels.replaceKey(CH)).stream_key).toBe('sk_2');
    expect(calls.map((c) => `${c.method} ${c.url.pathname}`)).toEqual([
      'POST /v1/channels',
      `GET /v1/channels/${CH}`,
      `PATCH /v1/channels/${CH}`,
      `DELETE /v1/channels/${CH}`,
      `POST /v1/channels/${CH}/stream-key`,
    ]);
    expect(calls[0]!.body).toEqual({ name: 'Weekly show', defaults: { replay: true, chat: { enabled: true } } });
    expect(calls[2]!.body).toEqual({ status: 'disabled' });
    for (const c of calls) expect(c.headers.authorization).toBe(`Bearer ${KEY}`);
  });

  it('create is not retried: it has no Idempotency-Key', async () => {
    const { fetch, calls } = mockFetch(json(503, { error: { code: 'no_capacity', message: 'x' } }, { 'retry-after': '0' }));
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    await expect(joa.channels.create({ name: 'x' })).rejects.toThrow();
    expect(calls).toHaveLength(1);
    expect(calls[0]!.headers['idempotency-key']).toBeUndefined();
  });

  it('listAll walks every page by starting_after', async () => {
    const { fetch, calls } = mockFetch(
      json(200, { object: 'list', data: [channel({ id: 'chn_a' }), channel({ id: 'chn_b' })], has_more: true }),
      json(200, { object: 'list', data: [channel({ id: 'chn_c' })], has_more: false }),
    );
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    const ids: string[] = [];
    for await (const c of joa.channels.listAll({ limit: 2 })) ids.push(c.id);
    expect(ids).toEqual(['chn_a', 'chn_b', 'chn_c']);
    expect(calls.map((c) => c.url.search)).toEqual(['?limit=2', '?limit=2&starting_after=chn_b']);
  });

  it("streams.list filters by channel_id", async () => {
    const { fetch, calls } = mockFetch(json(200, { object: 'list', data: [], has_more: false }));
    const joa = new JustOnAir({ apiKey: KEY, fetch });
    await joa.streams.list({ channel_id: CH });
    expect(calls[0]!.url.search).toBe(`?channel_id=${CH}`);
  });
});
