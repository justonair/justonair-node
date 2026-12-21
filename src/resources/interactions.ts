import { seg, type Core, type RequestOptions } from '../core.js';
import type {
  Interaction,
  InteractionCreateParams,
  InteractionList,
  InteractionResponse,
  InteractionResponseList,
  InteractionUpdateParams,
  PollResponseListParams,
  Question,
  QuestionList,
  QuestionListParams,
  QuestionStatus,
} from '../types.js';

/**
 * Q&A and polls on your streams (beta). Turn them on with
 * `interactions: { enabled: true }` on `streams.create` or `streams.update`.
 * To follow chat and questions together, use `joa.room`.
 * See https://docs.justonair.com/interactions.
 */
export class Interactions {
  constructor(private readonly core: Core) {}

  /**
   * A Q&A (`type: 'qna'`) or a poll (`type: 'poll'`, with `prompt` and 2–6
   * `options`), before or during the stream. A draft unless you pass
   * `state: 'open'`; open it later with `open`. One Q&A and five interactions
   * in all can be open at once; 200 per stream.
   */
  create(streamId: string, params: InteractionCreateParams, opts?: RequestOptions): Promise<Interaction> {
    return this.core.request({ method: 'POST', path: `/v1/streams/${seg(streamId)}/interactions`, body: params }, opts);
  }

  /** Every Q&A and poll on the stream, newest first. */
  list(streamId: string, opts?: RequestOptions): Promise<InteractionList> {
    return this.core.request({ method: 'GET', path: `/v1/streams/${seg(streamId)}/interactions` }, opts);
  }

  /** With its question counts (Q&A) or its tally (poll) as of now. */
  get(streamId: string, interactionId: string, opts?: RequestOptions): Promise<Interaction> {
    return this.core.request(
      { method: 'GET', path: `/v1/streams/${seg(streamId)}/interactions/${seg(interactionId)}` },
      opts,
    );
  }

  /**
   * Open a draft (`state: 'open'`), close it for good (`state: 'closed'`), or
   * edit it: the other fields change only while it is a draft.
   */
  update(streamId: string, interactionId: string, params: InteractionUpdateParams, opts?: RequestOptions): Promise<Interaction> {
    return this.core.request(
      { method: 'PATCH', path: `/v1/streams/${seg(streamId)}/interactions/${seg(interactionId)}`, body: params },
      opts,
    );
  }

  /** Viewers see it from now on. */
  open(streamId: string, interactionId: string, opts?: RequestOptions): Promise<Interaction> {
    return this.update(streamId, interactionId, { state: 'open' }, opts);
  }

  /** Closes it for good: a poll's count is final then, and `interaction.closed` is sent. */
  close(streamId: string, interactionId: string, opts?: RequestOptions): Promise<Interaction> {
    return this.update(streamId, interactionId, { state: 'closed' }, opts);
  }

  /** A Q&A's questions after a cursor (`after`: the previous page's `next_after`), oldest first. */
  listQuestions(
    streamId: string,
    interactionId: string,
    params: QuestionListParams = {},
    opts?: RequestOptions,
  ): Promise<QuestionList> {
    return this.core.request(
      { method: 'GET', path: `/v1/streams/${seg(streamId)}/interactions/${seg(interactionId)}/questions`, query: params },
      opts,
    );
  }

  /** Pick, answer or dismiss a question (or put it back to `new`). Only you see the status. Also after the Q&A closed. */
  updateQuestion(
    streamId: string,
    interactionId: string,
    questionId: string,
    status: QuestionStatus,
    opts?: RequestOptions,
  ): Promise<Question> {
    return this.core.request(
      {
        method: 'PATCH',
        path: `/v1/streams/${seg(streamId)}/interactions/${seg(interactionId)}/questions/${seg(questionId)}`,
        body: { status },
      },
      opts,
    );
  }

  /** One page of a poll's answers, by voter. The tally is on the poll itself (`get`). */
  listResponses(
    streamId: string,
    interactionId: string,
    params: PollResponseListParams = {},
    opts?: RequestOptions,
  ): Promise<InteractionResponseList> {
    return this.core.request(
      { method: 'GET', path: `/v1/streams/${seg(streamId)}/interactions/${seg(interactionId)}/responses`, query: params },
      opts,
    );
  }

  /** Every answer to a poll, fetching pages as you iterate. */
  async *listAllResponses(
    streamId: string,
    interactionId: string,
    params: Omit<PollResponseListParams, 'after'> = {},
    opts?: RequestOptions,
  ): AsyncGenerator<InteractionResponse> {
    let after: string | undefined;
    for (;;) {
      const page = await this.listResponses(streamId, interactionId, { ...params, after }, opts);
      for (const r of page.data) yield r;
      if (!page.has_more || !page.next_after) return;
      after = page.next_after;
    }
  }
}
