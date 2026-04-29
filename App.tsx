
import React, { useState, useRef, useEffect } from 'react';
import { GoogleGenAI } from "@google/genai";
import { motion, AnimatePresence } from 'motion/react';
import { 
  MessageSquare, 
  Image as ImageIcon, 
  Send, 
  Upload, 
  Loader2, 
  Sparkles, 
  X,
  Bot,
  User
} from 'lucide-react';

// --- Types ---

type Tab = 'chat' | 'vision';

interface Message {
  role: 'user' | 'model';
  text: string;
}

// --- API Helper ---

const getAIClient = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not defined");
  }
  return new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
};

// --- Components ---

const ChatInterface = () => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const aiRef = useRef<any>(null); // To persist chat session

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim() || isStreaming) return;

    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsStreaming(true);

    try {
      const ai = getAIClient();
      
      // Initialize chat if not exists
      if (!aiRef.current) {
        aiRef.current = ai.chats.create({
          model: 'gemini-3-flash-preview',
          config: {
            systemInstruction: "You are AppCraft AI, a helpful, technical, and creative assistant.",
          }
        });
      }

      const result = await aiRef.current.sendMessageStream({ message: userMsg });
      
      let fullResponse = '';
      setMessages(prev => [...prev, { role: 'model', text: '' }]);

      for await (const chunk of result) {
        const text = chunk.text || '';
        fullResponse += text;
        setMessages(prev => {
          const newHistory = [...prev];
          newHistory[newHistory.length - 1] = { role: 'model', text: fullResponse };
          return newHistory;
        });
      }
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'model', text: "Error: Unable to connect to Gemini." }]);
    } finally {
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto">
      <div className="flex-1 overflow-y-auto p-4 space-y-6">
        {messages.length === 0 && (
          <div className="h-full flex flex-col items-center justify-center text-slate-500 opacity-60">
            <Bot size={64} className="mb-4 text-primary" />
            <p className="text-lg font-medium">Start crafting with Gemini</p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`
              max-w-[85%] rounded-2xl px-5 py-3.5 leading-relaxed
              ${msg.role === 'user' 
                ? 'bg-gradient-primary text-white shadow-lg shadow-primary/20 rounded-br-none' 
                : 'bg-surfaceHover text-slate-100 border border-slate-700/50 rounded-bl-none'}
            `}>
              <div className="whitespace-pre-wrap font-sans text-sm md:text-base">
                {msg.text}
              </div>
            </div>
          </div>
        ))}
        {isStreaming && (
          <div className="flex justify-start">
             <div className="bg-surfaceHover px-4 py-2 rounded-2xl rounded-bl-none border border-slate-700/50 flex items-center gap-2">
                <Loader2 size={16} className="animate-spin text-primary" />
                <span className="text-xs text-slate-400">Thinking...</span>
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 border-t border-slate-800 bg-surface/50 backdrop-blur-sm">
        <div className="relative flex items-end gap-2 bg-slate-900/50 border border-slate-700 rounded-xl p-2 focus-within:ring-2 focus-within:ring-primary/50 transition-all">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type your message..."
            className="w-full bg-transparent text-slate-100 placeholder-slate-500 text-sm p-2 outline-none resize-none max-h-32 min-h-[44px]"
            rows={1}
            style={{ height: 'auto', minHeight: '44px' }}
          />
          <button 
            onClick={handleSend}
            disabled={!input.trim() || isStreaming}
            className="p-2.5 rounded-lg bg-primary hover:bg-primaryHover text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <Send size={18} />
          </button>
        </div>
        <div className="text-center mt-2">
            <p className="text-[10px] text-slate-500">Gemini 2.5 Flash • AI can make mistakes.</p>
        </div>
      </div>
    </div>
  );
};

