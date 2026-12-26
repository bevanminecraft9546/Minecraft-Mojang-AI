import React, { useState } from "react";
import { Bookmark, Check, Copy, Loader2, Terminal, Trash2 } from "lucide-react";
import type { CommandSpecResult, MinecraftEdition, SavedCommand } from "../types";
import { formatEditionBadge } from "../versions";
import {
  isOfflineOrNetworkError,
  offlineCommandSpec,
  setCachedResult,
} from "../utils/offlineFallback";

interface CommandStudioProps {
  edition: MinecraftEdition;
  version: string;
  savedCommands: SavedCommand[];
  onSaveCommand: (item: SavedCommand) => void;
  onDeleteCommand: (id: string) => void;
}

const CATEGORIES = [
  "Give & Items",
  "Summon & Mobs",
  "Execute & Logic",
  "Fill & Building",
  "Scoreboard",
  "Effects & Titles",
];

const QUICK_PROMPTS = [
  "Netherite pickaxe named Veinbreaker with Efficiency V, Unbreaking III, and Mending",
  "Silent invulnerable villager merchant trading emeralds for mending books",
  "Replace all cobblestone in a 15-block radius around me with stone bricks",
  "Detect players standing on an emerald block and play a level-up chime",
];

export const CommandStudio: React.FC<CommandStudioProps> = ({
  edition,
  version,
  savedCommands,
  onSaveCommand,
  onDeleteCommand,
}) => {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [description, setDescription] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CommandSpecResult | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchFilter, setSearchFilter] = useState("");

  const handleGenerate = async (e?: React.FormEvent, customPrompt?: string) => {
    e?.preventDefault();
    const promptText = (customPrompt ?? description).trim();
    if (!promptText || loading) return;

    if (customPrompt) setDescription(customPrompt);
    setLoading(true);
    setError(null);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setResult(offlineCommandSpec(promptText, edition, version, category));
        return;
      }
      const res = await fetch("/api/commands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: promptText,
          edition,
          version,
          category,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate command.");
      }
      const typed = data as CommandSpecResult;
      setCachedResult("cmd", `${edition}:${promptText}`, typed);
      setResult(typed);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        setResult(offlineCommandSpec(promptText, edition, version, category));
      } else {
        setError(err instanceof Error ? err.message : "Network error while generating command.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSaveCurrent = () => {
    if (!result) return;
    onSaveCommand({
      id: `cmd-${Date.now()}`,
      title: result.title,
      command: result.command,
      edition,
      category,
      savedAt: Date.now(),
      spec: result,
    });
  };

  const filteredSaved = savedCommands.filter(
    (c) =>
      c.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
      c.command.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Heading */}
        <div>
          <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
            {formatEditionBadge(edition, version)} command syntax
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
            Command Builder
          </h1>
          <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
            Describe any item, mob, area fill, or execute chain in plain English. Get copy-ready syntax with argument explanations and command block settings.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left generator column */}
          <div className="lg:col-span-8 space-y-5">
            <form
              onSubmit={(e) => handleGenerate(e)}
              className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#566057] dark:text-[#94A099] mb-2">
                  Category
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        category === cat
                          ? "bg-[#3C8527] text-white"
                          : "bg-[#EFF2ED] dark:bg-[#23282E] text-[#353E36] dark:text-[#BCC6BF] hover:bg-[#E1E6DE] dark:hover:bg-[#2C333B]"
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="command-prompt"
                  className="block text-xs font-medium text-[#566057] dark:text-[#94A099] mb-2"
                >
                  What should this command do?
                </label>
                <textarea
                  id="command-prompt"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  placeholder="Example: Give the nearest player a diamond sword named Frostbite with Sharpness V and Fire Aspect II..."
                  className="w-full rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-3.5 py-2.5 text-sm text-[#171C17] dark:text-[#EEF2EF] placeholder:text-[#747E75] dark:placeholder:text-[#748079] focus:border-[#3C8527] dark:focus:border-[#52A535] focus:outline-none resize-none"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-[#646E65] dark:text-[#89958E]">
                  Targeting {formatEditionBadge(edition, version)}
                </div>
                <button
                  type="submit"
                  disabled={loading || !description.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Terminal className="w-4 h-4" />}
                  {loading ? "Generating..." : "Generate Command"}
                </button>
              </div>
            </form>

            {/* Quick ideas */}
            {!result && !loading && (
              <div className="space-y-2">
                <p className="text-xs font-medium text-[#5E685F] dark:text-[#8D9992]">Quick presets</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {QUICK_PROMPTS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleGenerate(undefined, q)}
                      className="text-left p-3.5 rounded-lg border border-[#DCE1DA] dark:border-[#262D34] bg-[#FAFBF9] dark:bg-[#171B1F] hover:border-[#3C8527] dark:hover:border-[#52A535] text-[13px] text-[#2B332C] dark:text-[#CBD3CE] leading-snug transition-colors cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
                <p className="font-semibold">Command generation failed</p>
                <p className="mt-1">{error}</p>
              </div>
            )}

            {/* Loading skeleton */}
            {loading && (
              <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-4 animate-pulse">
                <div className="h-5 w-48 rounded bg-[#E4E9E2] dark:bg-[#252C33]" />
                <div className="h-16 w-full rounded-lg bg-[#E9EDE7] dark:bg-[#1E2429]" />
                <div className="h-24 w-full rounded-lg bg-[#EFF2ED] dark:bg-[#22282E]" />
              </div>
            )}

            {/* Result card */}
            {result && !loading && (
              <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] overflow-hidden">
                <div className="p-5 border-b border-[#E3E7E1] dark:border-[#252C33] flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="font-display text-lg font-semibold text-[#151A15] dark:text-[#F1F5F2]">
                      {result.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#5E685F] dark:text-[#8E9A93] tabular-nums">
                      {result.commandBlockType} · {result.redstoneMode} · Permission: {result.permissionLevel}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleSaveCurrent}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-[#CFD5CD] dark:border-[#30373F] text-[#283029] dark:text-[#DCE3DE] hover:bg-[#EFF2ED] dark:hover:bg-[#242A30] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy("main", result.command)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {copiedKey === "main" ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedKey === "main" ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>

                <div className="p-5 space-y-5">
                  <div>
                    <pre className="p-4 rounded-lg bg-[#F5F7F4] dark:bg-[#101316] border border-[#DCE1DA] dark:border-[#242A30] text-[13px] font-mono text-[#182119] dark:text-[#A4E491] overflow-x-auto whitespace-pre-wrap break-all">
                      {result.command}
                    </pre>
                  </div>

                  {result.alternateCommand && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-medium text-[#5A645B] dark:text-[#8E9A93]">
                          Companion / Undo Command
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy("alt", result.alternateCommand)}
                          className="text-xs font-medium text-[#3C8527] dark:text-[#63BC47] hover:underline cursor-pointer"
                        >
                          {copiedKey === "alt" ? "Copied" : "Copy"}
                        </button>
                      </div>
                      <pre className="p-3 rounded-lg bg-[#F8FAF7] dark:bg-[#13171B] border border-[#E2E7E0] dark:border-[#23292F] text-xs font-mono text-[#2A332B] dark:text-[#CBD3CE] overflow-x-auto whitespace-pre-wrap break-all">
                        {result.alternateCommand}
                      </pre>
                    </div>
                  )}

                  {/* Argument breakdown table */}
                  <div>
                    <h3 className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2.5">
                      Syntax Breakdown
                    </h3>
                    <div className="overflow-x-auto rounded-lg border border-[#E1E5DF] dark:border-[#262C33]">
                      <table className="w-full text-left border-collapse text-sm">
                        <thead>
                          <tr className="bg-[#F2F4F0] dark:bg-[#15191D] border-b border-[#E1E5DF] dark:border-[#262C33]">
                            <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB]">Token</th>
                            <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB]">Purpose</th>
                            <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB]">Example</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.arguments.map((arg, idx) => (
                            <tr key={idx} className="border-b last:border-b-0 border-[#E9ECE7] dark:border-[#22282E]">
                              <td className="px-3.5 py-2 font-mono text-xs text-[#1F4A15] dark:text-[#98DF84] align-top">
                                {arg.token}
                              </td>
                              <td className="px-3.5 py-2 text-xs text-[#2E362F] dark:text-[#CED6D0] align-top">
                                {arg.meaning}
                              </td>
                              <td className="px-3.5 py-2 font-mono text-xs text-[#546055] dark:text-[#95A19A] align-top">
                                {arg.example}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Notes & tips */}
                  <div className="pt-1 space-y-2 text-sm text-[#313A32] dark:text-[#CBD3CE]">
                    <p>
                      <strong className="text-[#141814] dark:text-[#F0F4F1]">Edition notes:</strong>{" "}
                      {result.editionNotes}
                    </p>
                    {result.tips.length > 0 && (
                      <ul className="list-disc pl-5 space-y-1 text-[13px] marker:text-[#3C8527] dark:marker:text-[#52A535]">
                        {result.tips.map((tip, i) => (
                          <li key={i}>{tip}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right saved command library */}
          <div className="lg:col-span-4 rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                Saved Library
              </h2>
              <span className="text-xs text-[#646E65] dark:text-[#8E9A93] tabular-nums">
                {savedCommands.length}
              </span>
            </div>

            {savedCommands.length > 0 && (
              <input
                type="search"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder="Filter saved commands..."
                className="w-full rounded-lg border border-[#D4DAD2] dark:border-[#2D343C] bg-[#F7F9F6] dark:bg-[#121518] px-3 py-1.5 text-xs text-[#1A1F1A] dark:text-[#ECF0ED] placeholder:text-[#788279] focus:border-[#3C8527] focus:outline-none"
              />
            )}

            {filteredSaved.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B756C] dark:text-[#85918A] leading-relaxed">
                {savedCommands.length === 0
                  ? "Save commands here or directly from Assistant code blocks for quick reuse."
                  : "No saved commands match your search."}
              </p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {filteredSaved.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E2E7E0] dark:border-[#262D34] bg-[#F8FAF7] dark:bg-[#14171A] p-3 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => item.spec && setResult(item.spec)}
                        className="text-left text-xs font-semibold text-[#1A1F1A] dark:text-[#ECF0ED] hover:text-[#3C8527] dark:hover:text-[#63BC47] transition-colors cursor-pointer"
                      >
                        {item.title}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCommand(item.id)}
                        aria-label={`Delete ${item.title}`}
                        className="text-[#7B847C] hover:text-[#B93030] transition-colors shrink-0 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[11px] font-mono text-[#48524A] dark:text-[#9CA8A0] line-clamp-2 break-all">
                      {item.command}
                    </p>
                    <div className="flex items-center justify-between pt-0.5 text-[11px] text-[#6B756C] dark:text-[#85918A]">
                      <span>{item.edition === "java" ? "Java" : "Bedrock"} · {item.category}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.id, item.command)}
                        className="inline-flex items-center gap-1 font-medium text-[#3C8527] dark:text-[#63BC47] hover:underline cursor-pointer"
                      >
                        {copiedKey === item.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedKey === item.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
