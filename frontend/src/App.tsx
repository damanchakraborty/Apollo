import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, Bot, Cpu, MessageSquare, RefreshCw,
  Send, Wifi, WifiOff, Plus, Trash2, Power,
  Download, Search, Pencil, X, PanelLeftClose,
  Brain, Image as ImageIcon,
} from "lucide-react";
import "./App.css";

const API = "";

type Model = {
  name: string;
  size: number;
  provider: string;
};

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
  images?: { url: string; mime_type?: string }[];
};

type Conversation = {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
};

type Memory = {
  id: number;
  content: string;
  category: string;
  source: string;
  created_at: number;
  updated_at: number;
};

function App() {
  const [page, setPage] = useState("Chat");

  const [models, setModels] = useState<Model[]>([]);
  const [runningModels, setRunningModels] = useState<any[]>([]);
  const [selectedModel, setSelectedModel] = useState("");

  const [health, setHealth] = useState<any>(null);
  const [apiError, setApiError] = useState("");

  const [downloadModel, setDownloadModel] = useState("");
  const [downloadProgress, setDownloadProgress] = useState<any>(null);
  const [modelAction, setModelAction] = useState("");
  const [modelError, setModelError] = useState("");

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [conversationsLoaded, setConversationsLoaded] = useState(false);

  const [conversationSearch, setConversationSearch] = useState("");
  const [historyCollapsed, setHistoryCollapsed] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [pendingImages, setPendingImages] = useState<string[]>([]);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [chatLoading, setChatLoading] = useState(false);

  // Memory management
  const [memories, setMemories] = useState<Memory[]>([]);
  const [memorySearch, setMemorySearch] = useState("");
  const [memoryContent, setMemoryContent] = useState("");
  const [memoryCategory, setMemoryCategory] = useState("general");
  const [editingMemory, setEditingMemory] = useState<number | null>(null);
  const [memoryLoading, setMemoryLoading] = useState(false);
  const [memoryError, setMemoryError] = useState("");

  const bottomRef = useRef<HTMLDivElement>(null);

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId
  );

  const messages = activeConversation?.messages ?? [];

  const filteredConversations = useMemo(() => {
    const query = conversationSearch.trim().toLowerCase();

    return [...conversations]
      .filter((conversation) => {
        if (!query) return true;

        return (
          conversation.title.toLowerCase().includes(query) ||
          conversation.messages.some((message) =>
            message.content.toLowerCase().includes(query)
          )
        );
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [conversations, conversationSearch]);

  // ------------------------------------------
  // SQLITE CONVERSATION STORAGE
  // ------------------------------------------

  function mapConversation(data: any): Conversation {
    const timestamp = Number(data.updated_at ?? data.updatedAt ?? Date.now());

    return {
      id: data.id,
      title: data.title ?? "New Chat",
      messages: (data.messages ?? []).map((message: any) => ({
        role: message.role,
        content: message.content,
        images: message.images ?? [],
      })),
      updatedAt: timestamp < 100000000000 ? timestamp * 1000 : timestamp,
    };
  }

  async function refreshConversations() {
    try {
      const response = await fetch(`${API}/api/conversations`);
      if (!response.ok) throw new Error(await response.text());

      const data = await response.json();
      const loaded: Conversation[] = (data.conversations ?? []).map(mapConversation);
      setConversations(loaded);
      setActiveConversationId((current) => {
        if (current && loaded.some((item) => item.id === current)) return current;
        return loaded[0]?.id ?? null;
      });
      setApiError("");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Could not load conversations.");
    } finally {
      setConversationsLoaded(true);
    }
  }

  function updateConversation(
    id: string,
    updater: (conversation: Conversation) => Conversation
  ) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === id ? updater(conversation) : conversation
      )
    );
  }

  async function newChat() {
    if (chatLoading || !conversationsLoaded) return;

    try {
      const response = await fetch(`${API}/api/conversations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (!response.ok) throw new Error(await response.text());
      const data = await response.json();
      const conversation = mapConversation(data.conversation ?? data);
      setConversations((current) => [conversation, ...current.filter((item) => item.id !== conversation.id)]);
      setActiveConversationId(conversation.id);
      setPrompt("");
      setPage("Chat");
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Could not create conversation.");
    }
  }

  async function renameConversation(id: string) {
    const conversation = conversations.find((item) => item.id === id);
    if (!conversation) return;

    const newTitle = window.prompt("Rename conversation", conversation.title);
    if (newTitle === null || !newTitle.trim()) return;

    try {
      const response = await fetch(`${API}/api/conversations/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle.trim().slice(0, 80) }),
      });
      if (!response.ok) throw new Error(await response.text());
      updateConversation(id, (item) => ({
        ...item,
        title: newTitle.trim().slice(0, 80),
        updatedAt: Date.now(),
      }));
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Could not rename conversation.");
    }
  }

  async function deleteConversation(id: string) {
    const confirmed = window.confirm("Delete this conversation permanently?");
    if (!confirmed) return;

    try {
      const response = await fetch(`${API}/api/conversations/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!response.ok) throw new Error(await response.text());
      const remaining = conversations.filter((item) => item.id !== id);
      setConversations(remaining);
      if (activeConversationId === id) setActiveConversationId(remaining[0]?.id ?? null);
    } catch (error) {
      setApiError(error instanceof Error ? error.message : "Could not delete conversation.");
    }
  }

  // ------------------------------------------
  // MEMORY MANAGEMENT
  // ------------------------------------------

  async function refreshMemories() {
    try {
      const response = await fetch(
        `${API}/api/memories?search=${encodeURIComponent(memorySearch)}`
      );

      if (!response.ok) throw new Error(await response.text());

      const data = await response.json();
      setMemories(data.memories ?? []);
      setMemoryError("");
    } catch (error) {
      setMemoryError(
        error instanceof Error ? error.message : "Could not load memories."
      );
    }
  }

  async function saveMemory() {
    const content = memoryContent.trim();
    if (!content || memoryLoading) return;

    setMemoryLoading(true);
    setMemoryError("");

    try {
      const isEditing = editingMemory !== null;

      const response = await fetch(
        isEditing
          ? `${API}/api/memories/${editingMemory}`
          : `${API}/api/memories`,
        {
          method: isEditing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            content,
            category: memoryCategory,
          }),
        }
      );

      if (!response.ok) throw new Error(await response.text());

      setMemoryContent("");
      setMemoryCategory("general");
      setEditingMemory(null);
      await refreshMemories();
    } catch (error) {
      setMemoryError(
        error instanceof Error ? error.message : "Could not save memory."
      );
    } finally {
      setMemoryLoading(false);
    }
  }

  function startEditingMemory(memory: Memory) {
    setEditingMemory(memory.id);
    setMemoryContent(memory.content);
    setMemoryCategory(memory.category);
  }

  function cancelMemoryEdit() {
    setEditingMemory(null);
    setMemoryContent("");
    setMemoryCategory("general");
  }

  async function deleteMemory(id: number) {
    if (!window.confirm("Permanently delete this memory?")) return;

    try {
      const response = await fetch(`${API}/api/memories/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) throw new Error(await response.text());

      if (editingMemory === id) cancelMemoryEdit();
      await refreshMemories();
    } catch (error) {
      setMemoryError(
        error instanceof Error ? error.message : "Could not delete memory."
      );
    }
  }

  // ------------------------------------------
  // SYSTEM STATUS
  // ------------------------------------------

  async function refreshHealth() {
    try {
      const response = await fetch(`${API}/api/health`);
      if (!response.ok) throw new Error();

      setHealth(await response.json());
      setApiError("");
    } catch {
      setHealth(null);
      setApiError("Cannot connect to APOLLO backend.");
    }
  }

  // ------------------------------------------
  // MODEL MANAGEMENT
  // ------------------------------------------

  async function refreshModels() {
    try {
      const [installedResponse, runningResponse] = await Promise.all([
        fetch(`${API}/api/models`),
        fetch(`${API}/api/models/running`),
      ]);

      if (!installedResponse.ok || !runningResponse.ok) {
        throw new Error("Unable to retrieve model information.");
      }

      const installed = await installedResponse.json();
      const running = await runningResponse.json();
      const installedModels = installed.models ?? [];

      setModels(installedModels);
      setRunningModels(running.models ?? []);

      setSelectedModel((current) => {
        if (installedModels.some((m: Model) => m.name === current)) {
          return current;
        }

        return installedModels[0]?.name ?? "";
      });

      setModelError("");
    } catch (error) {
      setModelError(
        error instanceof Error ? error.message : "Model refresh failed."
      );
    }
  }

  async function pullModel() {
    const name = downloadModel.trim();
    if (!name || modelAction) return;

    setModelAction("pull");
    setDownloadProgress({ status: "Starting download..." });
    setModelError("");

    try {
      const response = await fetch(`${API}/api/models/pull`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: name }),
      });

      if (!response.ok) throw new Error(await response.text());
      if (!response.body) throw new Error("No download stream received.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const line = event
            .split("\n")
            .find((part) => part.startsWith("data: "));

          if (!line) continue;

          const data = line.slice(6);
          if (data === "[DONE]") continue;

          const progress = JSON.parse(data);
          if (progress.error) throw new Error(progress.error);

          setDownloadProgress(progress);
        }
      }

      setDownloadProgress({
        status: "Download complete",
        completed: true,
      });

      setDownloadModel("");
      await refreshModels();
    } catch (error) {
      setModelError(
        error instanceof Error ? error.message : "Download failed."
      );
    } finally {
      setModelAction("");
    }
  }

  async function unloadModel(name: string) {
    if (modelAction) return;

    setModelAction(`unload:${name}`);
    setModelError("");

    try {
      const response = await fetch(`${API}/api/models/unload`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: name }),
      });

      if (!response.ok) throw new Error(await response.text());
      await refreshModels();
    } catch (error) {
      setModelError(
        error instanceof Error ? error.message : "Unload failed."
      );
    } finally {
      setModelAction("");
    }
  }

  async function deleteModel(name: string) {
    if (modelAction) return;

    if (!window.confirm(`Permanently delete ${name}? This cannot be undone.`)) {
      return;
    }

    setModelAction(`delete:${name}`);
    setModelError("");

    try {
      const response = await fetch(`${API}/api/models/delete`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: name }),
      });

      if (!response.ok) throw new Error(await response.text());

      if (selectedModel === name) setSelectedModel("");
      await refreshModels();
    } catch (error) {
      setModelError(
        error instanceof Error ? error.message : "Delete failed."
      );
    } finally {
      setModelAction("");
    }
  }

  function formatSize(bytes: number) {
    if (!bytes) return "Unknown size";
    return `${(bytes / (1024 ** 3)).toFixed(2)} GB`;
  }

  function progressPercent(progress: any) {
    if (!progress?.total || !progress?.completed) return 0;

    return Math.min(
      100,
      Math.round((progress.completed / progress.total) * 100)
    );
  }

  // ------------------------------------------
  // CHAT
  // ------------------------------------------

  async function sendMessage() {
    const text = prompt.trim();
    const sendingImages = [...pendingImages];

    if ((!text && sendingImages.length === 0) || chatLoading || !selectedModel || !conversationsLoaded) {
      return;
    }

    let conversation = activeConversation;

    if (!conversation) {
      try {
        const createResponse = await fetch(`${API}/api/conversations`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        });
        if (!createResponse.ok) throw new Error(await createResponse.text());
        const created = await createResponse.json();
        conversation = mapConversation(created.conversation ?? created);
        setConversations((current) => [conversation!, ...current]);
        setActiveConversationId(conversation.id);
      } catch (error) {
        setApiError(error instanceof Error ? error.message : "Could not create conversation.");
        return;
      }
    }

    const conversationId = conversation.id;
    const updatedMessages: ChatMessage[] = [
      ...conversation.messages,
      {
        role: "user",
        content: text,
        images: sendingImages.map((url) => ({ url })),
      },
      { role: "assistant", content: "" },
    ];

    updateConversation(conversationId, (item) => ({
      ...item,
      messages: updatedMessages,
      updatedAt: Date.now(),
    }));

    setPrompt("");
    setPendingImages([]);
    setChatLoading(true);
    setApiError("");

    try {
      const response = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: "ollama",
          model: selectedModel,
          conversation_id: conversationId,
          message: text,
          images: sendingImages,
        }),
      });

      if (!response.ok) throw new Error(await response.text());
      if (!response.body) throw new Error("No response stream received.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let answer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const event of events) {
          const line = event.split("\n").find((part) => part.startsWith("data: "));
          if (!line) continue;

          const data = line.slice(6);
          if (data === "[DONE]") continue;

          const chunk = JSON.parse(data);
          if (chunk.error) throw new Error(chunk.error);
          answer += chunk.content ?? "";

          updateConversation(conversationId, (item) => ({
            ...item,
            messages: [
              ...item.messages.slice(0, -1),
              { role: "assistant", content: answer },
            ],
            updatedAt: Date.now(),
          }));
        }
      }

      await refreshConversations();
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Chat failed.";
      setApiError(errorMessage);
      updateConversation(conversationId, (item) => ({
        ...item,
        messages: [
          ...item.messages.slice(0, -1),
          { role: "assistant", content: `Error: ${errorMessage}` },
        ],
      }));
    } finally {
      setChatLoading(false);
    }
  }

  // ------------------------------------------
  // EFFECTS
  // ------------------------------------------

  useEffect(() => {
    refreshHealth();
    refreshModels();
    refreshConversations();
  }, []);

  useEffect(() => {
    if (page === "Models") refreshModels();
    if (page === "Memories") refreshMemories();
  }, [page]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const online = health?.status === "online";

  // ------------------------------------------
  // INTERFACE
  // ------------------------------------------

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon"><Bot size={24} /></div>
          <div>
            <strong>APOLLO</strong>
            <span>Personal AI platform</span>
          </div>
        </div>

        <div className="nav-label">WORKSPACE</div>

        {[
          { name: "Chat", icon: MessageSquare },
          { name: "Memories", icon: Brain },
          { name: "Models", icon: Cpu },
          { name: "System", icon: Activity },
        ].map((item) => {
          const Icon = item.icon;

          return (
            <button
              key={item.name}
              className={`nav-item ${page === item.name ? "active" : ""}`}
              onClick={() => setPage(item.name)}
            >
              <Icon size={18} />
              {item.name}
            </button>
          );
        })}

        <div className="sidebar-bottom">
          <div className="connection">
            <span className={`status-dot ${online ? "online" : ""}`} />
            {online ? "APOLLO online" : "Disconnected"}
          </div>
          <div className="version">APOLLO v0.4.0 · Local instance</div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div className="breadcrumb">APOLLO <span>/</span> {page}</div>

          <button
            className="icon-button"
            onClick={() => {
              refreshHealth();
              refreshModels();
            }}
            title="Refresh"
          >
            <RefreshCw size={17} />
          </button>
        </header>

        {apiError && <div className="error-banner">{apiError}</div>}

        {/* CHAT */}

        {page === "Chat" && (
          <section className={`chat-layout ${historyCollapsed ? "history-hidden" : ""}`}>
            {!historyCollapsed && (
              <aside className="history-panel">
                <div className="history-header">
                  <strong>Conversations</strong>
                  <button
                    className="history-icon-button"
                    onClick={() => setHistoryCollapsed(true)}
                    title="Hide conversation history"
                  >
                    <PanelLeftClose size={17} />
                  </button>
                </div>

                <button className="new-chat-button" onClick={newChat} disabled={!conversationsLoaded || chatLoading}>
                  <Plus size={16} />
                  New chat
                </button>

                <div className="history-search">
                  <Search size={15} />
                  <input
                    value={conversationSearch}
                    onChange={(e) => setConversationSearch(e.target.value)}
                    placeholder="Search conversations..."
                  />
                  {conversationSearch && (
                    <button onClick={() => setConversationSearch("")}>
                      <X size={13} />
                    </button>
                  )}
                </div>

                <div className="history-list">
                  <div className="history-label">RECENT</div>

                  {filteredConversations.length === 0 ? (
                    <div className="history-empty">
                      {conversations.length === 0
                        ? "No conversations yet."
                        : "No matching conversations."}
                    </div>
                  ) : (
                    filteredConversations.map((conversation) => (
                      <div
                        key={conversation.id}
                        className={`history-item ${
                          activeConversationId === conversation.id ? "selected" : ""
                        }`}
                      >
                        <button
                          className="history-select"
                          onClick={() => setActiveConversationId(conversation.id)}
                        >
                          <MessageSquare size={15} />
                          <span>{conversation.title}</span>
                        </button>

                        <div className="history-actions">
                          <button
                            onClick={() => renameConversation(conversation.id)}
                            title="Rename"
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            onClick={() => deleteConversation(conversation.id)}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="history-footer">
                  {conversations.length} saved conversation
                  {conversations.length === 1 ? "" : "s"}
                </div>
              </aside>
            )}

            <div className="chat-workspace">
            <br></br>
              <div className="chat-heading">
                <div className="chat-heading-title">
                  {historyCollapsed && (
                    <button
                      className="icon-button"
                      onClick={() => setHistoryCollapsed(false)}
                      title="Show conversation history"
                    >
                      <PanelLeftClose size={17} />
                    </button>
                  )}

                  <div>
                    <h1>{activeConversation?.title ?? "New Chat"}</h1>
                    <p>Talk to your locally hosted models.</p>
                  </div>
                </div>

                <div className="model-select">
                  <Cpu size={16} />
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                  >
                    {models.map((m) => (
                      <option key={m.name} value={m.name}>{m.name}</option>
                    ))}
                    {!models.length && <option value="">No models installed</option>}
                  </select>
                </div>
              </div>

              <div className="messages">
                {messages.length === 0 ? (
                  <div className="welcome">
                    <div className="welcome-icon"><Bot size={34} /></div>
                    <h2>What can I help you with?</h2>
                    <p>APOLLO is ready to work with your local AI models.</p>

                    <div className="suggestions">
                      <button onClick={() => setPrompt("Introduce yourself.")}>
                        Introduce yourself
                      </button>
                      <button onClick={() => setPrompt("Help me write Python code.")}>
                        Help me write code
                      </button>
                    </div>
                  </div>
                ) : (
                  messages.map((message, index) => (
                    <div className={`message ${message.role}`} key={index}>
                      <div className="avatar">
                        {message.role === "user" ? "You" : <Bot size={18} />}
                      </div>

                      <div className="message-content">
                        <div className="message-role">
                          {message.role === "user" ? "You" : "APOLLO"}
                        </div>
                        {message.images?.length ? (
                          <div className="apollo-message-images">
                            {message.images.map((img, imageIndex) => (
                              <img key={imageIndex} src={img.url.startsWith("data:") ? img.url : `${API}${img.url}`} alt="Attached image" />
                            ))}
                          </div>
                        ) : null}
                        <div className="message-text">
                          {message.content || (chatLoading ? "Thinking..." : "")}
                        </div>
                      </div>
                    </div>
                  ))
                )}

                <div ref={bottomRef} />
              </div>

              <div className="composer-wrap">
                {pendingImages.length > 0 && <div className="apollo-image-previews">{pendingImages.map((src, i) => <div key={i}><img src={src} alt="Preview"/><button type="button" onClick={() => setPendingImages(prev => prev.filter((_, index) => index !== i))}><X size={14}/></button></div>)}</div>}
                <div className="composer">
                  <input ref={imageInputRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" multiple hidden onChange={async (e) => {
                    const input = e.currentTarget;
                    const files = Array.from(input.files ?? []);
                    if (files.length + pendingImages.length > 8) {
                      setApiError("Maximum 8 images per message.");
                      input.value = "";
                      return;
                    }

                    try {
                      const converted = await Promise.all(files.map(file => new Promise<string>((resolve, reject) => {
                        if (file.size > 10 * 1024 * 1024) {
                          reject(new Error(`${file.name} exceeds 10 MB`));
                          return;
                        }
                        const reader = new FileReader();
                        reader.onload = () => resolve(String(reader.result));
                        reader.onerror = () => reject(new Error(`Could not read ${file.name}`));
                        reader.readAsDataURL(file);
                      })));
                      setPendingImages(prev => [...prev, ...converted]);
                      setApiError("");
                    } catch (error) {
                      setApiError(error instanceof Error ? error.message : "Could not load selected image.");
                    } finally {
                      input.value = "";
                    }
                  }} />
                  <button type="button" title="Attach images" onClick={() => imageInputRef.current?.click()} disabled={chatLoading}><ImageIcon size={18}/></button>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                    placeholder="Message APOLLO..."
                    rows={1}
                  />

                  <button
                    onClick={sendMessage}
                    disabled={chatLoading || (!prompt.trim() && pendingImages.length === 0) || !selectedModel || !conversationsLoaded}
                  >
                    <Send size={18} />
                  </button>
                </div>

                <div className="composer-hint">
                  Enter to send · Shift + Enter for a new line
                </div>
              </div>
            </div>
          </section>
        )}

        {/* MEMORIES */}

        {page === "Memories" && (
          <section className="content-page">
            <div className="page-title-row">
              <div>
                <h1>Long-term Memories</h1>
                <p className="subheading">
                  Information APOLLO can remember and use across conversations.
                </p>
              </div>

              <button className="secondary-button" onClick={refreshMemories}>
                <RefreshCw size={15} /> Refresh
              </button>
            </div>

            {memoryError && (
              <div className="error-banner">{memoryError}</div>
            )}

            <div className="section-card">
              <div className="card-heading">
                <div>
                  <strong>{editingMemory !== null ? "Edit memory" : "Add a memory"}</strong>
                  <span>Memories are stored locally in SQLite.</span>
                </div>
              </div>

              <textarea
                value={memoryContent}
                onChange={(e) => setMemoryContent(e.target.value)}
                placeholder="For example: I prefer using fish shell on Arch Linux."
                rows={4}
                maxLength={2000}
              />

              <div className="download-form">
                <select
                  value={memoryCategory}
                  onChange={(e) => setMemoryCategory(e.target.value)}
                >
                  <option value="general">General</option>
                  <option value="preferences">Preferences</option>
                  <option value="personal">Personal</option>
                  <option value="work">Work and projects</option>
                  <option value="technical">Technical</option>
                  <option value="goals">Goals</option>
                </select>

                <button
                  className="primary-button"
                  onClick={saveMemory}
                  disabled={!memoryContent.trim() || memoryLoading}
                >
                  <Plus size={16} />
                  {memoryLoading
                    ? "Saving..."
                    : editingMemory !== null
                      ? "Update memory"
                      : "Save memory"}
                </button>

                {editingMemory !== null && (
                  <button className="secondary-button" onClick={cancelMemoryEdit}>
                    Cancel
                  </button>
                )}
              </div>
            </div>

            <div className="section-card">
              <div className="card-heading">
                <div>
                  <strong>Stored memories</strong>
                  <span>{memories.length} memories found</span>
                </div>
              </div>

              <div className="history-search">
                <Search size={15} />
                <input
                  value={memorySearch}
                  onChange={(e) => setMemorySearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") refreshMemories();
                  }}
                  placeholder="Search memories..."
                />
                <button onClick={refreshMemories}>Search</button>
              </div>

              {memories.length === 0 ? (
                <div className="empty-state">No memories stored yet.</div>
              ) : (
                memories.map((memory) => (
                  <div className="managed-model" key={memory.id}>
                    <div className="model-icon">
                      <Brain size={20} />
                    </div>

                    <div className="model-info">
                      <strong>{memory.content}</strong>
                      <span>{memory.category} · {memory.source}</span>
                      <small>
                        Updated {new Date(memory.updated_at * 1000).toLocaleString()}
                      </small>
                    </div>

                    <div className="model-actions">
                      <button
                        className="secondary-button"
                        onClick={() => startEditingMemory(memory)}
                      >
                        <Pencil size={14} /> Edit
                      </button>

                      <button
                        className="danger-button"
                        onClick={() => deleteMemory(memory.id)}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* MODELS */}

        {page === "Models" && (
          <section className="content-page models-page">
            <div className="page-title-row">
              <div>
                <h1>Model Management</h1>
                <p className="subheading">
                  Download, monitor and manage your AI models.
                </p>
              </div>
              <button className="secondary-button" onClick={refreshModels}>
                <RefreshCw size={15} /> Refresh
              </button>
            </div>

            {modelError && <div className="error-banner">{modelError}</div>}

            <div className="section-card download-card">
              <div className="card-heading">
                <div>
                  <strong>Download a model</strong>
                  <span>Enter an Ollama model name, for example llama3.2:3b</span>
                </div>
              </div>

              <div className="download-form">
                <input
                  value={downloadModel}
                  onChange={(e) => setDownloadModel(e.target.value)}
                  placeholder="Enter model name..."
                  disabled={modelAction === "pull"}
                />
                <button
                  className="primary-button"
                  onClick={pullModel}
                  disabled={!downloadModel.trim() || !!modelAction}
                >
                  <Download size={16} /> Download
                </button>
              </div>

              {downloadProgress && (
                <div className="progress-area">
                  <div className="progress-label">
                    <span>{downloadProgress.status ?? "Downloading..."}</span>
                    <span>
                      {downloadProgress.completed === true
                        ? "100%"
                        : `${progressPercent(downloadProgress)}%`}
                    </span>
                  </div>

                  <div className="progress-track">
                    <div
                      className="progress-fill"
                      style={{
                        width: `${
                          downloadProgress.completed === true
                            ? 100
                            : progressPercent(downloadProgress)
                        }%`,
                      }}
                    />
                  </div>

                  {downloadProgress.total > 0 && (
                    <small>
                      {formatSize(downloadProgress.completed ?? 0)} /{" "}
                      {formatSize(downloadProgress.total)}
                    </small>
                  )}

                  {downloadProgress.completed === true && (
                    <button
                      className="text-button"
                      onClick={() => setDownloadProgress(null)}
                    >
                      Dismiss
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="section-card">
              <div className="card-heading">
                <div>
                  <strong>Installed models</strong>
                  <span>{models.length} models installed</span>
                </div>
              </div>

              {models.length === 0 ? (
                <div className="empty-state">No installed models found.</div>
              ) : (
                models.map((m) => {
                  const isRunning = runningModels.some(
                    (running) => running.name === m.name || running.model === m.name
                  );

                  return (
                    <div className="managed-model" key={m.name}>
                      <div className="model-icon"><Cpu size={21} /></div>
                      <div className="model-info">
                        <strong>{m.name}</strong>
                        <span>{m.provider} · {formatSize(m.size)}</span>
                        <div className="model-status">
                          <span className={`status-dot ${isRunning ? "online" : ""}`} />
                          {isRunning ? "Running in memory" : "Not loaded"}
                        </div>
                      </div>

                      <div className="model-actions">
                        <button
                          className="secondary-button"
                          onClick={() => {
                            setSelectedModel(m.name);
                            setPage("Chat");
                          }}
                        >
                          Use
                        </button>

                        {isRunning && (
                          <button
                            className="secondary-button"
                            disabled={!!modelAction}
                            onClick={() => unloadModel(m.name)}
                          >
                            <Power size={14} /> Unload
                          </button>
                        )}

                        <button
                          className="danger-button"
                          disabled={!!modelAction}
                          onClick={() => deleteModel(m.name)}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="section-card">
              <div className="card-heading">
                <div>
                  <strong>Running models</strong>
                  <span>Models currently occupying system memory</span>
                </div>
              </div>

              {runningModels.length === 0 ? (
                <div className="empty-state">No models are currently loaded.</div>
              ) : (
                runningModels.map((m, index) => (
                  <div className="model-row" key={m.name ?? m.model ?? index}>
                    <div className="model-icon"><Activity size={20} /></div>
                    <div className="model-info">
                      <strong>{m.name ?? m.model}</strong>
                      <span>
                        {m.size ? `Memory size: ${formatSize(m.size)}` : "Currently loaded"}
                      </span>
                    </div>
                    <span className="running-label">Running</span>
                  </div>
                ))
              )}
            </div>
          </section>
        )}

        {/* SYSTEM */}

        {page === "System" && (
          <section className="content-page">
            <h1>System</h1>
            <p className="subheading">
              APOLLO backend and provider status.
            </p>

            <div className="system-grid">
              <div className="section-card system-card">
                <Activity size={22} />
                <span>Backend</span>
                <strong>{online ? "Online" : "Offline"}</strong>
                <small>APOLLO API</small>
              </div>

              <div className="section-card system-card">
                {health?.providers?.ollama ? <Wifi size={22} /> : <WifiOff size={22} />}
                <span>Ollama provider</span>
                <strong>
                  {health?.providers?.ollama ? "Connected" : "Disconnected"}
                </strong>
                <small>127.0.0.1:11434</small>
              </div>

              <div className="section-card system-card">
                <Cpu size={22} />
                <span>Installed models</span>
                <strong>{models.length}</strong>
                <small>Available to APOLLO</small>
              </div>
            </div>

            <div className="section-card">
              <div className="card-heading"><strong>Connection details</strong></div>
              <div className="detail-row">
                <span>Backend API</span><code>127.0.0.1:8000</code>
              </div>
              <div className="detail-row">
                <span>Model provider</span><code>Ollama</code>
              </div>
              <div className="detail-row">
                <span>Frontend</span><code>localhost:5174</code>
              </div>
              <div className="detail-row">
                <span>Conversation storage</span><code>Local SQLite database</code>
              </div>
              <div className="detail-row">
                <span>Memory storage</span><code>Local SQLite + keyword retrieval</code>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

export default App;

