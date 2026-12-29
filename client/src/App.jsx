import { useCallback, useEffect, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { supabase } from "../supabaseClient";
import AuthPage from "./AuthPage";
import { serializableChats, clearLocalChats } from "./chatStorage";
import DesignStudio from "./DesignStudio";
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
    try {
      return document.execCommand("copy");
    } finally {
      textarea.remove();
    }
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
function MicIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5 11a7 7 0 0014 0M12 18v3" />
    </svg>
  );
}
const TOOL_CARDS = [
 {title:"Write & create",icon:"✎",color:"blue",short:"Ideas, drafts, stories",text:"Draft emails, stories, proposals and social posts.",prompt:"Help me write a professional email about "},
 {title:"Code & debug",icon:"</>",color:"aqua",short:"Build with confidence",text:"Explain, review and improve your code.",prompt:"Help me debug this code: "},
 {title:"Learn & study",icon:"▤",color:"amber",short:"Break down complex topics",text:"Study plans, summaries, explanations and quizzes.",prompt:"Explain this topic in simple steps: "},
 {title:"Image analysis",icon:"▧",color:"lilac",short:"Explore visual details",text:"Attach an image and ask about its contents.",prompt:"Help me analyze this image."},
 {title:"Research & explore",icon:"◎",color:"aqua",short:"Research",text:"Ask for current information and sources.",prompt:"Web search: Research this topic and list sources: "},
 {title:"Plan & brainstorm",icon:"✦",color:"blue",short:"Brainstorm",text:"Develop a plan, brainstorm ideas or outline slides.",prompt:"Help me make a step-by-step plan for "},
 {title:"Image prompt writer",icon:"✧",color:"lilac",short:"Image prompts",text:"Write detailed prompts for image tools (text only).",prompt:"Help me write a detailed image-generation prompt for "},
 {title:"Video & document summary",icon:"▤",color:"amber",short:"Summarize",text:"Paste text or a transcript to summarize and translate.",prompt:"Summarize these notes or this transcript: "}
];
export default function App() {
  const [session, setSession] = useState(null);
  const [view, setView] = useState("chat");
  const [dialog, setDialog] = useState(null);
  const [greeting] = useState(() => { const hour = new Date().getHours(); return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening"; });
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
        if (_event === "SIGNED_IN") setTheme(localStorage.getItem(THEME_KEY) || "dark");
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
    requestAbort.current?.abort();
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
    requestAbort.current?.abort();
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
    setDialog(null);
    setProfileOpen(false);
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
  useEffect(() => {
    const onKey = e => { if (e.key === "Escape") { setDialog(null); setProfileOpen(false); setAttachmentMenuOpen(false); setMobileSidebarOpen(false); } };
    window.addEventListener("keydown",onKey);
    return () => window.removeEventListener("keydown",onKey);
  }, []);
  useEffect(() => { if (viewportRef.current) viewportRef.current.scrollTop = 0; }, [view]);
  if (!authReady) {
    return <div className="boot-screen">Taviro is loading...</div>;
  }
  if (!session) return <AuthPage />;
  const firstName = String(accountName).trim().split(/\s+/)[0] || "there";
  const currentView = view === "chat" ? (messages.length ? "chat" : "home") : view;
  const navTitle = { home: "Overview", chat: "Conversation", tools: "Explore tools", history: "Chat history", studio: "Design studio" }[currentView];
  const applyPrompt = (prompt) => { setView("chat"); setInput(prompt); setMobileSidebarOpen(false); requestAnimationFrame(() => inputRef.current?.focus()); };
  const switchTheme = () => setTheme(current => current === "light" ? "dark" : "light");
  const openSettings = () => {setDialog("settings"); setMobileSidebarOpen(false)};
  const exportChat = () => {
    const text = messages.map(m => (m.role === "user" ? "You" : "Taviro AI") + "\n" + m.content).join("\n\n");
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], {type:"text/plain;charset=utf-8"}));
    const a = document.createElement("a"); a.href=url; a.download=(activeChat?.title || "Taviro-chat").replace(/[^a-z0-9_-]/gi,"-")+".txt"; a.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  const stopReply = () => {requestRef.current += 1; requestAbort.current?.abort(); setLoading(false)};
  return (
    <div className={`app ${theme === "light" ? "light" : ""} ${sidebarCollapsed ? "collapsed" : ""} ${privateMode ? "temp" : ""}`}>
      <aside className={`sidebar ${mobileSidebarOpen ? "open" : ""}`} aria-label="Workspace navigation">
        <div className="brand"><TaviroLogo/><b>Taviro<span>AI</span></b><button type="button" className="icon sideclose" aria-label="Close navigation" onClick={()=>setMobileSidebarOpen(false)}>×</button></div>
        <button type="button" className="new primary" onClick={()=>{createChat();setView("chat")}}><span>＋</span> New conversation</button>
        <div className="search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search conversations" value={historySearch} onChange={e=>{setHistorySearch(e.target.value);setView("history")}} aria-label="Search chat history"/></div>
        <div className="eyebrow nav-label">WORKSPACE</div>
        <nav>
          <button className={currentView==="home"||currentView==="chat"?"selected":""} onClick={()=>{setView("chat");setMobileSidebarOpen(false)}}><span>⌂</span> Overview</button>
          <button className={currentView==="tools"?"selected":""} onClick={()=>{setView("tools");setMobileSidebarOpen(false)}}><span>◈</span> Explore tools <b>08</b></button>
          <button className={currentView==="studio"?"selected":""} onClick={()=>{setView("studio");setMobileSidebarOpen(false)}}><span>▧</span> Design studio <b>FREE</b></button>
          <button className={currentView==="history"?"selected":""} onClick={()=>{setView("history");setMobileSidebarOpen(false)}}><span>◷</span> Chat history</button>
        </nav>
        <div className="eyebrow nav-label">RECENT CHATS</div>
        <div className="recent-list">{filteredChats.map(chat=><div key={chat.id} className={`recent-row ${activeId===chat.id?"active-recent":""}`}><button type="button" className="history-item" onClick={()=>{openChat(chat.id);setView("chat")}} title={chat.title}><span>◇</span><span className="recent-title">{chat.title}</span></button><button className="delete-chat" aria-label={`Delete ${chat.title}`} onClick={e=>removeChat(e,chat.id)}>×</button></div>)}</div>
        <div className="sidebottom">
          <button className="side-action" disabled={loading} onClick={()=>{togglePrivateMode();setView("chat");setMobileSidebarOpen(false)}}><span>◌</span><div>Temporary chat<small>{privateMode?"On · not saved":"Not saved locally"}</small></div><i className="switch"/></button>
          <button className="side-action" onClick={openSettings}><span>⚙</span> Settings & privacy</button>
          <div className="profile"><div className="avatar">{firstName.slice(0,2).toUpperCase()}</div><div className="profile-name"><b>{accountName}</b><small>Personal workspace</small></div><button aria-label="My profile" className="icon" onClick={()=>{setProfileMessage("");setProfileOpen(true);setMobileSidebarOpen(false)}}>···</button></div>
        </div>
      </aside>
      <button className={`shade ${mobileSidebarOpen?"open":""}`} aria-label="Close navigation" onClick={()=>setMobileSidebarOpen(false)}/>
      <main className="main">
        <header><div className="head-left"><button className="icon" aria-label="Toggle navigation" onClick={()=>window.matchMedia("(max-width:760px)").matches?setMobileSidebarOpen(v=>!v):setSidebarCollapsed(v=>!v)}>☰</button><span className="crumb">Workspace <b>/</b> <strong>{navTitle}</strong></span></div><div className="head-right"><span className="status"><i/> {privateMode?"TEMPORARY":"TAVIRO WORKSPACE"}</span><button aria-label="Switch theme" className="icon" onClick={switchTheme}>{theme==="light"?"☾":"☼"}</button><button className="model" onClick={()=>setDialog("model")}>✦ Taviro AI <span>⌄</span></button></div></header>
        <div className="body" ref={viewportRef}>
          {currentView==="home" && <section className="screen active">
            <div className="hero"><div className="hero-copy"><div className="eyebrow"><i/> A NEW DIMENSION OF AI</div><h1>{greeting},<br/><em>{firstName}.</em></h1><p>What would you like to explore today? Turn a thought into something extraordinary.</p><div className="hero-meta"><span>✦</span> Your space to think, learn and build.</div></div><div className="orb-wrap"><TaviroOrb/><div className="orb-caption">TAVIRO / INTELLIGENCE CORE</div></div></div>
            <div className="quick-head"><div><div className="eyebrow muted">START WITH AN IDEA</div><h2>Find your flow.</h2></div><button className="text-button" onClick={()=>setView("tools")}>Explore all tools ↗</button></div>
            <div className="cards">{TOOL_CARDS.slice(0,4).map(card=><button key={card.title} className="card" onClick={()=>applyPrompt(card.prompt)}><div className={`tile ${card.color}`}>{card.icon}</div><span className="arrow">↗</span><b>{card.title}</b><small>{card.short}</small></button>)}</div>
          </section>}
          {currentView==="chat" && <section className="screen active">
            <div className="chat-title"><div className="eyebrow"><i/> {privateMode?"TEMPORARY CONVERSATION":"CONVERSATION"}</div><div className="chat-title-row"><h2>{activeChat?.title || "New conversation"}</h2><button className="text-button" onClick={exportChat} disabled={!messages.length}>↓ Export chat</button></div></div>
            <div>{messages.map(message=> message.role==="user"?<article key={message.id} className="msg user">{message.imagePreview&&<img className="message-image" src={message.imagePreview} alt="Uploaded image"/>}<div className="user-text">{message.content}</div></article>:<article key={message.id} className="msg answer"><TaviroLogo className="aiimg"/><div className="answer-content"><small>TAVIRO AI</small><MessageMarkdown content={message.content}/><div className="response-actions"><CopyButton text={message.content}/><button onClick={()=>speakReply(message)}>{speakingId===message.id?"⏹ Stop":"◖ Listen"}</button></div></div></article>)}
            {loading&&<div className="msg answer"><TaviroLogo className="aiimg"/><div className="answer-content"><small>TAVIRO AI</small><p className="thinking">Preparing a response<span>…</span></p></div></div>}</div>
          </section>}
          {currentView==="tools" && <section className="screen active"><div className="section-head"><div className="eyebrow"><i/> TAVIRO STUDIO</div><h1>Make ideas <em>move.</em></h1><p>Purpose-built starting points for your everyday tasks.</p></div><div className="toolgrid">{TOOL_CARDS.map(card=><button className="card" key={card.title} onClick={()=>applyPrompt(card.prompt)}><div className={`tile ${card.color}`}>{card.icon}</div><span className="arrow">↗</span><b>{card.title}</b><small>{card.text}</small></button>)}</div><div className="notice">These are guided chat tools. Image prompt writing and presentation outlines use the existing chat model; actual image generation and slide export are not connected.</div></section>}
          {currentView==="history" && <section className="screen active"><div className="section-head"><div className="eyebrow"><i/> YOUR LIBRARY</div><h1>Pick up where <em>you left off.</em></h1><p>Search, reopen and manage conversations stored on this device.</p></div><div className="search history-search-main"><span>⌕</span><input aria-label="Filter conversations" value={historySearch} onChange={e=>setHistorySearch(e.target.value)} placeholder="Filter conversations"/></div>{filteredChats.length?filteredChats.map(chat=><div key={chat.id} className="history-row"><span>◇</span><button onClick={()=>{openChat(chat.id);setView("chat")}}><b>{chat.title}</b><small>{chat.messages.length} messages · {new Date(chat.updatedAt).toLocaleDateString()}</small></button><button className="icon" aria-label={`Delete ${chat.title}`} onClick={e=>removeChat(e,chat.id)}>×</button></div>):<p>No matching conversations.</p>}</section>}
          {currentView==="studio"&&<DesignStudio/>}
        </div>
        {currentView!=="studio"&&<div className="compose-area">
          {error&&<div className="notice error" role="alert"><span>{error}</span><button onClick={()=>setError("")} aria-label="Dismiss error">×</button></div>}
          {selectedImage&&<div className="attach-chip"><img src={selectedImage.dataUrl} alt="Selected image preview"/><span>{selectedImage.name}</span><button onClick={()=>setSelectedImage(null)} aria-label="Remove image">×</button></div>}
          {imageBusy&&<div className="notice">Preparing image…</div>}
          <form className="composer" onSubmit={e=>{setView("chat");sendMessage(e)}}>
            <input type="file" ref={galleryInputRef} accept="image/*" hidden onChange={chooseImage}/><input type="file" ref={cameraInputRef} accept="image/*" capture="environment" hidden onChange={chooseImage}/>
            <textarea ref={inputRef} value={input} onChange={e=>setInput(e.target.value)} aria-label="Message Taviro" rows={2} placeholder="Ask anything. Think out loud." onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();setView("chat");sendMessage(e)}}}/>
            <div className="compose-actions"><div className="composer-left">
              <div className="attachment-wrap"><button type="button" className="icon" aria-label="Open attachment options" disabled={loading||imageBusy} onClick={()=>setAttachmentMenuOpen(v=>!v)}>＋</button>
                {attachmentMenuOpen&&<div className="attachment-menu"><button type="button" onClick={()=>{setAttachmentMenuOpen(false);galleryInputRef.current?.click()}}>▧ Gallery</button><button type="button" onClick={()=>{setAttachmentMenuOpen(false);cameraInputRef.current?.click()}}>◉ Camera</button><label>Voice language<select value={voiceLanguage} onChange={e=>setVoiceLanguage(e.target.value)}><option value="hi-IN">Hindi</option><option value="en-IN">English (India)</option><option value="en-US">English (US)</option></select></label></div>}
              </div>
              <button type="button" className="tool-pill" onClick={()=>{setInput(v=>/^web search:/i.test(v)?v:"Web search: "+v);inputRef.current?.focus()}}>◎ Web search</button>
              <button type="button" className={`icon ${isListening?"listening":""}`} title="Voice input" aria-label={isListening?"Stop voice input":"Start voice input"} disabled={loading||imageBusy} onClick={startVoiceInput}>{isListening?"⏹":<MicIcon/>}</button>
              {privateMode&&<span className="temp-label">Temporary</span>}
            </div>{loading?<button className="send" type="button" aria-label="Stop response" onClick={stopReply}>■</button>:<button className="send" aria-label="Send message" disabled={(!input.trim()&&!selectedImage)||imageBusy} type="submit">↑</button>}</div>
          </form><div className="fineprint">{isListening?"Listening… speak, then tap the microphone to stop.":"Taviro AI may make mistakes. Verify important information."} <span>· Made by Harsh Raj</span></div>
        </div>}
      </main>
      {dialog&&<div className="modal" onClick={()=>setDialog(null)}><section className="dialog glass" role="dialog" aria-modal="true" aria-labelledby="workspace-dialog" onClick={e=>e.stopPropagation()}><div className="dialog-top"><div><div className="eyebrow"><i/> TAVIRO WORKSPACE</div><h2 id="workspace-dialog">{dialog==="settings"?"Settings & privacy":"AI model & modes"}</h2></div><button className="icon" aria-label="Close dialog" onClick={()=>setDialog(null)}>×</button></div>
        {dialog==="settings"?<><div className="dialog-row"><div><b>Appearance</b><small>Light and dark themes</small></div><button onClick={switchTheme}>Switch theme</button></div><div className="dialog-row"><div><b>Voice language</b><small>Speech input and playback</small></div><select aria-label="Voice language" value={voiceLanguage} onChange={e=>setVoiceLanguage(e.target.value)}><option value="hi-IN">Hindi</option><option value="en-IN">English (India)</option><option value="en-US">English (US)</option></select></div><div className="dialog-row"><div><b>Chat data</b><small>Saved on this device</small></div><button onClick={clearHistory}>Clear chats</button></div><div className="dialog-row"><div><b>My profile</b><small>Account details</small></div><button onClick={()=>{setDialog(null);setProfileMessage("");setProfileOpen(true)}}>Manage</button></div><p>Messages and images are sent to our server and AI providers (OpenRouter and the selected model; web searches may use Exa). Voice input may use your browser's speech service.</p><p>Saved chats stay in this browser. Images are not saved to history. Temporary chats are not saved. Signing out clears this account's local chats. Local deletion does not delete provider records. Avoid sensitive information.</p><button className="primary" onClick={signOut}>Sign out & clear local chats</button></>:<><div className="dialog-row"><div><b>✦ Taviro AI</b><small>Configured OpenRouter model</small></div><span>✓</span></div><p>The original server-side model remains configured. Web search is available through the existing backend; image generation is not enabled. Use the free, offline design studio for custom posters.</p></>}
      </section></div>}
      {profileOpen&&<div className="modal" onClick={()=>setProfileOpen(false)}><section role="dialog" aria-modal="true" aria-labelledby="profile-title" className="dialog glass" onClick={e=>e.stopPropagation()}><div className="dialog-top"><div><span className="eyebrow"><i/> YOUR ACCOUNT</span><h2 id="profile-title">My profile</h2></div><button className="icon" aria-label="Close profile" onClick={()=>setProfileOpen(false)}>×</button></div><form className="profile-form" onSubmit={saveProfile}><label>Display name<input value={displayName} onChange={e=>setDisplayName(e.target.value)} maxLength={60} required/></label><label>Email address<input value={user?.email||""} readOnly/></label><label>User ID</label><div className="profile-id"><span>{user?.id||"Unavailable"}</span><CopyButton text={user?.id||""} label="Copy ID"/></div><label>Account created</label><p>{user?.created_at?new Date(user.created_at).toLocaleDateString():"Not available"}</p>{profileMessage&&<p role="status">{profileMessage}</p>}<button className="primary" disabled={profileSaving} type="submit">{profileSaving?"Saving…":"Save changes"}</button></form></section></div>}
    </div>
  );
}
