/**
 * Chat Types
 */

export interface ChatMessage {
	id: string;
	role: "user" | "assistant";
	content: string;
	timestamp: number;
	sources?: SourceChunk[];
}

export interface SourceChunk {
	text: string;
	score: number;
	/** Original filename from indexed document (Qdrant payload). */
	fileName?: string;
	/** Full path / alternate id when it differs from fileName (e.g. ingest source vs display name). */
	sourceDetail?: string;
}

export interface AskRequest {
	question: string;
	/**
	 * Optional short chat history used to improve retrieval for follow-up questions.
	 * Keep this minimal to reduce latency/cost.
	 */
	history?: Array<{
		role: "user" | "assistant";
		content: string;
	}>;

	/**
	 * Lightweight user memory for non-document facts gathered during chat.
	 * Stored client-side (sessionStorage) and cleared on "New chat".
	 */
	memory?: {
		userName?: string;
		lastUserQuestion?: string;
		lastAssistantAnswer?: string;
		recentTopic?: string;
	};
}

export interface AskResponseSuccess {
	success: true;
	answer: string;
	sources?: SourceChunk[];
}

export interface AskResponseError {
	success: false;
	error: string;
}

export type AskResponse = AskResponseSuccess | AskResponseError;

export interface EmbeddingRequest {
	question: string;
}

export interface QdrantSearchResult {
	score: number;
	payload?: {
		text?: string;
		file_name?: string;
		[key: string]: unknown;
	};
}

/**
 * Document Upload Types
 */

export interface UploadRequest {
	fileName: string;
	fileContent: Buffer;
}

export interface UploadResponseSuccess {
	success: true;
	message: string;
	chunksProcessed: number;
	fileName: string;
}

export interface UploadResponseError {
	success: false;
	error: string;
}

export type UploadResponse = UploadResponseSuccess | UploadResponseError;

export interface DocumentChunk {
	id: string;
	text: string;
	fileName: string;
	vector: number[];
}

export interface DocumentSummary {
	fileName: string;
	chunkCount: number;
	uploadedAt?: string;
}

export interface DocumentsResponseSuccess {
	success: true;
	documents: DocumentSummary[];
	totalDocuments: number;
	totalChunks: number;
}

export interface DocumentsResponseError {
	success: false;
	error: string;
}

export type DocumentsResponse = DocumentsResponseSuccess | DocumentsResponseError;