const VisionInterface = () => {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');
  const [response, setResponse] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setSelectedImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
      setImageFile(file);
      setResponse('');
    }
  };

  const clearImage = () => {
    setSelectedImage(null);
    setImageFile(null);
    setResponse('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleAnalyze = async () => {
    if (!imageFile || !prompt.trim() || isLoading) return;

    setIsLoading(true);
    setResponse('');

    try {
      const ai = getAIClient();
      
      // Convert image to base64 string without header
      const base64Data = selectedImage?.split(',')[1];

      if (!base64Data) throw new Error("Failed to process image");

      const imagePart = {
        inlineData: {
          mimeType: imageFile.type,
          data: base64Data
        }
      };

      const result = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [imagePart, { text: prompt }]
        }
      });

      setResponse(result.text || "No response generated.");

    } catch (error) {
      console.error("Vision error:", error);
      setResponse("Error analyzing the image. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-full max-w-4xl mx-auto p-6 overflow-y-auto">
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full">
        {/* Left Column: Input */}
        <div className="flex flex-col gap-4">
          <div 
            className={`
              relative flex-1 min-h-[300px] border-2 border-dashed rounded-2xl flex flex-col items-center justify-center p-4 transition-all
              ${selectedImage ? 'border-primary/50 bg-surfaceHover/30' : 'border-slate-700 hover:border-slate-600 bg-surfaceHover/10'}
            `}
          >
            {selectedImage ? (
              <div className="relative w-full h-full flex items-center justify-center">
                <img 
                  src={selectedImage} 
                  alt="Preview" 
                  className="max-h-full max-w-full rounded-lg object-contain shadow-lg"
                />
                <button 
                  onClick={clearImage}
                  className="absolute top-2 right-2 p-2 bg-slate-900/80 text-white rounded-full hover:bg-red-500/80 transition-colors backdrop-blur-sm"
                >
                  <X size={16} />
                </button>
              </div>
            ) : (
              <div 
                className="text-center cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <div className="w-16 h-16 rounded-full bg-slate-800 flex items-center justify-center mx-auto mb-4 text-primary">
                  <Upload size={32} />
                </div>
                <h3 className="text-lg font-medium text-slate-200">Upload an Image</h3>
                <p className="text-sm text-slate-500 mt-1">Click to browse or drag and drop</p>
              </div>
            )}
            <input 
              ref={fileInputRef}
              type="file" 
              accept="image/*" 
              onChange={handleFileSelect}
              className="hidden"
            />
          </div>

          <div className="bg-surfaceHover rounded-xl p-2 border border-slate-700/50 flex gap-2">
            <input 
              type="text" 
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask something about the image..."
              className="flex-1 bg-transparent px-3 text-sm text-slate-100 outline-none placeholder-slate-500"
              onKeyDown={(e) => e.key === 'Enter' && handleAnalyze()}
            />
            <button 
              onClick={handleAnalyze}
              disabled={!selectedImage || !prompt.trim() || isLoading}
              className="p-2 rounded-lg bg-accent hover:bg-pink-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
            </button>
          </div>
        </div>

        {/* Right Column: Output */}
        <div className="flex flex-col h-full bg-surfaceHover/50 rounded-2xl border border-slate-800 overflow-hidden">
          <div className="p-4 border-b border-slate-800 bg-slate-900/50">
            <h3 className="font-medium text-slate-200 flex items-center gap-2">
              <Bot size={16} className="text-accent" />
              Analysis Result
            </h3>
          </div>
          <div className="flex-1 p-6 overflow-y-auto">
            {isLoading ? (
               <div className="h-full flex flex-col items-center justify-center text-slate-500 gap-3">
                 <Loader2 size={32} className="animate-spin text-accent" />
                 <p className="text-sm">Analyzing visual data...</p>
               </div>
            ) : response ? (
              <div className="prose prose-invert prose-sm max-w-none">
                 <p className="whitespace-pre-wrap leading-relaxed text-slate-300">{response}</p>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-slate-600 opacity-50">
                <ImageIcon size={48} className="mb-3" />
                <p>Output will appear here</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// --- Main App Component ---

const App = () => {
  const [activeTab, setActiveTab] = useState<Tab>('chat');

  return (
    <div className="flex h-screen w-screen bg-background text-slate-100 bg-dot-pattern">
      {/* Sidebar */}
      <aside className="w-16 md:w-64 border-r border-slate-800 bg-surface/80 backdrop-blur-md flex flex-col flex-shrink-0 transition-all duration-300">
        <div className="p-4 md:p-6 border-b border-slate-800 flex items-center gap-3">
           <div className="w-8 h-8 rounded-lg bg-gradient-primary flex items-center justify-center shrink-0 shadow-lg shadow-violet-900/20">
             <Sparkles size={18} className="text-white" />
           </div>
           <span className="font-bold text-lg tracking-tight hidden md:block bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
             AppCraft AI
           </span>
        </div>

        <nav className="flex-1 p-2 md:p-4 space-y-2">
          <button
            onClick={() => setActiveTab('chat')}
            className={`
              w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group
              ${activeTab === 'chat' 
                ? 'bg-primary/10 text-primary border border-primary/20' 
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}
            `}
          >
            <MessageSquare size={20} className={activeTab === 'chat' ? 'text-primary' : 'group-hover:text-slate-200'} />
            <span className="font-medium hidden md:block">Chat</span>
          </button>
          
          <button
            onClick={() => setActiveTab('vision')}
            className={`
              w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-200 group
              ${activeTab === 'vision' 
                ? 'bg-accent/10 text-accent border border-accent/20' 
                : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'}
            `}
          >
            <ImageIcon size={20} className={activeTab === 'vision' ? 'text-accent' : 'group-hover:text-slate-200'} />
            <span className="font-medium hidden md:block">Vision</span>
          </button>
        </nav>

        <div className="p-4 border-t border-slate-800 hidden md:block">
           <div className="bg-slate-900/50 rounded-lg p-3 border border-slate-800">
             <div className="flex items-center gap-3">
               <div className="w-8 h-8 rounded-full bg-slate-700 flex items-center justify-center">
                 <User size={14} className="text-slate-400" />
               </div>
               <div className="flex-1 min-w-0">
                 <p className="text-xs font-medium text-slate-300 truncate">Pro Member</p>
                 <p className="text-[10px] text-slate-500 truncate">Connected</p>
               </div>
             </div>
           </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 h-full relative overflow-hidden">
        
        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {activeTab === 'chat' ? <ChatInterface /> : <VisionInterface />}
            </motion.div>
          </AnimatePresence>
        </div>
        
      </main>
    </div>
  );
};

export default App;
