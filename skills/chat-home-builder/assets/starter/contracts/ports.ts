// 参考类型，不是已接通的服务。认证上下文在服务端获得。
export type MessageKind = 'text' | 'voice' | 'image' | 'sticker' | 'file' | 'system';
export type TurnStatus = 'accepted' | 'processing' | 'replying' | 'completed' | 'failed' | 'cancelled' | 'expired';
export type ChatPortErrorCode = 'INVALID_INPUT' | 'INPUT_CONFLICT' | 'UNAUTHORIZED' | 'FORBIDDEN' | 'NOT_FOUND' | 'ASSET_EXPIRED' | 'TEMPORARY_UNAVAILABLE';
export interface ChatPortError extends Error { code: ChatPortErrorCode; retryable: boolean; }
export type InputPart =
  | { kind: 'text'; text: string; createdOrder: number }
  | { kind: 'voice' | 'image' | 'sticker' | 'file'; assetId: string; createdOrder: number };
export interface Message {
  id: string; conversationId: string; serverSeq: number; turnId: string; partIndex: number;
  role: 'user' | 'agent' | 'system'; kind: MessageKind;
  payload: {
    text?: string; assetId?: string; durationMs?: number; mime?: string;
    transcript?: { status: 'pending' | 'ready' | 'failed'; text?: string };
  };
}
export interface AcceptedInput {
  conversationId: string; clientInputId: string; turnId: string;
  status: 'accepted'; messages: Message[];
}
export interface MessagePage {
  items: Message[]; hasMore: boolean; nextBeforeSeq: number | null;
}
export interface ChatDataPort {
  acceptInput(input: { conversationId: string; clientInputId: string; parts: InputPart[] }): Promise<AcceptedInput>;
  getInputStatus(conversationId: string, clientInputId: string): Promise<
    | { state: 'not-found' }
    | { state: 'accepted'; result: AcceptedInput }
  >;
  pageMessages(conversationId: string, beforeSeq: number | null, limit: number): Promise<MessagePage>;
  readAfter(conversationId: string, afterSeq: number, limit: number): Promise<{ items: Message[]; hasMore: boolean }>;
  getTurn(conversationId: string, turnId: string): Promise<{
    status: TurnStatus; revision: number; finalPartCount: number | null;
  }>;
}
export interface MediaPort {
  getAuthorizedAsset(assetId: string): Promise<Blob>;
}
// HTTP/WS 路由、身份认证与 Agent 框架适配由自己的工程提供。
