/**
 * Friendly names for the API's shapes. Everything here comes from the OpenAPI
 * spec (src/generated/openapi.ts, `npm run generate`), so the SDK cannot drift
 * from the API it talks to.
 */
import type { components, operations } from './generated/openapi.js';

type Schemas = components['schemas'];

export type Stream = Schemas['Stream'];
/** A stream plus its secrets (`stream_key`, `whip_url`). Only returned by create and key replacement. */
export type CreatedStream = Schemas['CreatedStream'];
export type StreamList = Schemas['StreamList'];
export type StreamStatus = Stream['status'];
export type StreamProfile = Stream['profile'];
export type PlayerSettings = Schemas['PlayerSettings'];
export type ThumbnailSettings = Schemas['ThumbnailSettings'];
export type Thumbnail = Schemas['Thumbnail'];
export type ChatSettings = Schemas['ChatSettings'];
export type ChatState = Schemas['ChatState'];
export type ViewerSession = Schemas['ViewerSession'];
export type ChatMessage = Schemas['ChatMessage'];
export type ChatRead = Schemas['ChatRead'];
export type ChatOwnerMessage = Schemas['ChatOwnerMessage'];
export type ChatFeed = Schemas['ChatFeed'];
export type ChatBan = Schemas['ChatBan'];
export type ChatBanList = Schemas['ChatBanList'];
export type ChatWords = Schemas['ChatWords'];
export type ChatModerator = Schemas['ChatModerator'];
export type ChatModeratorList = Schemas['ChatModeratorList'];
/** The reaction emoji: ❤️ 👏 😂 🔥 🎉 😮. */
export type Reaction = 'heart' | 'clap' | 'laugh' | 'fire' | 'party' | 'wow';
export type ReactionCounts = Partial<Record<Reaction, number>>;
export type Ingest = NonNullable<Schemas['Ingest']>;
export type Recording = NonNullable<Schemas['Recording']>;
export type RecordingStatus = Recording['status'];
export type StreamCost = Schemas['Cost'];
export type Viewers = Schemas['Viewers'];
export type ViewerSeries = Schemas['ViewerSeries'];
export type PlaybackToken = Schemas['PlaybackToken'];
export type RecordingDownload = Schemas['RecordingDownload'];
export type Embed = Schemas['Embed'];
export type EmbedStatus = Embed['status'];
export type Usage = Schemas['Usage'];
export type UsageDay = Usage['days'][number];
export type NotificationSettings = Schemas['NotificationSettings'];
export type WebhookEndpoint = Schemas['WebhookEndpoint'];
export type WebhookEndpointList = Schemas['WebhookEndpointList'];
export type WebhookDelivery = Schemas['WebhookDelivery'];
export type WebhookDeliveryList = Schemas['WebhookDeliveryList'];
export type WebhookEvent = Schemas['WebhookEvent'];
export type WebhookEventType = WebhookEvent['type'];
export type ApiErrorBody = Schemas['Error'];
export type Channel = Schemas['Channel'];
/** A channel plus its key (`stream_key`, `whip_url`). Only returned by create and key replacement. */
export type CreatedChannel = Schemas['CreatedChannel'];
export type ChannelList = Schemas['ChannelList'];
export type ChannelStatus = Channel['status'];
export type ChannelDefaults = Schemas['ChannelDefaults'];
export type InteractionSettings = Schemas['InteractionSettings'];
export type Interaction = Schemas['Interaction'];
export type InteractionList = Schemas['InteractionList'];
export type InteractionType = Interaction['type'];
export type InteractionState = Interaction['state'];
export type PollOption = Schemas['PollOption'];
export type PublicInteraction = Schemas['PublicInteraction'];
export type Question = Schemas['Question'];
export type QuestionList = Schemas['QuestionList'];
export type QuestionStatus = Question['status'];
export type AskedQuestion = Schemas['AskedQuestion'];
export type PollAnswer = Schemas['PollAnswer'];
export type InteractionResponse = Schemas['InteractionResponse'];
export type InteractionResponseList = Schemas['InteractionResponseList'];
/**
 * One new or changed chat message (`type: 'message'`, the fields of a chat
 * feed message) or Q&A question (`type: 'question'`) in the room events.
 */
export type RoomEvent =
  | ({ type: 'message'; updated_seq: number } & ChatOwnerMessage)
  | ({ type: 'question' } & Question);
/** The room events, with `items` typed by `type`. */
export type RoomEvents = Omit<Schemas['RoomEvents'], 'items'> & { items: RoomEvent[] };
export type Attendance = Schemas['Attendance'];
export type AttendanceList = Schemas['AttendanceList'];
export type MemberPlayback = Schemas['MemberPlayback'];
export type MemberPlaybackRenewal = Schemas['MemberPlaybackRenewal'];

type JsonBody<Op> = Op extends { requestBody?: { content: { 'application/json': infer B } } } ? B : never;
type Query<Op> = Op extends { parameters: { query?: infer Q } } ? NonNullable<Q> : never;

export type StreamCreateParams = Schemas['CreateStreamRequest'];
export type StreamUpdateParams = Schemas['UpdateStreamRequest'];
export type StreamListParams = Query<operations['listStreams']>;
export type PlaybackTokenParams = NonNullable<JsonBody<operations['createPlaybackToken']>>;
export type RecordingDownloadParams = NonNullable<JsonBody<operations['downloadRecording']>>;
export type UsageParams = Query<operations['getUsage']>;
export type NotificationSettingsUpdateParams = JsonBody<operations['updateNotificationSettings']>;
export type WebhookEndpointCreateParams = JsonBody<operations['createWebhookEndpoint']>;
export type WebhookEndpointUpdateParams = JsonBody<operations['updateWebhookEndpoint']>;
export type WebhookDeliveryListParams = Query<operations['listWebhookDeliveries']>;
export type ChatFeedParams = Query<operations['getChatFeed']>;
export type ChatPostParams = JsonBody<operations['postChatAsOwner']>;
export type ChatStateParams = JsonBody<operations['updateChatState']>;
export type ChatBanParams = JsonBody<operations['banChatViewer']>;
export type ChatModeratorParams = JsonBody<operations['createChatModerator']>;
export type ViewerPostParams = JsonBody<operations['postChatMessage']>;
export type ViewerSessionParams = NonNullable<JsonBody<operations['createViewerSession']>>;
export type ChannelCreateParams = Schemas['CreateChannelRequest'];
export type ChannelUpdateParams = Schemas['UpdateChannelRequest'];
export type ChannelListParams = Query<operations['listChannels']>;
export type AttendanceListParams = Query<operations['listAttendance']>;
export type InteractionCreateParams = JsonBody<operations['createInteraction']>;
export type InteractionUpdateParams = JsonBody<operations['updateInteraction']>;
export type QuestionListParams = Query<operations['listQuestions']>;
export type PollResponseListParams = Query<operations['listPollResponses']>;
export type RoomEventsParams = Query<operations['getRoomEvents']>;
export type AskQuestionParams = JsonBody<operations['askQuestion']>;
export type AnswerPollParams = JsonBody<operations['answerPoll']>;
