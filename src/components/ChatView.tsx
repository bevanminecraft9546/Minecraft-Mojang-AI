import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  Blocks,
  Check,
  Copy,
  ImagePlus,
  RotateCcw,
  Square,
  X,
} from "lucide-react";
import type {
  ChatMessage,
  GameMode,
  MessageAttachmentPreview,
  MinecraftEdition,
  ThinkingPreset,
} from "../types";
import { formatEditionBadge } from "../versions";
import { MarkdownRenderer } from "./MarkdownRenderer";

const HERO_IMG = "/src/assets/images/minecraft_hero_diorama_1798196044083.jpg";
const REDSTONE_IMG = "/src/assets/images/minecraft_redstone_lab_1798196045325.jpg";
const CASTLE_IMG = "/src/assets/images/minecraft_castle_blueprint_1798196046361.jpg";
const APP_ICON_IMG = "/src/assets/images/java_edition_logo_1798211950337.jpg";

interface ChatViewProps {
  messages: ChatMessage[];
  edition: MinecraftEdition;
  version: string;
  mode: GameMode;
  thinkingLevel: ThinkingPreset;
  onThinkingChange: (level: ThinkingPreset) => void;
  isStreaming: boolean;
  onSendMessage: (text: string, attachment?: MessageAttachmentPreview) => void;
  onStopStreaming: () => void;
  onRetryLast: () => void;
  onSaveSnippet: (code: string, lang: string) => void;
}

const STARTER_CARDS = [
  {
    title: "Survival Starter Base & Farm",
    subtitle: "Day-one hillside base with wheat terraces and safe lighting",
    image: HERO_IMG,
    prompt: "Plan an efficient Day 1–3 starter base in a meadow biome with terraced crop farms, storage wall, and mob-proof perimeter lighting.",
  },
  {
    title: "Redstone Workshop & Contraptions",
    subtitle: "Auto-smelter, hidden piston door, and item sorter layouts",
    image: REDSTONE_IMG,
    prompt: "Walk me through building a compact 2x2 flush piston door and an expandable auto-smelter powered by hoppers and comparators.",
  },
  {
    title: "Fortress Palette & Detailing",
    subtitle: "Calcite, stone brick, and spruce framing proportions",
    image: CASTLE_IMG,
    prompt: "Give me a medieval keep block palette using calcite, stone bricks, and spruce wood, plus tips for adding wall depth and roof overhangs.",
  },
];

