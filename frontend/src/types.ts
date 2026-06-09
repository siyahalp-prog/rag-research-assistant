export interface Source {
  document_name: string;
  page: number;
  chunk: string;
}

export interface QueryResponse {
  answer: string;
  sources: Source[];
}

export interface DocumentInfo {
  id: string;
  name: string;
  chunk_count: number;
}

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: Source[];
}
