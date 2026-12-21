import { seg, type Core, type RequestOptions } from '../core.js';
import type {
  Channel,
  ChannelCreateParams,
  ChannelList,
  ChannelListParams,
  ChannelUpdateParams,
  CreatedChannel,
} from '../types.js';

/**
 * Channels: a stable player address and a key you save in the encoder once.
 * Each time the key connects, a new stream starts with the channel's
 * `defaults`; its streams are `joa.streams.list({ channel_id })`.
 */
export class Channels {
  constructor(private readonly core: Core) {}

  /**
   * Creates a channel. The answer holds `rtmp_url` + `stream_key`, `whip_url`
   * and `embed_url`. `stream_key` and `whip_url` are returned ONLY here and by
   * `replaceKey`: store them. Nothing is reserved until the key connects.
   */
  create(params: ChannelCreateParams = {}, opts?: RequestOptions): Promise<CreatedChannel> {
    return this.core.request({ method: 'POST', path: '/v1/channels', body: params }, opts);
  }

  /** `live_stream_id` is the channel's stream on air right now, or null. */
  get(id: string, opts?: RequestOptions): Promise<Channel> {
    return this.core.request({ method: 'GET', path: `/v1/channels/${seg(id)}` }, opts);
  }

  /** One page, newest first. Use `listAll` to walk every page. */
  list(params: ChannelListParams = {}, opts?: RequestOptions): Promise<ChannelList> {
    return this.core.request({ method: 'GET', path: '/v1/channels', query: params }, opts);
  }

  /** Every channel, newest first, fetching pages as you iterate: `for await (const c of joa.channels.listAll())`. */
  async *listAll(params: Omit<ChannelListParams, 'starting_after'> = {}, opts?: RequestOptions): AsyncGenerator<Channel> {
    let startingAfter: string | undefined;
    for (;;) {
      const page = await this.list({ ...params, starting_after: startingAfter }, opts);
      for (const c of page.data) yield c;
      const last = page.data[page.data.length - 1];
      if (!page.has_more || !last) return;
      startingAfter = last.id;
    }
  }

  /**
   * Name, `status` (`disabled` refuses the key; a stream on air keeps running),
   * `defaults` and `scheduled_at`. Applies from the next stream. In `defaults`,
   * a field you send replaces the stored one, null removes it, one you leave out stays.
   */
  update(id: string, params: ChannelUpdateParams, opts?: RequestOptions): Promise<Channel> {
    return this.core.request({ method: 'PATCH', path: `/v1/channels/${seg(id)}`, body: params }, opts);
  }

  /** The key stops working and a stream on air is ended. Past streams and their recordings stay. */
  delete(id: string, opts?: RequestOptions): Promise<Channel> {
    return this.core.request({ method: 'DELETE', path: `/v1/channels/${seg(id)}` }, opts);
  }

  /**
   * New `stream_key` and `whip_url`; the old ones stop working for new
   * connections at once. A stream on air keeps running, but if its publisher
   * drops it must come back with the new key.
   */
  replaceKey(id: string, opts?: RequestOptions): Promise<CreatedChannel> {
    return this.core.request({ method: 'POST', path: `/v1/channels/${seg(id)}/stream-key` }, opts);
  }
}
