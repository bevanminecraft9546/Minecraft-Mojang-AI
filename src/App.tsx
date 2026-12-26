import { useEffect, useMemo, useRef, useState } from "react";
import {
  Blocks,
  Download,
  Menu,
  MessageSquare,
  Moon,
  Play,
  Plus,
  Search,
  Settings,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import { IntroSlideshow } from "./components/IntroSlideshow";
import { BlueprintStudio } from "./components/BlueprintStudio";
import { CharacterMaker } from "./components/CharacterMaker";
import { ChatView } from "./components/ChatView";
import { CloneStudio } from "./components/CloneStudio";
import { CommandStudio } from "./components/CommandStudio";
import { CraftingStudio } from "./components/CraftingStudio";
import { DownloadStudioModal } from "./components/DownloadStudioModal";
import { LearnStudio } from "./components/LearnStudio";
import { PlaySandbox } from "./components/PlaySandbox";
import { SettingsModal } from "./components/SettingsModal";
import { TipsHub } from "./components/TipsHub";
import { useLocalStorage } from "./hooks/useLocalStorage";
import { useOnlineStatus, usePWAInstall } from "./hooks/usePWAInstall";
import { isOfflineOrNetworkError, offlineVerityChatReply } from "./utils/offlineFallback";
import type {
  BlueprintResult,
  ChatMessage,
  ChatThread,
  GameMode,
  GeneratedCloneResult,
  MessageAttachmentPreview,
  MinecraftEdition,
  SavedBlueprint,
  SavedCommand,
  ThinkingPreset,
  ToolSubTab,
  WorkspaceTab,
} from "./types";
import { getDefaultVersion, getVersionsForEdition } from "./versions";

const APP_ICON_IMG = "/src/assets/images/java_edition_logo_1798211950337.jpg";

function createNewThread(edition: MinecraftEdition): ChatThread {
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: "New conversation",
    updatedAt: Date.now(),
    edition,
    messages: [],
  };
}

