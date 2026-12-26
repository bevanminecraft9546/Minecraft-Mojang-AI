import React, { useState } from "react";
import { Moon, Play, RotateCcw, Settings, Sun, Trash2, X } from "lucide-react";
import type { GameMode, MinecraftEdition, ThinkingPreset } from "../types";
import { getVersionsForEdition } from "../versions";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  theme: "dark" | "light";
  onThemeChange: (next: "dark" | "light") => void;
  edition: MinecraftEdition;
  onEditionChange: (next: MinecraftEdition) => void;
  version: string;
  onVersionChange: (next: string) => void;
  mode: GameMode;
  onModeChange: (next: GameMode) => void;
  thinkingLevel: ThinkingPreset;
  onThinkingChange: (next: ThinkingPreset) => void;
  onReplayIntro: () => void;
  savedCounts: {
    threads: number;
    commands: number;
    blueprints: number;
    clones: number;
  };
  onClearSavedData: () => void;
}

const THINKING_OPTIONS: Array<{ id: ThinkingPreset; label: string }> = [
  { id: "minimal", label: "Minimal" },
  { id: "low", label: "Low" },
  { id: "medium", label: "Medium" },
  { id: "high", label: "High" },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  open,
  onClose,
  theme,
  onThemeChange,
  edition,
  onEditionChange,
  version,
  onVersionChange,
  mode,
  onModeChange,
  thinkingLevel,
  onThinkingChange,
  onReplayIntro,
  savedCounts,
  onClearSavedData,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  if (!open) return null;

  const versions = getVersionsForEdition(edition);
  const totalSaved =
    savedCounts.threads +
    savedCounts.commands +
    savedCounts.blueprints +
    savedCounts.clones;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={() => {
        setConfirmClear(false);
        onClose();
      }}
    >
      <div
        className="w-full max-w-[480px] rounded-2xl border border-[#D4DAD2] dark:border-[#2B3238] bg-white dark:bg-[#171A1E] text-[#141814] dark:text-[#EEF3EE] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E3E7E1] dark:border-[#252B31]">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-[#3C8527] dark:text-[#52A535]" />
            <h2
              id="settings-modal-title"
              className="font-display text-base font-bold tracking-tight"
            >
              Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmClear(false);
              onClose();
            }}
            aria-label="Close settings"
            className="p-1.5 rounded-lg text-[#5B655C] dark:text-[#96A29B] hover:bg-[#EFF2ED] dark:hover:bg-[#23292F] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {/* Appearance */}
          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
              Appearance
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onThemeChange("dark")}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  theme === "dark"
                    ? "border-[#3C8527] bg-[#EBF5E7] dark:bg-[#19281A] text-[#285E19] dark:text-[#8CEE71]"
                    : "border-[#D6DCD4] dark:border-[#2B3238] text-[#4C564D] dark:text-[#9CA8A0] hover:border-[#3C8527]/50"
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                Dark
              </button>
              <button
                type="button"
                onClick={() => onThemeChange("light")}
                className={`inline-flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                  theme === "light"
                    ? "border-[#3C8527] bg-[#EBF5E7] dark:bg-[#19281A] text-[#285E19] dark:text-[#8CEE71]"
                    : "border-[#D6DCD4] dark:border-[#2B3238] text-[#4C564D] dark:text-[#9CA8A0] hover:border-[#3C8527]/50"
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                Light
              </button>
            </div>
          </div>

          {/* Minecraft Defaults */}
          <div className="space-y-3 pt-4 border-t border-[#E6EAE4] dark:border-[#23292F]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
              Minecraft Defaults
            </p>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: "java", label: "Java Edition" },
                  { id: "bedrock", label: "Bedrock Edition" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onEditionChange(opt.id)}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                    edition === opt.id
                      ? "border-[#3C8527] bg-[#3C8527] text-white"
                      : "border-[#D6DCD4] dark:border-[#2B3238] text-[#4C564D] dark:text-[#9CA8A0] hover:border-[#3C8527]/50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="settings-version-select"
                  className="text-xs font-medium text-[#525C53] dark:text-[#96A29B]"
                >
                  Version
                </label>
                <select
                  id="settings-version-select"
                  value={version}
                  onChange={(e) => onVersionChange(e.target.value)}
                  className="w-full rounded-lg border border-[#CFD5CD] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-2.5 py-2 text-xs font-medium focus:border-[#3C8527] focus:outline-none cursor-pointer"
                >
                  {versions.map((ver) => (
                    <option key={ver} value={ver}>
                      {ver}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <span className="block text-xs font-medium text-[#525C53] dark:text-[#96A29B]">
                  Game Mode
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#ECEFEB] dark:bg-[#121518]">
                  {(["survival", "creative"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => onModeChange(m)}
                      className={`py-1.5 text-xs font-medium rounded-md capitalize transition-colors cursor-pointer ${
                        mode === m
                          ? "bg-white dark:bg-[#242A30] text-[#141814] dark:text-[#F2F5F3] shadow-xs"
                          : "text-[#586259] dark:text-[#8E9B94]"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Verity Thinking Depth */}
          <div className="space-y-2 pt-4 border-t border-[#E6EAE4] dark:border-[#23292F]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
              Verity Reasoning Depth
            </p>
            <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#ECEFEB] dark:bg-[#121518]">
              {THINKING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onThinkingChange(opt.id)}
                  className={`py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    thinkingLevel === opt.id
                      ? "bg-[#3C8527] text-white"
                      : "text-[#586259] dark:text-[#8E9B94] hover:text-[#141814] dark:hover:text-[#F2F5F3]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Intro Slideshow */}
          <div className="pt-4 border-t border-[#E6EAE4] dark:border-[#23292F]">
            <button
              type="button"
              onClick={() => {
                onClose();
                onReplayIntro();
              }}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#D4DAD2] dark:border-[#2B3238] bg-[#F8FAF7] dark:bg-[#121518] hover:border-[#3C8527]/60 px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" />
              Replay Intro Slideshow
            </button>
          </div>

          {/* Local Storage Data */}
          <div className="space-y-2.5 pt-4 border-t border-[#E6EAE4] dark:border-[#23292F]">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
                Saved Workspace Data
              </p>
              <span className="text-[11px] text-[#667067] dark:text-[#8D9991]">
                {savedCounts.threads} chats · {savedCounts.commands} cmds ·{" "}
                {savedCounts.blueprints} blueprints · {savedCounts.clones} clones
              </span>
            </div>

            {!confirmClear ? (
              <button
                type="button"
                disabled={totalSaved === 0}
                onClick={() => setConfirmClear(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] px-3 py-2 text-xs font-medium text-[#8F2020] dark:text-[#F4A6A6] hover:bg-[#FDF2F2] dark:hover:bg-[#261616] disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Clear Saved Data
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onClearSavedData();
                    setConfirmClear(false);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#C93636] hover:bg-[#B22D2D] px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D4DAD2] dark:border-[#2B3238] px-3 py-2 text-xs font-medium text-[#515B52] dark:text-[#A4B0A8] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
