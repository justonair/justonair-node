import { Core, type ClientOptions } from './core.js';
import { Account, UsageResource } from './resources/account.js';
import { Channels } from './resources/channels.js';
import { Chat } from './resources/chat.js';
import { EmbedResource } from './resources/embed.js';
import { Interactions } from './resources/interactions.js';
import { Recordings } from './resources/recordings.js';
import { Room } from './resources/room.js';
import { Streams } from './resources/streams.js';
import { Webhooks } from './resources/webhooks.js';

/**
 * The JustOnAir API client.
 *
 * ```ts
 * import JustOnAir from 'justonair';
 * const joa = new JustOnAir(); // reads JOA_API_KEY
 * const stream = await joa.streams.create({ name: 'Town hall' });
 * ```
 */
export class JustOnAir {
  readonly streams: Streams;
  /** A stable player address and a key saved in the encoder once; each connect starts a stream. */
  readonly channels: Channels;
  readonly recordings: Recordings;
  readonly webhooks: Webhooks;
  readonly usage: UsageResource;
  readonly account: Account;
  readonly embed: EmbedResource;
  /** Viewer chat and reactions on your streams (beta). */
  readonly chat: Chat;
  /** Q&A and polls on your streams (beta). */
  readonly interactions: Interactions;
  /** Chat messages and Q&A questions on one feed, with the room's live state. */
  readonly room: Room;

  constructor(opts: ClientOptions = {}) {
    const core = new Core(opts);
    this.streams = new Streams(core);
    this.channels = new Channels(core);
    this.recordings = new Recordings(core);
    this.webhooks = new Webhooks(core);
    this.usage = new UsageResource(core);
    this.account = new Account(core);
    this.embed = new EmbedResource(core);
    this.chat = new Chat(core);
    this.interactions = new Interactions(core);
    this.room = new Room(core);
  }
}