export default function App() {
  const [theme, setTheme] = useLocalStorage<"dark" | "light">("mma-theme", "dark");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("assistant");
  const [toolSubTab, setToolSubTab] = useState<ToolSubTab>("tips");
  const [edition, setEdition] = useLocalStorage<MinecraftEdition>("mma-edition", "java");
  const [version, setVersion] = useLocalStorage<string>("mma-version", "All Versions");
  const [mode, setMode] = useLocalStorage<GameMode>("mma-mode", "survival");
  const [thinkingLevel, setThinkingLevel] = useLocalStorage<ThinkingPreset>("mma-thinking", "low");
  const [threads, setThreads] = useLocalStorage<ChatThread[]>("mma-threads", []);
  const [activeThreadId, setActiveThreadId] = useLocalStorage<string>("mma-active-thread", "");
  const [savedCommands, setSavedCommands] = useLocalStorage<SavedCommand[]>("mma-commands", []);
  const [savedBlueprints, setSavedBlueprints] = useLocalStorage<SavedBlueprint[]>("mma-blueprints", []);
  const [savedClones, setSavedClones] = useLocalStorage<GeneratedCloneResult[]>("mma-clones", []);

  const initialInstallParams = useMemo(() => {
    if (typeof window === "undefined") {
      return { autoInstall: false, device: undefined as string | undefined };
    }
    const params = new URLSearchParams(window.location.search);
    const isInstallFlow = params.get("install") === "1";
    const dev = params.get("device") ?? undefined;
    return { autoInstall: isInstallFlow, device: dev };
  }, []);

  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [threadSearch, setThreadSearch] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState(initialInstallParams.autoInstall);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [latestSkinDataUrl, setLatestSkinDataUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [showIntro, setShowIntro] = useState(!initialInstallParams.autoInstall);

  const abortControllerRef = useRef<AbortController | null>(null);
  const isOnline = useOnlineStatus();
  const { canNativePrompt, isInstalled, isInIframe, install } = usePWAInstall();

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") root.classList.add("dark");
    else root.classList.remove("dark");

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute("content", theme === "dark" ? "#141619" : "#F4F5F3");
    }
  }, [theme]);

  const activeThread = useMemo(
    () => threads.find((t) => t.id === activeThreadId) ?? null,
    [threads, activeThreadId]
  );

  const availableVersions = getVersionsForEdition(edition);
  const activeVersion = availableVersions.includes(version)
    ? version
    : getDefaultVersion(edition);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  };

  const handleNewChat = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    const created = createNewThread(edition);
    setThreads((prev) => [created, ...prev]);
    setActiveThreadId(created.id);
    setActiveTab("assistant");
    setSidebarOpen(false);
  };

  const handleSelectThread = (threadId: string) => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
    setActiveThreadId(threadId);
    setActiveTab("assistant");
    setSidebarOpen(false);
  };

  const handleDeleteThread = (threadId: string) => {
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeThreadId === threadId) setActiveThreadId("");
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const streamToThread = async (
    targetThreadId: string,
    historyBeforeTurn: ChatMessage[],
    text: string,
    attachment?: MessageAttachmentPreview
  ) => {
    const userMsg: ChatMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: Date.now(),
      attachmentName: attachment?.name,
      attachmentPreviewUrl: attachment?.previewUrl,
    };

    const assistantId = `msg-a-${Date.now() + 1}`;
    const placeholderMsg: ChatMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
    };

    setThreads((prev) => {
      const exists = prev.some((t) => t.id === targetThreadId);
      const nextTitle =
        historyBeforeTurn.length === 0 ? text.slice(0, 44) + (text.length > 44 ? "…" : "") : undefined;

      if (!exists) {
        return [
          {
            id: targetThreadId,
            title: nextTitle ?? "New conversation",
            updatedAt: Date.now(),
            edition,
            messages: [userMsg, placeholderMsg],
          },
          ...prev,
        ];
      }

      return prev.map((t) =>
        t.id === targetThreadId
          ? {
              ...t,
              title: nextTitle ?? t.title,
              updatedAt: Date.now(),
              edition,
              messages: [...historyBeforeTurn, userMsg, placeholderMsg],
            }
          : t
      );
    });

    setActiveThreadId(targetThreadId);
    setActiveTab("assistant");
    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineReply = offlineVerityChatReply(text, edition, activeVersion, mode);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantId ? { ...m, content: offlineReply, isError: false } : m
                  ),
                }
              : t
          )
        );
        return;
      }

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          history: historyBeforeTurn
            .filter((m) => !m.isError && m.content.trim())
            .map((m) => ({ role: m.role, content: m.content })),
          edition,
          version: activeVersion,
          mode,
          thinkingLevel,
          attachment: attachment ? { mimeType: attachment.mimeType, data: attachment.data } : undefined,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;

          try {
            const event = JSON.parse(payloadStr) as
              | { type: "delta"; text: string }
              | { type: "done" }
              | { type: "error"; message: string };

            if (event.type === "delta" && event.text) {
              accumulated += event.text;
              setThreads((prev) =>
                prev.map((t) =>
                  t.id === targetThreadId
                    ? {
                        ...t,
                        messages: t.messages.map((m) =>
                          m.id === assistantId ? { ...m, content: accumulated } : m
                        ),
                      }
                    : t
                )
              );
            } else if (event.type === "error") {
              throw new Error(event.message);
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && !parseErr.message.includes("JSON")) {
              throw parseErr;
            }
          }
        }
      }

      if (!accumulated.trim()) {
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantId
                      ? {
                          ...m,
                          content: "No response text was returned. Please try rephrasing your question.",
                          isError: true,
                        }
                      : m
                  ),
                }
              : t
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setIsStreaming(false);
        return;
      }
      if (isOfflineOrNetworkError(err)) {
        const offlineReply = offlineVerityChatReply(text, edition, activeVersion, mode);
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantId ? { ...m, content: offlineReply, isError: false } : m
                  ),
                }
              : t
          )
        );
      } else {
        const message = err instanceof Error ? err.message : "Connection failed. Please try again.";
        setThreads((prev) =>
          prev.map((t) =>
            t.id === targetThreadId
              ? {
                  ...t,
                  messages: t.messages.map((m) =>
                    m.id === assistantId ? { ...m, content: message, isError: true } : m
                  ),
                }
              : t
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortControllerRef.current = null;
    }
  };

  const handleSendMessage = (text: string, attachment?: MessageAttachmentPreview) => {
    const targetId = activeThread?.id ?? createNewThread(edition).id;
    const history = activeThread?.messages ?? [];
    void streamToThread(targetId, history, text, attachment);
  };

  const handleRetryLast = () => {
    if (!activeThread) return;
    const msgs = [...activeThread.messages];
    if (msgs.length >= 2 && msgs[msgs.length - 1].isError && msgs[msgs.length - 2].role === "user") {
      const lastUser = msgs[msgs.length - 2];
      const priorHistory = msgs.slice(0, -2);
      void streamToThread(activeThread.id, priorHistory, lastUser.content);
    }
  };

  const handleSaveSnippetFromChat = (code: string, lang: string) => {
    const firstLine = code.trim().split("\n")[0].slice(0, 48);
    const saved: SavedCommand = {
      id: `cmd-${Date.now()}`,
      title: firstLine.startsWith("/") ? firstLine : `${lang.toUpperCase()} snippet`,
      command: code.trim(),
      edition,
      category: lang === "json" ? "Datapack JSON" : "Chat Snippet",
      savedAt: Date.now(),
    };
    setSavedCommands((prev) => [saved, ...prev]);
    showToast("Saved to Command Library");
  };

  const handleSaveCommand = (item: SavedCommand) => {
    setSavedCommands((prev) => [item, ...prev]);
    showToast("Command saved to library");
  };

  const handleDeleteCommand = (id: string) => {
    setSavedCommands((prev) => prev.filter((c) => c.id !== id));
  };

  const handleSaveBlueprint = (plan: BlueprintResult) => {
    const newRecord: SavedBlueprint = {
      id: `bp-${Date.now()}`,
      savedAt: Date.now(),
      plan,
      checkedBlocks: [],
    };
    setSavedBlueprints((prev) => [newRecord, ...prev]);
    showToast("Blueprint saved locally");
  };

  const handleToggleCheckedBlock = (blueprintId: string, blockName: string) => {
    setSavedBlueprints((prev) =>
      prev.map((bp) =>
        bp.id === blueprintId
          ? {
              ...bp,
              checkedBlocks: bp.checkedBlocks.includes(blockName)
                ? bp.checkedBlocks.filter((b) => b !== blockName)
                : [...bp.checkedBlocks, blockName],
            }
          : bp
      )
    );
  };

  const handleResetChecklist = (blueprintId: string) => {
    setSavedBlueprints((prev) =>
      prev.map((bp) => (bp.id === blueprintId ? { ...bp, checkedBlocks: [] } : bp))
    );
  };

  const handleDeleteBlueprint = (blueprintId: string) => {
    setSavedBlueprints((prev) => prev.filter((bp) => bp.id !== blueprintId));
  };

  const handleSaveClone = (clone: GeneratedCloneResult) => {
    setSavedClones((prev) => [clone, ...prev].slice(0, 6));
    showToast("Minecraft clone ready to play & download");
  };

  const handleDeleteClone = (id: string) => {
    setSavedClones((prev) => prev.filter((c) => c.id !== id));
  };

  const filteredThreads = useMemo(
    () =>
      threads.filter((t) =>
        t.title.toLowerCase().includes(threadSearch.trim().toLowerCase())
      ),
    [threads, threadSearch]
  );

  const navItems: Array<{ id: WorkspaceTab; label: string }> = [
    { id: "assistant", label: "Verity" },
    { id: "learn", label: "Learn" },
    { id: "play", label: "Play" },
    { id: "character", label: "Character" },
    { id: "clones", label: "Clones" },
    { id: "tools", label: "Tools" },
  ];

  const toolTabs: Array<{ id: ToolSubTab; label: string }> = [
    { id: "tips", label: "Tips" },
    { id: "commands", label: "Commands" },
    { id: "crafting", label: "Crafting" },
    { id: "blueprints", label: "Blueprints" },
  ];

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-[#F4F5F3] dark:bg-[#141619] text-[#171A17] dark:text-[#ECEFED]">
      {/* Clean 3-Zone Top Bar */}
      <header className="h-16 shrink-0 flex items-center justify-between gap-4 md:gap-8 px-4 sm:px-6 border-b border-[#DCE1DA] dark:border-[#23282E] bg-white dark:bg-[#171A1E] z-30">
        {/* Zone 1: Brand Title */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            aria-label="Toggle workspace sidebar"
            className="lg:hidden p-1.5 -ml-1.5 rounded-lg text-[#4B554C] dark:text-[#A4B0A8] hover:bg-[#EFF2ED] dark:hover:bg-[#23282E] cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>
          <a
            href="#assistant"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab("assistant");
            }}
            className="flex items-center gap-2.5 font-display text-[17px] font-bold tracking-tight text-[#141814] dark:text-[#F4F7F5] whitespace-nowrap shrink-0"
          >
            <img
              src={APP_ICON_IMG}
              alt=""
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-md object-cover bg-[#141619] shrink-0"
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.display = "none";
              }}
            />
            <span
              className="bedrock-wordmark text-[15px] sm:text-[18px] lg:text-[20px]"
              data-text="MINECRAFT MOJANG AI"
            >
              MINECRAFT MOJANG AI
            </span>
          </a>
        </div>

        {/* Zone 2: Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative py-4 text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "text-[#141814] dark:text-[#F4F7F5] font-semibold"
                    : "text-[#5B655C] dark:text-[#929F97] hover:text-[#141814] dark:hover:text-[#F0F4F1]"
                }`}
              >
                {item.label}
                {active && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#3C8527] dark:bg-[#52A535]" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Download (hidden once installed) & Settings */}
        <div className="flex items-center gap-2 shrink-0">
          {!isInstalled && (
            <button
              type="button"
              onClick={() => setDownloadModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download
            </button>
          )}
          <button
            type="button"
            onClick={() => setSettingsModalOpen(true)}
            aria-label="Settings"
            title="Settings"
            className="inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-medium rounded-lg border border-[#D4DAD2] dark:border-[#2C333A] bg-[#F4F6F3] dark:bg-[#1E2328] text-[#353F36] dark:text-[#CBD5CE] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Mobile Tab Strip */}
      <div className="md:hidden shrink-0 flex items-center gap-1 px-3 py-2 border-b border-[#DCE1DA] dark:border-[#23282E] bg-white dark:bg-[#171A1E] overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === item.id
                ? "bg-[#3C8527] text-white"
                : "text-[#525C53] dark:text-[#9AA69F]"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main Workspace Area */}
      <div className="flex-1 flex min-h-0 relative">
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-30 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}

        {/* Collapsible Desktop Sidebar (hidden on Play & Learn tabs for max viewport) */}
        <aside
          className={`${
            activeTab === "play" || activeTab === "learn" ? "lg:hidden" : "lg:static"
          } fixed inset-y-0 left-0 z-40 w-[260px] shrink-0 flex flex-col border-r border-[#DCE1DA] dark:border-[#23282E] bg-[#ECEFEB] dark:bg-[#171A1E] transition-transform duration-200 lg:translate-x-0 ${
            sidebarOpen ? "translate-x-0" : "-translate-x-full"
          }`}
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#DCE1DA] dark:border-[#23282E] lg:hidden">
            <span className="font-display text-sm font-semibold">Workspace</span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close sidebar"
              className="p-1 rounded-md hover:bg-[#DFE4DC] dark:hover:bg-[#252B31] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3 border-b border-[#DCE1DA] dark:border-[#23282E]">
            <button
              type="button"
              onClick={handleNewChat}
              className="w-full flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#C8CFC6] dark:border-[#2F373F] bg-white dark:bg-[#1F2429] text-[#141814] dark:text-[#F0F4F1] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" />
              New Verity Chat
            </button>

            <div>
              <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94] mb-1.5">
                Minecraft Edition
              </p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#DFE4DC] dark:bg-[#121518]">
                {(
                  [
                    { id: "java", label: "Java" },
                    { id: "bedrock", label: "Bedrock" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      if (edition !== opt.id) {
                        setEdition(opt.id);
                        setVersion(getDefaultVersion(opt.id));
                      }
                    }}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      edition === opt.id
                        ? "bg-white dark:bg-[#242A30] text-[#141814] dark:text-[#F2F5F3] shadow-xs"
                        : "text-[#525C53] dark:text-[#8C9891] hover:text-[#141814] dark:hover:text-[#E5EBE7]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <label htmlFor="mc-version-select" className="block text-[11px] font-medium text-[#5B655C] dark:text-[#8E9B94] mt-2 mb-1">
                Version
              </label>
              <select
                id="mc-version-select"
                value={activeVersion}
                onChange={(e) => setVersion(e.target.value)}
                className="w-full rounded-lg border border-[#C8CFC6] dark:border-[#2F373F] bg-white dark:bg-[#1F2429] px-2.5 py-1.5 text-xs font-medium text-[#141814] dark:text-[#F0F4F1] focus:border-[#3C8527] dark:focus:border-[#52A535] focus:outline-none cursor-pointer"
              >
                {availableVersions.map((ver) => (
                  <option key={ver} value={ver}>
                    {ver}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94] mb-1.5">
                Default Mode
              </p>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#DFE4DC] dark:bg-[#121518]">
                {(
                  [
                    { id: "survival", label: "Survival" },
                    { id: "creative", label: "Creative" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMode(opt.id)}
                    className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      mode === opt.id
                        ? "bg-white dark:bg-[#242A30] text-[#141814] dark:text-[#F2F5F3] shadow-xs"
                        : "text-[#525C53] dark:text-[#8C9891] hover:text-[#141814] dark:hover:text-[#E5EBE7]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Saved Conversation Threads */}
          <div className="flex-1 flex flex-col min-h-0 p-3 space-y-2.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
                Conversations
              </span>
              <span className="text-xs text-[#6F7970] dark:text-[#7E8A83] tabular-nums">
                {threads.length}
              </span>
            </div>

            {threads.length > 0 && (
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#758076] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Search chats..."
                  className="w-full rounded-lg border border-[#D4DAD2] dark:border-[#262C33] bg-white dark:bg-[#131619] pl-8 pr-2.5 py-1.5 text-xs text-[#1A1F1A] dark:text-[#ECF0ED] placeholder:text-[#7B857C] focus:border-[#3C8527] focus:outline-none"
                />
              </div>
            )}

            <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
              {filteredThreads.length === 0 ? (
                <div className="px-2 py-6 text-center text-xs text-[#6C766D] dark:text-[#818D86] leading-relaxed">
                  {threads.length === 0 ? "Your chats with Verity will appear here." : "No chats match your search."}
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const isActive = activeTab === "assistant" && thread.id === activeThreadId;
                  return (
                    <div
                      key={thread.id}
                      className={`group flex items-center gap-2 rounded-lg px-2.5 py-2 transition-colors ${
                        isActive
                          ? "bg-white dark:bg-[#23292F] text-[#141814] dark:text-[#F2F5F3]"
                          : "text-[#3D473E] dark:text-[#B4BFB7] hover:bg-[#E1E6DE] dark:hover:bg-[#1F2429]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectThread(thread.id)}
                        className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 shrink-0 opacity-70" />
                        <span className="truncate text-xs font-medium">{thread.title}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteThread(thread.id)}
                        aria-label={`Delete ${thread.title}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-[#768077] hover:text-[#B93030] transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>

            <div className="pt-2 border-t border-[#DCE1DA] dark:border-[#23282E] space-y-1">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("tools");
                  setToolSubTab("commands");
                  setSidebarOpen(false);
                }}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs text-[#3C453D] dark:text-[#B8C2BB] hover:bg-[#E1E6DE] dark:hover:bg-[#1F2429] transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Blocks className="w-3.5 h-3.5 opacity-75" />
                  Saved Commands
                </span>
                <span className="font-mono text-[11px] tabular-nums opacity-75">
                  {savedCommands.length}
                </span>
              </button>
            </div>
          </div>

          <div className="p-3 border-t border-[#DCE1DA] dark:border-[#23282E] space-y-1">
            <button
              type="button"
              onClick={() => {
                setSidebarOpen(false);
                setShowIntro(true);
              }}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg text-[#465047] dark:text-[#AEB9B2] hover:bg-[#E1E6DE] dark:hover:bg-[#22272D] transition-colors cursor-pointer"
            >
              <span>Intro Slideshow</span>
              <span className="inline-flex items-center gap-1.5">
                <Play className="w-3.5 h-3.5" />
                Replay
              </span>
            </button>
            <button
              type="button"
              onClick={() => setTheme((t) => (t === "dark" ? "light" : "dark"))}
              className="w-full flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg text-[#465047] dark:text-[#AEB9B2] hover:bg-[#E1E6DE] dark:hover:bg-[#22272D] transition-colors cursor-pointer"
            >
              <span>Appearance</span>
              <span className="inline-flex items-center gap-1.5">
                {theme === "dark" ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                {theme === "dark" ? "Dark" : "Light"}
              </span>
            </button>
          </div>
        </aside>

        {/* Active View Panel */}
        <main className="flex-1 min-w-0 min-h-0 flex flex-col">
          {activeTab === "assistant" && (
            <ChatView
              messages={activeThread?.messages ?? []}
              edition={edition}
              version={activeVersion}
              mode={mode}
              thinkingLevel={thinkingLevel}
              onThinkingChange={setThinkingLevel}
              isStreaming={isStreaming}
              onSendMessage={handleSendMessage}
              onStopStreaming={handleStopStreaming}
              onRetryLast={handleRetryLast}
              onSaveSnippet={handleSaveSnippetFromChat}
            />
          )}

          {activeTab === "play" && (
            <PlaySandbox
              edition={edition}
              version={activeVersion}
              onOpenDownloadStudio={() => setDownloadModalOpen(true)}
            />
          )}

          {activeTab === "character" && (
            <CharacterMaker onSkinReady={setLatestSkinDataUrl} />
          )}

          {activeTab === "clones" && (
            <CloneStudio
              savedClones={savedClones}
              onSaveClone={handleSaveClone}
              onDeleteClone={handleDeleteClone}
            />
          )}

          {activeTab === "learn" && <LearnStudio />}

          {activeTab === "tools" && (
            <div className="flex flex-col h-full min-h-0">
              <div className="shrink-0 px-4 sm:px-6 lg:px-10 pt-4 pb-2 border-b border-[#E1E5DF] dark:border-[#21262C] bg-[#F4F5F3] dark:bg-[#141619]">
                <div className="max-w-5xl mx-auto flex items-center gap-1 p-1 rounded-lg bg-[#E6EAE4] dark:bg-[#1B1F24] w-fit">
                  {toolTabs.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setToolSubTab(t.id)}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        toolSubTab === t.id
                          ? "bg-white dark:bg-[#272E35] text-[#141814] dark:text-[#F2F5F3] shadow-xs"
                          : "text-[#586259] dark:text-[#8E9B94] hover:text-[#141814] dark:hover:text-[#E5EBE7]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex-1 min-h-0">
                {toolSubTab === "tips" && <TipsHub edition={edition} version={activeVersion} />}
                {toolSubTab === "commands" && (
                  <CommandStudio
                    edition={edition}
                    version={activeVersion}
                    savedCommands={savedCommands}
                    onSaveCommand={handleSaveCommand}
                    onDeleteCommand={handleDeleteCommand}
                  />
                )}
                {toolSubTab === "crafting" && <CraftingStudio edition={edition} version={activeVersion} />}
                {toolSubTab === "blueprints" && (
                  <BlueprintStudio
                    mode={mode}
                    savedBlueprints={savedBlueprints}
                    onSaveBlueprint={handleSaveBlueprint}
                    onToggleCheckedBlock={handleToggleCheckedBlock}
                    onResetChecklist={handleResetChecklist}
                    onDeleteBlueprint={handleDeleteBlueprint}
                  />
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 rounded-lg border border-amber-500/40 bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg">
          Offline Mode — 3D Sandbox, Skins, Clones, Crafting, Commands &amp; saved items remain active.
        </div>
      )}

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 rounded-lg border border-[#3C8527]/50 bg-[#1B241C] px-4 py-2.5 text-xs font-medium text-[#EEF5ED] shadow-lg">
          {toast}
        </div>
      )}

      <DownloadStudioModal
        open={downloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        canNativeInstall={canNativePrompt}
        isInstalled={isInstalled}
        isInIframe={isInIframe}
        initialDevice={initialInstallParams.device}
        directInstallReady={initialInstallParams.autoInstall}
        onNativeInstall={install}
        latestSkinDataUrl={latestSkinDataUrl}
        latestCloneHtml={savedClones[0]?.html ?? null}
        latestCloneTitle={savedClones[0]?.title ?? null}
      />

      <SettingsModal
        open={settingsModalOpen}
        onClose={() => setSettingsModalOpen(false)}
        theme={theme}
        onThemeChange={setTheme}
        edition={edition}
        onEditionChange={(next) => {
          setEdition(next);
          setVersion(getDefaultVersion(next));
        }}
        version={activeVersion}
        onVersionChange={setVersion}
        mode={mode}
        onModeChange={setMode}
        thinkingLevel={thinkingLevel}
        onThinkingChange={setThinkingLevel}
        onReplayIntro={() => setShowIntro(true)}
        savedCounts={{
          threads: threads.length,
          commands: savedCommands.length,
          blueprints: savedBlueprints.length,
          clones: savedClones.length,
        }}
        onClearSavedData={() => {
          abortControllerRef.current?.abort();
          setIsStreaming(false);
          setThreads([]);
          setActiveThreadId("");
          setSavedCommands([]);
          setSavedBlueprints([]);
          setSavedClones([]);
          showToast("Saved workspace data cleared.");
        }}
      />

      {showIntro && <IntroSlideshow onComplete={() => setShowIntro(false)} />}
    </div>
  );
}
