import { useState, useEffect, useRef } from 'react';
import { 
  Search, 
  Plus, 
  MessageSquare, 
  History, 
  Settings, 
  Send, 
  Loader2, 
  Globe, 
  BookOpen, 
  Trash2,
  ExternalLink,
  ChevronRight,
  Menu,
  X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { GoogleGenAI } from "@google/genai";
import { cn } from './lib/utils';
import { Message, ResearchSession } from './types';

const INITIAL_PROMPT = "Je suis votre assistant de recherche personnel. Comment puis-je vous aider dans vos explorations aujourd'hui ?";

export default function App() {
  const [sessions, setSessions] = useState<ResearchSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [useSearch, setUseSearch] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  const currentSession = sessions.find(s => s.id === currentSessionId);

  // Load sessions from localStorage
  useEffect(() => {
    const saved = localStorage.getItem('research_sessions');
    if (saved) {
      const parsed = JSON.parse(saved);
      setSessions(parsed);
      if (parsed.length > 0) {
        setCurrentSessionId(parsed[0].id);
      }
    } else {
      createNewSession();
    }
  }, []);

  // Save sessions to localStorage
  useEffect(() => {
    if (sessions.length > 0) {
      localStorage.setItem('research_sessions', JSON.stringify(sessions));
    }
  }, [sessions]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [currentSession?.messages]);

  const createNewSession = () => {
    const newSession: ResearchSession = {
      id: crypto.randomUUID(),
      title: 'Nouvelle recherche',
      messages: [
        {
          id: crypto.randomUUID(),
          role: 'model',
          content: INITIAL_PROMPT,
          timestamp: Date.now()
        }
      ],
      createdAt: Date.now()
    };
    setSessions(prev => [newSession, ...prev]);
    setCurrentSessionId(newSession.id);
  };

  const deleteSession = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSessions(prev => prev.filter(s => s.id !== id));
    if (currentSessionId === id) {
      setCurrentSessionId(sessions.find(s => s.id !== id)?.id || null);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading || !currentSessionId) return;

    const userMessage: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input,
      timestamp: Date.now()
    };

    const updatedSessions = sessions.map(s => {
      if (s.id === currentSessionId) {
        return {
          ...s,
          messages: [...s.messages, userMessage],
          title: s.messages.length === 1 ? input.slice(0, 30) + (input.length > 30 ? '...' : '') : s.title
        };
      }
      return s;
    });

    setSessions(updatedSessions);
    setInput('');
    setIsLoading(true);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const model = "gemini-3-flash-preview";
      
      const config: any = {
        systemInstruction: "Tu es un assistant de recherche expert. Fournis des réponses détaillées, structurées et basées sur des faits. Utilise le markdown pour la clarté.",
      };

      if (useSearch) {
        config.tools = [{ googleSearch: {} }];
      }

      const response = await ai.models.generateContent({
        model,
        contents: updatedSessions.find(s => s.id === currentSessionId)!.messages.map(m => ({
          role: m.role,
          parts: [{ text: m.content }]
        })),
        config
      });

      const modelResponse = response.text || "Désolé, je n'ai pas pu générer de réponse.";
      const sources = response.candidates?.[0]?.groundingMetadata?.groundingChunks?.map(chunk => ({
        uri: chunk.web?.uri || '',
        title: chunk.web?.title || 'Source'
      })).filter(s => s.uri);

      const modelMessage: Message = {
        id: crypto.randomUUID(),
        role: 'model',
        content: modelResponse,
        timestamp: Date.now(),
        sources
      };

      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          return { ...s, messages: [...s.messages, modelMessage] };
        }
        return s;
      }));
    } catch (error) {
      console.error("AI Error:", error);
      const errorMessage: Message = {
        id: crypto.randomUUID(),
        role: 'model',
        content: "Une erreur est survenue lors de la recherche. Veuillez réessayer.",
        timestamp: Date.now()
      };
      setSessions(prev => prev.map(s => {
        if (s.id === currentSessionId) {
          return { ...s, messages: [...s.messages, errorMessage] };
        }
        return s;
      }));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-screen bg-zinc-50 overflow-hidden">
      {/* Sidebar */}
      <AnimatePresence mode="wait">
        {isSidebarOpen && (
          <motion.aside
            initial={{ x: -300 }}
            animate={{ x: 0 }}
            exit={{ x: -300 }}
            className="w-72 bg-white border-r border-zinc-200 flex flex-col z-20"
          >
            <div className="p-4 border-b border-zinc-100 flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold text-zinc-800">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <span>Research Hub</span>
              </div>
              <button 
                onClick={() => setIsSidebarOpen(false)}
                className="lg:hidden p-1 hover:bg-zinc-100 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4">
              <button
                onClick={createNewSession}
                className="w-full flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white py-2 px-4 rounded-lg transition-colors font-medium text-sm shadow-sm"
              >
                <Plus className="w-4 h-4" />
                Nouvelle Recherche
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-2 space-y-1">
              {sessions.map(session => (
                <button
                  key={session.id}
                  onClick={() => setCurrentSessionId(session.id)}
                  className={cn(
                    "w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all group",
                    currentSessionId === session.id 
                      ? "bg-indigo-50 text-indigo-700 font-medium" 
                      : "text-zinc-600 hover:bg-zinc-100"
                  )}
                >
                  <MessageSquare className="w-4 h-4 shrink-0 opacity-60" />
                  <span className="truncate flex-1 text-left">{session.title}</span>
                  <Trash2 
                    className="w-4 h-4 opacity-0 group-hover:opacity-40 hover:!opacity-100 hover:text-red-600 transition-opacity" 
                    onClick={(e) => deleteSession(session.id, e)}
                  />
                </button>
              ))}
            </div>

            <div className="p-4 border-t border-zinc-100 space-y-2">
              <div className="flex items-center justify-between px-2 py-1">
                <div className="flex items-center gap-2 text-xs font-medium text-zinc-500">
                  <Globe className="w-3.5 h-3.5" />
                  Recherche Web
                </div>
                <button
                  onClick={() => setUseSearch(!useSearch)}
                  className={cn(
                    "w-8 h-4 rounded-full transition-colors relative",
                    useSearch ? "bg-indigo-600" : "bg-zinc-300"
                  )}
                >
                  <div className={cn(
                    "absolute top-0.5 w-3 h-3 bg-white rounded-full transition-transform",
                    useSearch ? "left-4.5" : "left-0.5"
                  )} />
                </button>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative min-w-0">
        {/* Header */}
        <header className="h-14 border-b border-zinc-200 bg-white/80 backdrop-blur-md flex items-center px-4 gap-4 sticky top-0 z-10">
          {!isSidebarOpen && (
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 hover:bg-zinc-100 rounded-lg transition-colors"
            >
              <Menu className="w-5 h-5 text-zinc-600" />
            </button>
          )}
          <div className="flex-1 min-w-0">
            <h2 className="font-medium text-zinc-800 truncate">
              {currentSession?.title || "Sélectionnez une recherche"}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <div className={cn(
              "px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider",
              useSearch ? "bg-indigo-100 text-indigo-700" : "bg-zinc-100 text-zinc-500"
            )}>
              {useSearch ? "Grounding On" : "Grounding Off"}
            </div>
          </div>
        </header>

        {/* Messages */}
        <div 
          ref={scrollRef}
          className="flex-1 overflow-y-auto p-4 lg:p-8 space-y-8 scroll-smooth"
        >
          {currentSession?.messages.map((message) => (
            <div 
              key={message.id}
              className={cn(
                "flex gap-4 max-w-4xl mx-auto",
                message.role === 'user' ? "flex-row-reverse" : "flex-row"
              )}
            >
              <div className={cn(
                "w-8 h-8 rounded-full flex items-center justify-center shrink-0 shadow-sm",
                message.role === 'user' ? "bg-indigo-600 text-white" : "bg-white border border-zinc-200 text-indigo-600"
              )}>
                {message.role === 'user' ? <History className="w-4 h-4" /> : <Search className="w-4 h-4" />}
              </div>
              <div className={cn(
                "flex flex-col gap-2 max-w-[85%]",
                message.role === 'user' ? "items-end" : "items-start"
              )}>
                <div className={cn(
                  "px-4 py-3 rounded-2xl shadow-sm",
                  message.role === 'user' 
                    ? "bg-indigo-600 text-white rounded-tr-none" 
                    : "bg-white border border-zinc-200 text-zinc-800 rounded-tl-none"
                )}>
                  <div className="markdown-body">
                    <Markdown>{message.content}</Markdown>
                  </div>
                </div>
                
                {message.sources && message.sources.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-1">
                    {message.sources.map((source, i) => (
                      <a
                        key={i}
                        href={source.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-2 py-1 bg-zinc-100 hover:bg-zinc-200 text-zinc-600 rounded text-[10px] transition-colors border border-zinc-200"
                      >
                        <Globe className="w-3 h-3" />
                        <span className="max-w-[150px] truncate">{source.title}</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    ))}
                  </div>
                )}
                
                <span className="text-[10px] text-zinc-400 px-1">
                  {new Date(message.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
          {isLoading && (
            <div className="flex gap-4 max-w-4xl mx-auto">
              <div className="w-8 h-8 rounded-full bg-white border border-zinc-200 flex items-center justify-center shrink-0 animate-pulse">
                <Search className="w-4 h-4 text-indigo-600" />
              </div>
              <div className="bg-white border border-zinc-200 px-4 py-3 rounded-2xl rounded-tl-none shadow-sm flex items-center gap-3">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span className="text-sm text-zinc-500 italic">Recherche en cours...</span>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="p-4 lg:p-8 bg-gradient-to-t from-zinc-50 via-zinc-50 to-transparent">
          <div className="max-w-4xl mx-auto relative">
            <div className="relative group">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Posez une question pour vos recherches..."
                className="w-full bg-white border border-zinc-200 rounded-2xl px-4 py-4 pr-14 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all shadow-sm resize-none min-h-[60px] max-h-[200px]"
                rows={1}
              />
              <button
                onClick={handleSend}
                disabled={!input.trim() || isLoading}
                className={cn(
                  "absolute right-3 bottom-3 p-2 rounded-xl transition-all",
                  input.trim() && !isLoading 
                    ? "bg-indigo-600 text-white shadow-md hover:scale-105 active:scale-95" 
                    : "bg-zinc-100 text-zinc-400 cursor-not-allowed"
                )}
              >
                <Send className="w-5 h-5" />
              </button>
            </div>
            <p className="text-[10px] text-center text-zinc-400 mt-3">
              Propulsé par Gemini 3 Flash • Recherche Web {useSearch ? "Activée" : "Désactivée"}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
