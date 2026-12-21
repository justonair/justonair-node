import { seg, type Core, type RequestOptions } from '../core.js';
import type { RoomEvent, RoomEvents, RoomEventsParams } from '../types.js';

export interface RoomWatchOptions extends RequestOptions {
  /** Start after this `updated_seq` (a previous answer's `next_after`). Default 0: from the start. */
  after?: number;
  /** Seconds between polls while nothing new arrives. Default 2. */
  intervalSeconds?: number;
}

/**
 * A stream's room: chat messages and Q&A questions on one sequence, plus the
 * room as it is now (chat state, reactions, open Q&As and polls with their
 * counts). One request every 2 s follows chat, Q&A and polls together.
 */
export class Room {
  constructor(private readonly core: Core) {}

  /**
   * Messages and questions new or changed after `after` (the previous
   * answer's `next_after`), in `updated_seq` order. A deleted message comes
   * again with `deleted_at`, a question again with its new `status`.
   */
  events(streamId: string, params: RoomEventsParams = {}, opts?: RequestOptions): Promise<RoomEvents> {
    return this.core.request({ method: 'GET', path: `/v1/streams/${seg(streamId)}/room/events`, query: params }, opts);
  }

  /**
   * Polls the events and yields each change, oldest first, until you `break`
   * or abort `opts.signal`. Check `type` (`message` or `question`):
   *
   * ```ts
   * for await (const e of joa.room.watch(id)) {
   *   if (e.type === 'question') console.log('Q:', e.text);
   * }
   * ```
   */
  async *watch(streamId: string, opts: RoomWatchOptions = {}): AsyncGenerator<RoomEvent> {
    const { after: start = 0, intervalSeconds = 2, ...requestOpts } = opts;
    let after = start;
    while (!requestOpts.signal?.aborted) {
      const page = await this.events(streamId, { after }, requestOpts);
      for (const e of page.items) yield e;
      after = page.next_after;
      if (!page.has_more) await sleep(intervalSeconds * 1000, requestOpts.signal);
    }
  }
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const t = setTimeout(done, ms);
    function done() {
      clearTimeout(t);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done, { once: true });
  });
}