const SafeCardImage: React.FC<{ src: string; alt: string; className?: string }> = ({
  src,
  alt,
  className = "",
}) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex items-center justify-center bg-gradient-to-br from-[#1F2722] to-[#141916] text-[#52A535] ${className}`}
      >
        <Blocks className="w-8 h-8 opacity-75" />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  edition,
  version,
  mode,
  thinkingLevel,
  onThinkingChange,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onRetryLast,
  onSaveSnippet,
}) => {
  const [input, setInput] = useState("");
  const [attachment, setAttachment] = useState<MessageAttachmentPreview | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: isStreaming ? "auto" : "smooth" });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 140)}px`;
    }
  }, [input]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const allowed = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
    if (!file || !allowed.has(file.type)) return;
    if (file.size > 8 * 1024 * 1024) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIndex = result.indexOf(",");
      if (commaIndex === -1) return;
      setAttachment({
        mimeType: file.type,
        data: result.slice(commaIndex + 1),
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    onSendMessage(trimmed, attachment ?? undefined);
    setInput("");
    setAttachment(null);
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const editionText = formatEditionBadge(edition, version);
  const modeText = mode === "survival" ? "Survival" : "Creative";

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Scrollable conversation area */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
        {messages.length === 0 ? (
          <div className="max-w-4xl mx-auto flex flex-col justify-center min-h-[calc(100%-1rem)] py-4">
            {/* Hero banner */}
            <div className="relative overflow-hidden rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-[#181C20]">
              <SafeCardImage
                src={HERO_IMG}
                alt="Sunlit blocky voxel valley with mossy watchtower and bridge"
                className="w-full h-56 sm:h-64 object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0F1311]/92 via-[#0F1311]/55 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8">
                <p className="text-xs font-medium text-[#B8D7B0] tracking-wide mb-2">
                  Verity Companion · {editionText} · {modeText}
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight text-balance max-w-2xl">
                  Ask Verity for Minecraft tips, builds &amp; redstone help
                </h1>
                <p className="mt-2 text-sm text-[#D8E1D9] max-w-xl leading-relaxed">
                  Get instant survival tips, ore Y-levels, command fixes, block palettes, or jump into the Play tab to build side-by-side with Verity in 3D.
                </p>
              </div>
            </div>

            {/* 3 Starter cards */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
              {STARTER_CARDS.map((card) => (
                <button
                  key={card.title}
                  type="button"
                  onClick={() => onSendMessage(card.prompt)}
                  className="group text-left flex flex-col rounded-xl overflow-hidden border border-[#D8DDD6] dark:border-[#272E35] bg-white dark:bg-[#191D21] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#14171A]">
                    <SafeCardImage
                      src={card.image}
                      alt={card.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h2 className="font-display text-[15px] font-semibold text-[#151A15] dark:text-[#F0F4F1] leading-snug">
                      {card.title}
                    </h2>
                    <p className="mt-1.5 text-[13px] text-[#566057] dark:text-[#96A29B] leading-relaxed">
                      {card.subtitle}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto space-y-6 pb-4">
            {messages.map((msg, idx) => {
              const isUser = msg.role === "user";
              const isLastAssistant = !isUser && idx === messages.length - 1;

              return (
                <div
                  key={msg.id}
                  className={`flex gap-3.5 ${isUser ? "justify-end" : "justify-start"}`}
                >
                  {!isUser && (
                    <div className="w-8 h-8 rounded-lg overflow-hidden shrink-0 border border-[#D6DBD4] dark:border-[#2B3238] bg-[#141619] mt-0.5">
                      <SafeCardImage
                        src={APP_ICON_IMG}
                        alt="Minecraft Mojang AI"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div
                    className={`${
                      isUser
                        ? "max-w-[82%] rounded-xl px-4 py-3 bg-[#E9EFE7] dark:bg-[#222B24] text-[#171C17] dark:text-[#EDF3EE] border border-[#CFD8CC] dark:border-[#303E32]"
                        : "flex-1 min-w-0"
                    }`}
                  >
                    {msg.attachmentPreviewUrl && (
                      <div className="mb-2.5">
                        <img
                          src={msg.attachmentPreviewUrl}
                          alt={msg.attachmentName || "Uploaded screenshot"}
                          className="max-h-52 rounded-lg border border-[#C9D2C6] dark:border-[#344036] object-contain"
                        />
                        {msg.attachmentName && (
                          <p className="mt-1 text-xs text-[#5B645C] dark:text-[#94A297]">
                            {msg.attachmentName}
                          </p>
                        )}
                      </div>
                    )}

                    {isUser ? (
                      <p className="text-[15px] leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                    ) : msg.isError ? (
                      <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
                        <p className="font-semibold">Unable to complete request</p>
                        <p className="mt-1 leading-relaxed">{msg.content}</p>
                        <button
                          type="button"
                          onClick={onRetryLast}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#8F2020] text-white hover:bg-[#731818] transition-colors cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Retry
                        </button>
                      </div>
                    ) : (
                      <>
                        {msg.content ? (
                          <MarkdownRenderer content={msg.content} onSaveSnippet={onSaveSnippet} />
                        ) : (
                          <div className="py-2 text-sm text-[#616B62] dark:text-[#8E9A93]">
                            Thinking about your {edition === "java" ? "Java" : "Bedrock"} setup...
                          </div>
                        )}

                        {msg.content && !(isStreaming && isLastAssistant) && (
                          <div className="mt-2.5 flex items-center gap-2 text-xs text-[#646E65] dark:text-[#87938C]">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md hover:bg-[#E7ECE5] dark:hover:bg-[#22272D] hover:text-[#1C221C] dark:hover:text-[#E7ECE8] transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? (
                                <Check className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                              {copiedId === msg.id ? "Copied" : "Copy"}
                            </button>
                            <span aria-hidden="true">·</span>
                            <span>{editionText}</span>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={bottomRef} />
          </div>
        )}
      </div>

      {/* Composer bar */}
      <div className="shrink-0 px-4 sm:px-6 lg:px-10 pb-3.5 pt-2 border-t border-[#E1E5DF] dark:border-[#21262C] bg-[#F4F5F3] dark:bg-[#141619]">
        <form onSubmit={handleSubmit} className="max-w-3xl mx-auto">
          <div className="rounded-xl border border-[#CFD5CD] dark:border-[#2D343C] bg-white dark:bg-[#1B1F23] focus-within:border-[#3C8527] dark:focus-within:border-[#52A535] transition-colors">
            {attachment && (
              <div className="px-3.5 pt-3 flex items-center gap-3">
                <div className="relative">
                  <img
                    src={attachment.previewUrl}
                    alt={attachment.name}
                    className="h-14 w-14 rounded-lg object-cover border border-[#D4DAD2] dark:border-[#30373F]"
                  />
                  <button
                    type="button"
                    onClick={() => setAttachment(null)}
                    aria-label="Remove attached image"
                    className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-[#1C211D] text-white flex items-center justify-center hover:bg-[#3C8527] transition-colors cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#1D221D] dark:text-[#ECF0ED] truncate">
                    {attachment.name}
                  </p>
                  <p className="text-xs text-[#646E65] dark:text-[#8E9993]">
                    Attached for screenshot analysis
                  </p>
                </div>
              </div>
            )}

            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              rows={1}
              placeholder={`Ask about ${editionText} redstone, builds, farms, or commands...`}
              className="w-full resize-none bg-transparent px-3.5 pt-2.5 pb-1.5 text-sm text-[#171C17] dark:text-[#F0F4F1] placeholder:text-[#737E74] dark:placeholder:text-[#7B8780] focus:outline-none max-h-[140px]"
            />

            <div className="flex items-center justify-between gap-2 px-2.5 pb-2 pt-0.5">
              <div className="flex items-center gap-2 min-w-0">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg text-[#4B554C] dark:text-[#A4B0A8] hover:bg-[#EFF2ED] dark:hover:bg-[#252B31] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ImagePlus className="w-4 h-4" />
                  Screenshot
                </button>

                {/* Thinking depth segmented control */}
                <div
                  className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-lg bg-[#EFF2ED] dark:bg-[#14171A] border border-[#DCE1DA] dark:border-[#262C33]"
                  role="group"
                  aria-label="Response depth"
                >
                  {(
                    [
                      { value: "minimal", label: "Fast" },
                      { value: "low", label: "Balanced" },
                      { value: "medium", label: "Detailed" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => onThinkingChange(opt.value)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        thinkingLevel === opt.value
                          ? "bg-white dark:bg-[#252B31] text-[#151A15] dark:text-[#F0F4F1] shadow-xs"
                          : "text-[#5C665D] dark:text-[#8E9A93] hover:text-[#151A15] dark:hover:text-[#E5EBE7]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={onStopStreaming}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#242B25] dark:bg-[#2E353D] text-white hover:bg-[#333C34] dark:hover:bg-[#39414B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Send message"
                  className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-[#6B756C] dark:text-[#7F8B84]">
            Answers adapt to {editionText} · {modeText} · Press Enter to send, Shift+Enter for new line
          </p>
        </form>
      </div>
    </div>
  );
};
