import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { supabase } from "../supabaseClient";
import AuthPage from "./AuthPage";
import { serializableChats, clearLocalChats } from "./chatStorage";
import "./App.css";
import "./ChatUI.css";
import "./Effects.css";
import TaviroOrb from "./TaviroOrb";
const API_URL = "https://taviro-ai.onrender.com/api/chat";
const THEME_KEY = "taviro-theme";
const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_COMPRESSED_IMAGE_BYTES = 3 * 1024 * 1024;
const newChat = () => ({
  id: crypto.randomUUID(),
  title: "New chat",
  messages: [],
  updatedAt: Date.now(),
});
function loadChats(key) {
  try {
    const data = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(data)) return [];
    return serializableChats(data.filter(
      (chat) => chat && chat.id && Array.isArray(chat.messages)
    ));
  } catch {
    return [];
  }
}
async function copyToClipboard(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(String(text ?? ""));
      return true;
    }
  } catch {}
  try {
    const textarea = document.createElement("textarea");
    textarea.value = String(text ?? "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const copied = document.execCommand("copy");
    textarea.remove();
    return copied;
  } catch {
    return false;
  }
}
function CopyButton({ text, label = "Copy text", className = "" }) {
  const [copied, setCopied] = useState(false);
  const timerRef = useRef(null);
  useEffect(
    () => () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    },
    []
  );
  async function handleCopy() {
    const success = await copyToClipboard(text);
    if (!success) {
      window.alert("Copy nahi ho paya. Text select karke copy karo.");
      return;
    }
    setCopied(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setCopied(false), 1800);
  }
  return (
    <button
      type="button"
      className={`taviro-copy-button ${className}`}
      onClick={handleCopy}
      title={copied ? "Copied!" : label}
      aria-label={copied ? "Copied to clipboard" : label}
    >
      <span aria-hidden="true">{copied ? "✓" : "▢"}</span>{" "}
      {copied ? "Copied!" : label}
    </button>
  );
}
function MarkdownCodeBlock({ children }) {
  const codeElement = children?.props;
  const codeText = Array.isArray(codeElement?.children)
    ? codeElement.children.join("")
    : String(codeElement?.children ?? "");
  const language =
    codeElement?.className?.match(/language-([\w+-]+)/)?.[1] || "code";
  return (
    <div className="taviro-code-block">
      <div className="taviro-code-header">
        <span>{language}</span>
        <CopyButton
          text={codeText}
          label="Copy code"
          className="taviro-code-copy"
        />
      </div>
      <pre>
        <code className={codeElement?.className || ""}>
          {codeElement?.children}
        </code>
      </pre>
    </div>
  );
}
function MessageMarkdown({ content }) {
  return (
    <div className="taviro-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          blockquote: ({ children }) => (
            <blockquote className="taviro-quote">{children}</blockquote>
          ),
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noreferrer">
              {children}
            </a>
          ),
          table: ({ children }) => (
            <div className="taviro-table-wrap">
              <table>{children}</table>
            </div>
          ),
          hr: () => <hr />,
          pre: ({ children }) => (
            <MarkdownCodeBlock>{children}</MarkdownCodeBlock>
          ),
          code: ({ className, children, ...props }) =>
            className ? (
              <code className={className} {...props}>
                {children}
              </code>
            ) : (
              <code className="taviro-inline-code" {...props}>
                {children}
              </code>
            ),
        }}
      >
        {content || ""}
      </ReactMarkdown>
    </div>
  );
}
async function prepareImage(file) {
  if (!file || !file.type.startsWith("image/")) {
    throw new Error("Please select an image file.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error(
      "Original image 15 MB se chhoti honi chahiye. Please smaller image choose karo."
    );
  }
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = sourceUrl;
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("Image open nahi ho paayi."));
    });
    let maxDimension = 1024;
    let quality = 0.68;
    let dataUrl = "";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const scale = Math.min(
        1,
        maxDimension / Math.max(image.naturalWidth, image.naturalHeight)
      );
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) throw new Error("Image process nahi ho paayi.");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      dataUrl = canvas.toDataURL("image/jpeg", quality);
      const base64Length = dataUrl.length - dataUrl.indexOf(",") - 1;
      const approximateBytes = Math.floor((base64Length * 3) / 4);
      if (approximateBytes <= MAX_COMPRESSED_IMAGE_BYTES) break;
      maxDimension = Math.max(480, Math.round(maxDimension * 0.8));
      quality = Math.max(0.42, quality - 0.08);
    }
    const finalBytes = Math.floor(
      ((dataUrl.length - dataUrl.indexOf(",") - 1) * 3) / 4
    );
    if (!dataUrl || finalBytes > MAX_COMPRESSED_IMAGE_BYTES) {
      throw new Error(
        "Image compress nahi ho paayi. Please smaller image choose karo."
      );
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}
function TaviroLogo({ className = "" }) {
  return (
    <img
      className={`taviro-custom-logo ${className}`}
      src="/taviro-logo.png"
      alt="Taviro AI logo"
      draggable="false"
    />
  );
}
function ClipIcon() {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 11.5l-8.6 8.6a5.5 5.5 0 01-7.8-7.8l8.6-8.6a3.7 3.7 0 015.2 5.2l-8.6 8.6a1.8 1.8 0 01-2.6-2.6l7.9-7.9" />
    </svg>
  );
}
function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0014 0M12 18v3" />
    </svg>
  );
}
const QUICK_CHIPS = [
  { label: "Create Image", icon: "▧", prompt: "Help me create an image. Ask me what image I want." },
  { label: "Brainstorm", icon: "✧", prompt: "Brainstorm ideas with me about: " },
  { label: "Make a plan", icon: "▤", prompt: "Help me make a clear step-by-step plan for: " },
];
const MARQUEE_ROWS = [
  QUICK_CHIPS,
  [
    { label: "Write an email", icon: "✉", prompt: "Help me write an email. Ask me who it is for and what I need." },
    { label: "Explain a topic", icon: "✧", prompt: "Explain this topic in simple steps: " },
    { label: "Debug my code", icon: "‹/›", prompt: "Help me find and fix the bug in this code: " },
    { label: "Plan my day", icon: "▤", prompt: "Help me plan my day. Ask me about my tasks and time." },
  ],
  [
    { label: "Give me ideas", icon: "✧", prompt: "Give me ten fresh ideas about: " },
    { label: "Help me study", icon: "▤", prompt: "Help me study. Ask me the subject and my exam date." },
    { label: "Translate a text", icon: "⇄", prompt: "Translate this text for me: " },
    { label: "Quiz me", icon: "?", prompt: "Quiz me with 5 questions about: " },
  ],
];
const TOOL_CARDS = [
  { title: "Image Generator", tag: "Create Image", icon: "▧", text: "Create high-quality images instantly from text.", prompt: "Help me create an image. Ask me what image I want." },
  { title: "AI Presentation", tag: "Make Slides", icon: "▤", text: "Turn ideas into engaging, professional presentations.", prompt: "Help me plan a presentation. Ask me about the topic and the audience." },
  { title: "Dev Assistant", tag: "Generate Code", icon: "‹/›", text: "Generate clean, production ready code in seconds.", prompt: "Help me write, debug, or explain this code: " },
];
export default function App() {
  const [session, setSession] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [chats, setChats] = useState([]);
  const [chatsOwner, setChatsOwner] = useState(null);
  const [privateMode, setPrivateMode] = useState(false);
  const requestAbort = useRef(null);
  const [activeId, setActiveId] = useState(null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [historySearch, setHistorySearch] = useState("");
  const [profileOpen, setProfileOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState("");
  const [theme, setTheme] = useState(
    () => localStorage.getItem(THEME_KEY) || "dark"
  );
  const [selectedImage, setSelectedImage] = useState(null);
  const [imageBusy, setImageBusy] = useState(false);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  // Voice assistant state
  const [isListening, setIsListening] = useState(false);
  const [speakingId, setSpeakingId] = useState(null);
  const [voiceLanguage, setVoiceLanguage] = useState("hi-IN");
  const recognitionRef = useRef(null);
  const finalTranscriptRef = useRef("");
  const inputBeforeListeningRef = useRef("");
  const speakingRef = useRef(null);
  const viewportRef = useRef(null);
  const requestRef = useRef(0);
  const inputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const cameraInputRef = useRef(null);
  const user = session?.user;
  const accountName =
    user?.user_metadata?.display_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split("@")[0] ||
    "Taviro User";
  const storageKey = user?.id ? `taviro-chats-v1-${user.id}` : null;
  const activeChat = chats.find((chat) => chat.id === activeId);
  const messages = activeChat?.messages || [];
  const filteredChats = chats.filter((chat) =>
    (chat.title || "New chat")
      .toLowerCase()
      .includes(historySearch.trim().toLowerCase())
  );
  useEffect(() => {
    setDisplayName(accountName);
  }, [accountName]);
  // Authentication
  useEffect(() => {
    let mounted = true;
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (mounted) {
          setSession(data?.session || null);
          setAuthReady(true);
        }
      })
      .catch(() => {
        if (mounted) setAuthReady(true);
      });
    const { data } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (_event === "SIGNED_OUT") { requestRef.current += 1; requestAbort.current?.abort(); }
        setSession(nextSession || null);
        setAuthReady(true);
      }
    );
    return () => {
      mounted = false;
      data.subscription.unsubscribe();
    };
  }, []);
  // Load the signed-in user's chat history
  useEffect(() => {
    requestRef.current += 1;
    requestAbort.current?.abort();
    setLoading(false);
    setPrivateMode(false);
    setChatsOwner(storageKey);
    if (!storageKey) {
      setChats([]);
      setActiveId(null);
      return;
    }
    let saved = loadChats(storageKey);
    if (!saved.length) saved = [newChat()];
    setChats(saved);
    setActiveId(saved[0].id);
    setInput("");
    setSelectedImage(null);
    setAttachmentMenuOpen(false);
    setError("");
  }, [storageKey]);
  // Save chat history
  useEffect(() => {
    if (!storageKey || chatsOwner !== storageKey || privateMode) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(serializableChats(chats)));
    } catch {
      setError(
        "Chat history save nahi ho paayi. Browser storage full hai; purane chats delete karke try karo."
      );
    }
  }, [chats, storageKey, chatsOwner, privateMode]);
  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);
  useEffect(() => {
    if (viewportRef.current) {
      viewportRef.current.scrollTop = viewportRef.current.scrollHeight;
    }
  }, [messages.length, activeId, loading]);
  // Stop voice features when the app unmounts
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);
  const updateChat = useCallback((id, updater) => {
    setChats((previous) =>
      previous
        .map((chat) => {
          if (chat.id !== id) return chat;
          const updated =
            typeof updater === "function" ? updater(chat) : updater;
          return { ...updated, updatedAt: Date.now() };
        })
        .sort((a, b) => b.updatedAt - a.updatedAt)
    );
  }, []);
  function createChat() {
    setMobileSidebarOpen(false);
    requestRef.current += 1;
    const chat = newChat();
    setChats((previous) => [chat, ...previous]);
    setActiveId(chat.id);
    setInput("");
    setSelectedImage(null);
    setAttachmentMenuOpen(false);
    setError("");
    setLoading(false);
    inputRef.current?.focus();
  }
  function openChat(id) {
    setMobileSidebarOpen(false);
    requestRef.current += 1;
    setActiveId(id);
    setInput("");
    setSelectedImage(null);
    setAttachmentMenuOpen(false);
    setError("");
    setLoading(false);
  }
  function removeChat(event, id) {
    event.stopPropagation();
    requestRef.current += 1;
    setChats((previous) => {
      const remaining = previous.filter((chat) => chat.id !== id);
      if (remaining.length) {
        if (activeId === id) setActiveId(remaining[0].id);
        return remaining;
      }
      const fresh = newChat();
      setActiveId(fresh.id);
      return [fresh];
    });
    setLoading(false);
    setError("");
  }
  // Voice input: convert speech to text
  function startVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setError(
        "Voice input tumhare browser mein supported nahi hai. Latest Google Chrome try karo."
      );
      return;
    }
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    // Stop any currently spoken answer
    window.speechSynthesis?.cancel();
    setSpeakingId(null);
    speakingRef.current = null;
    const recognition = new SpeechRecognition();
    recognition.lang = voiceLanguage;
    recognition.continuous = true;
    recognition.interimResults = true;
    finalTranscriptRef.current = "";
    inputBeforeListeningRef.current = input.trim();
    recognition.onstart = () => {
      setIsListening(true);
      setError("");
    };
    recognition.onresult = (event) => {
      let interimTranscript = "";
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscriptRef.current += `${transcript} `;
        } else {
          interimTranscript += transcript;
        }
      }
      const combined = [
        inputBeforeListeningRef.current,
        finalTranscriptRef.current.trim(),
        interimTranscript.trim(),
      ]
        .filter(Boolean)
        .join(" ");
      setInput(combined);
    };
    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setError(
          "Microphone permission blocked hai. Browser address bar se microphone allow karo."
        );
      } else if (event.error !== "no-speech" && event.error !== "aborted") {
        setError(`Voice input error: ${event.error}`);
      }
      setIsListening(false);
    };
    recognition.onend = () => {
      setIsListening(false);
      recognitionRef.current = null;
      inputRef.current?.focus();
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      setError("Microphone start nahi hua. Dobara try karo.");
    }
  }
  // Read an assistant answer aloud
  function speakReply(message) {
    if (!("speechSynthesis" in window)) {
      setError("Voice playback tumhare browser mein supported nahi hai.");
      return;
    }
    if (speakingRef.current === message.id) {
      window.speechSynthesis.cancel();
      speakingRef.current = null;
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(message.content);
    const containsHindi = /[\u0900-\u097F]/.test(message.content);
    utterance.lang = containsHindi ? "hi-IN" : voiceLanguage;
    utterance.rate = 1;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices();
    const preferredVoice = voices.find((voice) =>
      voice.lang.toLowerCase().startsWith(
        containsHindi ? "hi" : voiceLanguage.toLowerCase().split("-")[0]
      )
    );
    if (preferredVoice) utterance.voice = preferredVoice;
    utterance.onstart = () => {
      speakingRef.current = message.id;
      setSpeakingId(message.id);
    };
    utterance.onend = () => {
      speakingRef.current = null;
      setSpeakingId(null);
    };
    utterance.onerror = () => {
      speakingRef.current = null;
      setSpeakingId(null);
    };
    window.speechSynthesis.speak(utterance);
  }
  async function chooseImage(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setImageBusy(true);
    setError("");
    try {
      const dataUrl = await prepareImage(file);
      setSelectedImage({
        dataUrl,
        name: file.name || "Photo",
      });
    } catch (err) {
      setError(err.message || "Image load nahi ho paayi.");
    } finally {
      setImageBusy(false);
    }
  }
  async function sendMessage(event) {
    event?.preventDefault();
    const text = input.trim();
    const imageToSend = selectedImage;
    const chatId = activeId;
    if (
      (!text && !imageToSend) ||
      loading ||
      imageBusy ||
      !chatId
    ) {
      return;
    }
    // Stop recording before sending
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setIsListening(false);
    }
    requestAbort.current?.abort();
    const controller = new AbortController();
    requestAbort.current = controller;
    const requestId = ++requestRef.current;
    const current = chats.find((chat) => chat.id === chatId);
    if (!current) return;
    const previousMessages = current.messages;
    const userMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: text || "Please describe this image.",
      ...(imageToSend ? { imagePreview: imageToSend.dataUrl } : {}),
    };
    setInput("");
    setSelectedImage(null);
    setAttachmentMenuOpen(false);
    setError("");
    setLoading(true);
    updateChat(chatId, (chat) => ({
      ...chat,
      title:
        chat.messages.length === 0
          ? (text || "Image question").slice(0, 35)
          : chat.title,
      messages: [...chat.messages, userMessage],
    }));
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !sessionData.session?.access_token) throw new Error("Please sign in again.");
      if (requestId !== requestRef.current) return;
      const response = await fetch(API_URL, {
        signal: controller.signal,
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData.session.access_token}` },
        body: JSON.stringify({
          message:
            text || "Please describe this image and help me understand it.",
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          image: imageToSend?.dataUrl || null,
          history: previousMessages.map(({ role, content }) => ({
            role,
            content,
          })),
        }),
      });
      let data;
      try {
        data = await response.json();
      } catch {
        throw new Error("Server ka response valid JSON nahi hai.");
      }
      if (!response.ok) {
        throw new Error(data.error || `Server error ${response.status}`);
      }
      const reply = data.reply ?? data.message;
      if (typeof reply !== "string" || !reply.trim()) {
        throw new Error("AI ka reply empty hai. Backend/model check karo.");
      }
      if (requestId !== requestRef.current) return;
      updateChat(chatId, (chat) => ({
        ...chat,
        messages: [
          ...chat.messages,
          {
            id: crypto.randomUUID(),
            role: "assistant",
            content: reply,
          },
        ],
      }));
    } catch (err) {
      if (requestId === requestRef.current) {
        setError(
          err.message ||
            "AI server se connect nahi ho pa raha. Port 3001 check karo."
        );
      }
    } finally {
      if (requestId === requestRef.current) setLoading(false);
    }
  }
  async function saveProfile(event) {
    event.preventDefault();
    setProfileSaving(true);
    setProfileMessage("");
    const name = displayName.trim();
    if (!name) {
      setProfileMessage("Please enter your name.");
      setProfileSaving(false);
      return;
    }
    try {
      const { data, error: updateError } = await supabase.auth.updateUser({
        data: { display_name: name },
      });
      if (updateError) {
        setProfileMessage(updateError.message);
      } else {
        if (data?.user) {
          setSession((current) =>
            current ? { ...current, user: data.user } : current
          );
        }
        setProfileMessage("Profile updated successfully!");
      }
    } catch {
      setProfileMessage("Profile update nahi ho paya. Please try again.");
    } finally {
      setProfileSaving(false);
    }
  }
  function clearHistory() {
    if (!window.confirm("Delete this account's saved chats on this device? This cannot be undone.")) return;
    try {
      clearLocalChats(localStorage, storageKey);
      requestRef.current += 1;
      requestAbort.current?.abort();
      setLoading(false);
      const empty = newChat();
      setChats([empty]); setActiveId(empty.id);
      setInput(""); setSelectedImage(null); setError("");
    } catch { setError("Could not clear browser storage. Clear this site's data in browser settings."); }
  }
  function togglePrivateMode() {
    if (loading) return;
    // Keep existing saved chats intact. Temporary chats never enter persistent storage.
    const next = !privateMode;
    const saved = next ? [newChat()] : loadChats(storageKey);
    if (!saved.length) saved.push(newChat());
    setChats(saved); setActiveId(saved[0].id); setPrivateMode(next);
    setInput(""); setSelectedImage(null); setError("");
  }
  async function signOut() {
    requestRef.current += 1;
    requestAbort.current?.abort();
    setLoading(false);
    try { clearLocalChats(localStorage, storageKey); }
    catch { setError("Local data could not be cleared. Clear this site's data in browser settings."); return; }

    window.speechSynthesis?.cancel();
    recognitionRef.current?.stop();
    const { error: signOutError } = await supabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
  }
  if (!authReady) {
    return <div className="boot-screen">Taviro is loading...</div>;
  }
  if (!session) return <AuthPage />;
  return (
    <div className={`app-shell taviro-ui theme-${theme}`}>
      {mobileSidebarOpen && (
        <button
          type="button"
          className="sidebar-backdrop"
          aria-label="Close chat history"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}
      <aside
        className={`sidebar ${sidebarCollapsed ? "sidebar-collapsed" : ""} ${
          mobileSidebarOpen ? "sidebar-mobile-open" : ""
        }`}
      >
        <div className="sidebar-brand">
          <TaviroLogo className="brand-mark" />
          <strong>Taviro</strong>
        </div>
        <button className="new-chat-button" onClick={createChat}>
          <span aria-hidden="true">＋</span> New chat
        </button>
        <p className="history-heading">Chats</p>
        <input
          className="history-search"
          type="search"
          placeholder="Search your chats..."
          value={historySearch}
          onChange={(event) => setHistorySearch(event.target.value)}
          aria-label="Search chat history"
        />
        <div className="history-list">
          {filteredChats.map((chat) => (
            <div
              key={chat.id}
              className={`history-item ${
                activeId === chat.id ? "history-item-active" : ""
              }`}
            >
              <button
                type="button"
                className="history-select"
                onClick={() => openChat(chat.id)}
                title={chat.title}
              >
                <span className="history-title">{chat.title}</span>
              </button>
              <button
                type="button"
                className="history-delete"
                title="Delete chat"
                aria-label={`Delete ${chat.title}`}
                onClick={(event) => removeChat(event, chat.id)}
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="sidebar-bottom">
          <button type="button" className="theme-toggle" disabled={loading} onClick={togglePrivateMode}>
            {privateMode ? "Temporary chat: on" : "Start temporary chat"}
          </button>
          <button type="button" className="theme-toggle" onClick={clearHistory}>Clear chats on this device</button>
          <details className="privacy-note"><summary>Privacy</summary>
            <p>Messages and images are sent to our server and AI providers (OpenRouter and the selected model; web searches may use Exa). Voice input may use your browser's speech service.</p>
            <p>Saved chats stay in this browser. Images are not saved to history. Temporary chats are not saved. Signing out clears this account's local chats. Local deletion does not delete provider records. Avoid sensitive information.</p>
          </details>
          <button
            type="button"
            className="theme-toggle"
            onClick={() => {
              setProfileMessage("");
              setProfileOpen(true);
            }}
          >
            👤 My Profile
          </button>
          <button
            className="theme-toggle"
            onClick={() =>
              setTheme((current) => (current === "light" ? "dark" : "light"))
            }
          >
            {theme === "light" ? "☾ Dark mode" : "☀ Light mode"}
          </button>
          <div className="account-info">
            <span className="avatar">
              {(user?.email || "U")[0].toUpperCase()}
            </span>
            <span className="account-email" title={user?.email || ""}>
              {user?.email || "Signed in"}
            </span>
          </div>
          <button className="theme-toggle" onClick={signOut}>
            Sign out & clear local chats
          </button>
        </div>
      </aside>
      <main className="main-panel">
        <header className="topbar">
          <button
            type="button"
            className="sidebar-toggle"
            onClick={() => {
              if (window.matchMedia("(max-width: 760px)").matches) {
                setMobileSidebarOpen((open) => !open);
              } else {
                setSidebarCollapsed((collapsed) => !collapsed);
              }
            }}
            aria-label="Toggle chat history"
            title="Show or hide chat history"
          >
            ☰
          </button>
          <div className="topbar-search">
            <span aria-hidden="true">⌕</span>
            <input
              type="search"
              aria-label="Search chats and prompts"
              placeholder="Search chats, prompts, or anything..."
              value={historySearch}
              onChange={(event) => setHistorySearch(event.target.value)}
            />
          </div>
          <div className="topbar-brand">
            <TaviroLogo className="brand-mark topbar-mark" />
            <strong>Taviro<span className="brand-ai">-ai</span></strong>
          </div>
          <div className="topbar-actions">
            <button type="button" className="model-pill" title="Selected AI model">
              <span className="model-spark">✦</span> Taviro AI <span aria-hidden="true">⌄</span>
            </button>
            <button
              type="button"
              className="top-icon-button"
              aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
              title="Change theme"
              onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
            >{theme === "light" ? "☾" : "☀"}</button>
            <span className="status-label"><span className="status-dot" /> Online</span>
          </div>
        </header>
        <section
          className={`chat-stage ${messages.length === 0 ? "chat-stage-empty" : ""}`}
        >
          <div className="messages-viewport" ref={viewportRef}>
            {messages.length === 0 ? (
              <div className="welcome-screen">
                <TaviroOrb />
                <h1>
                  {"Ready to Create Something New?".split(" ").map((word, index) => (
                    <span key={word + index}>
                      <span
                        className="tv-word"
                        style={{ animationDelay: `${0.12 + index * 0.09}s` }}
                      >
                        {word}
                      </span>{" "}
                    </span>
                  ))}
                </h1>
              </div>
            ) : (
              <div className="message-list">
                {messages.map((message) => (
                  <article
                    key={message.id}
                    className={`message-row message-${message.role}`}
                  >
                    <div className="message-avatar">
                      {message.role === "assistant" ? "T." : "You"}
                    </div>
                    <div className="message-body">
                      <div className="message-heading">
                        <strong className="message-author">
                          {message.role === "assistant" ? "Taviro" : "You"}
                        </strong>
                        {message.role === "assistant" && (
                          <div className="taviro-message-actions">
                            <button
                              type="button"
                              className="taviro-voice-button"
                              onClick={() => speakReply(message)}
                              title={
                                speakingId === message.id
                                  ? "Stop speaking"
                                  : "Read answer aloud"
                              }
                              aria-label={
                                speakingId === message.id
                                  ? "Stop speaking"
                                  : "Read answer aloud"
                              }
                            >
                              {speakingId === message.id ? "⏹ Stop" : "🔊 Listen"}
                            </button>
                            <CopyButton
                              text={message.content}
                              label="Copy text"
                              className="taviro-answer-copy"
                            />
                          </div>
                        )}
                      </div>
                      <div className="message-content">
                        {message.imagePreview && (
                          <img
                            className="taviro-message-image"
                            src={message.imagePreview}
                            alt="Uploaded by user"
                          />
                        )}
                        {message.role === "assistant" ? (
                          <MessageMarkdown content={message.content} />
                        ) : (
                          <div className="taviro-user-text">
                            {message.content}
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
                {loading && (
                  <div className="message-row message-assistant">
                    <div className="message-avatar">T.</div>
                    <div className="message-body">
                      <strong className="message-author">Taviro</strong>
                      <div className="taviro-thinking">
                        <span />
                        <span />
                        <span />
                        <span className="thinking-label">Thinking...</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          <div className="composer-wrap">
            {messages.length === 0 && (
              <div className="welcome-chips">
                {MARQUEE_ROWS.map((row, rowIndex) => (
                  <div
                    className={`tv-row ${rowIndex === 1 ? "tv-row-rev" : ""}`}
                    key={rowIndex}
                    style={rowIndex === 2 ? { animationDuration: "46s" } : undefined}
                  >
                    {[...row, ...row, ...row, ...row].map((chip, chipIndex) => (
                      <button
                        type="button"
                        className="welcome-chip"
                        key={chip.label + chipIndex}
                        aria-hidden={chipIndex >= row.length ? "true" : undefined}
                        tabIndex={chipIndex >= row.length ? -1 : undefined}
                        onClick={() => {
                          setInput(chip.prompt);
                          inputRef.current?.focus();
                        }}
                      >
                        {chip.label} <span aria-hidden="true">{chip.icon}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
            {error && (
              <div className="inline-error" role="alert">
                <span>{error}</span>
                <button
                  type="button"
                  aria-label="Dismiss error"
                  onClick={() => setError("")}
                >
                  ×
                </button>
              </div>
            )}
            {selectedImage && (
              <div className="taviro-image-preview">
                <img
                  src={selectedImage.dataUrl}
                  alt="Selected image preview"
                />
                <div className="taviro-image-preview-info">
                  <strong>Image ready</strong>
                  <span>{selectedImage.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedImage(null)}
                  aria-label="Remove selected image"
                  title="Remove image"
                >
                  ×
                </button>
              </div>
            )}
            {imageBusy && (
              <div className="taviro-image-processing">
                Preparing image…
              </div>
            )}
            <form className="composer" onSubmit={sendMessage}>
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                className="taviro-hidden-file-input"
                onChange={chooseImage}
                tabIndex={-1}
                aria-label="Choose an image from gallery"
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                className="taviro-hidden-file-input"
                onChange={chooseImage}
                tabIndex={-1}
                aria-label="Take a photo with camera"
              />
              <div className="taviro-attachment-menu-wrap">
                <button
                  type="button"
                  className="taviro-plus-button"
                  title="More options"
                  aria-label="Open attachment options"
                  aria-haspopup="menu"
                  aria-expanded={attachmentMenuOpen}
                  disabled={loading || imageBusy}
                  onClick={() => setAttachmentMenuOpen((open) => !open)}
                >
                  <ClipIcon />
                </button>
                {attachmentMenuOpen && (
                  <div className="taviro-attachment-menu" role="menu" aria-label="Attachment options">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAttachmentMenuOpen(false);
                        galleryInputRef.current?.click();
                      }}
                    >
                      <span aria-hidden="true">🖼️</span> Gallery
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setAttachmentMenuOpen(false);
                        cameraInputRef.current?.click();
                      }}
                    >
                      <span aria-hidden="true">📷</span> Camera
                    </button>
                    <div className="taviro-attachment-language">
                      <label htmlFor="taviro-composer-language">Voice language</label>
                      <select
                        id="taviro-composer-language"
                        value={voiceLanguage}
                        onChange={(event) => setVoiceLanguage(event.target.value)}
                        aria-label="Voice language"
                      >
                        <option value="hi-IN">हिंदी</option>
                        <option value="en-IN">English (India)</option>
                        <option value="en-US">English (US)</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage(event);
                  }
                }}
                placeholder="Ask Anything..."
                rows={1}
                aria-label="Message Taviro"
              />

              <button
                type="button"
                className={`taviro-mic-button ${
                  isListening ? "taviro-mic-active" : ""
                }`}
                onClick={startVoiceInput}
                disabled={loading || imageBusy}
                title={isListening ? "Stop listening" : "Speak your message"}
                aria-label={
                  isListening ? "Stop voice input" : "Start voice input"
                }
              >
                {isListening ? "⏹" : <MicIcon />}
              </button>
              <button
                className="send-button"
                type="submit"
                disabled={
                  (!input.trim() && !selectedImage) || loading || imageBusy
                }
                aria-label="Send message"
                title="Send message"
              >
                ↑
              </button>
            </form>
            {isListening && (
              <p className="taviro-listening-status">
                🔴 Listening… bolo, phir mic button dabakar stop karo.
              </p>
            )}
            {messages.length === 0 ? (
              <div className="tool-cards">
                {TOOL_CARDS.map((card) => (
                  <button
                    type="button"
                    className="tool-card"
                    key={card.title}
                    onClick={() => {
                      setInput(card.prompt);
                      inputRef.current?.focus();
                    }}
                  >
                    <span className="tool-card-top">
                      <span className="tool-card-icon" aria-hidden="true">{card.icon}</span>
                      <span className="tool-card-tag">{card.tag}</span>
                    </span>
                    <b>{card.title}</b>
                    <small>{card.text}</small>
                  </button>
                ))}
              </div>
            ) : (
              <p className="composer-note">
                Taviro can make mistakes. Check important information.
              </p>
            )}
          </div>
        </section>
      </main>
      <aside className="right-rail" aria-label="AI tools and popular prompts">
        <section className="rail-card">
          <div className="rail-heading"><span>✣ AI Tools</span><button type="button" onClick={() => setInput("Help me explore the tools available in Taviro AI.")}>See all</button></div>
          <button type="button" className="rail-tool" onClick={() => setInput("Help me create an image. Ask me what image I want.")}><span className="rail-icon icon-blue">▧</span><span><b>Image Generator</b><small>Create stunning images</small></span></button>
          <button type="button" className="rail-tool" onClick={() => setInput("Help me analyze a document. I will attach the file or paste its contents.")}><span className="rail-icon icon-red">▤</span><span><b>Document Analyzer</b><small>Summarize and analyze files</small></span></button>
          <button type="button" className="rail-tool" onClick={() => setInput("Search the web for the latest information about: ")}><span className="rail-icon icon-purple">⌕</span><span><b>Web Search</b><small>Explore current information</small></span></button>
          <button type="button" className="rail-tool" onClick={() => setInput("Summarize this YouTube video: ")}><span className="rail-icon icon-red">▶</span><span><b>YouTube Summary</b><small>Summarize video content</small></span></button>
          <button type="button" className="rail-tool" onClick={() => setInput("Help me write, debug, or explain this code: ")}><span className="rail-icon icon-cyan">‹/›</span><span><b>Code Helper</b><small>Write, debug and explain</small></span></button>
        </section>
        <section className="rail-card prompts-card">
          <div className="rail-heading"><span>▣ Popular Prompts</span><button type="button" onClick={() => setInput("Suggest useful prompts for study, coding, and productivity.")}>See all</button></div>
          <button type="button" className="rail-prompt" onClick={() => setInput("Explain a difficult topic in simple words with examples.")}><span className="rail-icon icon-purple">✧</span><span><b>Explain a topic</b><small>Make it simple and easy</small></span></button>
          <button type="button" className="rail-prompt" onClick={() => setInput("Create a realistic study plan for my upcoming exams.")}><span className="rail-icon icon-green">▦</span><span><b>Create a study plan</b><small>Plan your learning</small></span></button>
          <button type="button" className="rail-prompt" onClick={() => setInput("Draft a professional email about: ")}><span className="rail-icon icon-amber">✉</span><span><b>Write an email</b><small>Professional email format</small></span></button>
          <button type="button" className="rail-prompt" onClick={() => setInput("Give me practical mini-project ideas for a CSE student.")}><span className="rail-icon icon-purple">✣</span><span><b>Generate project ideas</b><small>Unique and practical ideas</small></span></button>
        </section>
      </aside>
      <div className="made-by-credit">
        Made by <span>Harsh Raj</span> ✦
      </div>
      {profileOpen && (
        <div
          className="taviro-profile-overlay"
          onClick={() => setProfileOpen(false)}
        >
          <section
            className="taviro-profile-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="taviro-profile-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="taviro-profile-heading">
              <div>
                <span className="taviro-profile-kicker">YOUR ACCOUNT</span>
                <h2 id="taviro-profile-title">My Profile</h2>
                <p>Manage your Taviro account details.</p>
              </div>
              <button
                type="button"
                className="taviro-profile-close"
                aria-label="Close profile"
                onClick={() => setProfileOpen(false)}
              >
                ×
              </button>
            </div>
            <div className="taviro-profile-avatar">
              {accountName.charAt(0).toUpperCase()}
            </div>
            <form className="taviro-profile-form" onSubmit={saveProfile}>
              <label htmlFor="taviro-display-name">Display name</label>
              <input
                id="taviro-display-name"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                placeholder="Enter your name"
                maxLength={60}
                required
              />
              <label htmlFor="taviro-profile-email">Email address</label>
              <input
                id="taviro-profile-email"
                value={user?.email || ""}
                readOnly
              />
              <label>User ID</label>
              <div className="taviro-profile-id">
                <span>{user?.id || "Unavailable"}</span>
                <CopyButton text={user?.id || ""} label="Copy ID" />
              </div>
              <label>Account created</label>
              <div className="taviro-profile-detail">
                {user?.created_at
                  ? new Date(user.created_at).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "Not available"}
              </div>
              {profileMessage && (
                <p className="taviro-profile-message" role="status">
                  {profileMessage}
                </p>
              )}
              <div className="taviro-profile-actions">
                <button
                  type="button"
                  className="taviro-profile-cancel"
                  onClick={() => setProfileOpen(false)}
                >
                  Close
                </button>
                <button
                  type="submit"
                  className="taviro-profile-save"
                  disabled={profileSaving}
                >
                  {profileSaving ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
