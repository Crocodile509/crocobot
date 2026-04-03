export interface Message {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: number;
  sources?: { uri: string; title: string }[];
}

export interface ResearchSession {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
}
