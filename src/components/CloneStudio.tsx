import React, { useState } from "react";
import { Check, Download, Gamepad2, Loader2, Play, Trash2 } from "lucide-react";
import type { GeneratedCloneResult } from "../types";
import {
  isOfflineOrNetworkError,
  offlineCloneGenerate,
  setCachedResult,
} from "../utils/offlineFallback";

interface CloneStudioProps {
  savedClones: GeneratedCloneResult[];
  onSaveClone: (clone: GeneratedCloneResult) => void;
  onDeleteClone: (id: string) => void;
}

const ENGINES: Array<{
  id: GeneratedCloneResult["engine"];
  label: string;
  desc: string;
}> = [
  { id: "2d-sandbox", label: "2D Block Sandbox", desc: "Side-view jumping, mining & building" },
  { id: "isometric-builder", label: "Isometric Builder", desc: "2.5D stacked voxel town creator" },
  { id: "3d-voxel-canvas", label: "3D Mini Voxel", desc: "Offline ray-projected 3D canvas world" },
];

const QUICK_CLONES = [
  "Cozy Skyblock floating island with oak tree, waterfall, and cobblestone generator",
  "Underground crystal cave miner with glowing ore veins, ladders, and lantern light",
  "Desert pyramid adventure builder with sandstone arches, palm trees, and oasis pond",
  "Snowy taiga cabin world with falling snow particles and warm fireplace blocks",
];

export const CloneStudio: React.FC<CloneStudioProps> = ({
  savedClones,
  onSaveClone,
  onDeleteClone,
}) => {
  const [concept, setConcept] = useState("");
  const [engine, setEngine] = useState<GeneratedCloneResult["engine"]>("2d-sandbox");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeClone, setActiveClone] = useState<GeneratedCloneResult | null>(savedClones[0] ?? null);
  const [autoDownload, setAutoDownload] = useState(true);
  const [downloadedId, setDownloadedId] = useState<string | null>(null);

  const handleGenerate = async (e?: React.FormEvent, conceptOverride?: string) => {
    e?.preventDefault();
    const text = (conceptOverride ?? concept).trim();
    if (!text || loading) return;

    if (conceptOverride) setConcept(conceptOverride);
    setLoading(true);
    setError(null);

    const finalizeClone = (payload: {
      title: string;
      description: string;
      controls: string[];
      html: string;
    }) => {
      const newClone: GeneratedCloneResult = {
        id: `clone-${Date.now()}`,
        createdAt: Date.now(),
        engine,
        title: payload.title,
        description: payload.description,
        controls: Array.isArray(payload.controls) ? payload.controls : [],
        html: payload.html,
      };
      setActiveClone(newClone);
      onSaveClone(newClone);
      if (autoDownload) {
        handleDownloadHtml(newClone);
      }
    };

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        finalizeClone(offlineCloneGenerate(text, engine));
        return;
      }

      const res = await fetch("/api/clone", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ concept: text, engine }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not generate Minecraft clone.");

      const payload = {
        title: data.title,
        description: data.description,
        controls: Array.isArray(data.controls) ? data.controls : [],
        html: data.html,
      };
      setCachedResult("clone", `${engine}:${text}`, payload);
      finalizeClone(payload);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        finalizeClone(offlineCloneGenerate(text, engine));
      } else {
        setError(err instanceof Error ? err.message : "Failed to generate clone.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadHtml = (clone: GeneratedCloneResult) => {
    const blob = new Blob([clone.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = clone.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "minecraft-clone";
    a.download = `${slug}.html`;
    a.href = url;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadedId(clone.id);
    window.setTimeout(() => {
      setDownloadedId((prev) => (prev === clone.id ? null : prev));
    }, 2200);
  };

  const handleDownloadAll = () => {
    savedClones.forEach((clone, idx) => {
      window.setTimeout(() => handleDownloadHtml(clone), idx * 250);
    });
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
            Single-file offline HTML5 games · Built-in Verity helper
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
            Minecraft Clone Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
            Generate your own playable Minecraft-inspired mini-game, play it right here inside the sandbox preview, or download it as an offline HTML file for Windows.
          </p>
        </div>

        <form
          onSubmit={(e) => handleGenerate(e)}
          className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {ENGINES.map((eng) => (
              <button
                key={eng.id}
                type="button"
                onClick={() => setEngine(eng.id)}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  engine === eng.id
                    ? "border-[#3C8527] bg-[#F1F6EF] dark:bg-[#1A241B]"
                    : "border-[#DCE1DA] dark:border-[#262D34] bg-[#F8FAF7] dark:bg-[#131619] hover:border-[#8C9A8E]"
                }`}
              >
                <p className="text-xs font-semibold text-[#151A15] dark:text-[#F0F4F1]">{eng.label}</p>
                <p className="text-[11px] text-[#5C665D] dark:text-[#8E9A93] mt-0.5">{eng.desc}</p>
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={concept}
              onChange={(e) => setConcept(e.target.value)}
              placeholder="Describe your Minecraft clone theme, biome, blocks, and goal..."
              className="flex-1 rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-3 py-2 text-sm text-[#171C17] dark:text-[#F0F4F1] placeholder:text-[#747E75] focus:border-[#3C8527] focus:outline-none"
            />
            <button
              type="submit"
              disabled={loading || !concept.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Gamepad2 className="w-4 h-4" />}
              {loading ? "Building Clone..." : "Build Clone"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {QUICK_CLONES.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => handleGenerate(undefined, preset)}
                  className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-[#DCE1DA] dark:border-[#262D34] text-[#3B443C] dark:text-[#B8C2BB] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors cursor-pointer"
                >
                  {preset.split(" with ")[0]}
                </button>
              ))}
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#4C564D] dark:text-[#A6B2AA] cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={autoDownload}
                onChange={(e) => setAutoDownload(e.target.checked)}
                className="accent-[#3C8527] w-3.5 h-3.5 rounded cursor-pointer"
              />
              Auto-download when ready (.html)
            </label>
          </div>
        </form>

        {error && (
          <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
            {error}
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-10 text-center space-y-2.5">
            <Loader2 className="w-6 h-6 animate-spin text-[#3C8527] mx-auto" />
            <p className="text-sm font-medium text-[#151A15] dark:text-[#F0F4F1]">
              Generating playable single-file Minecraft clone...
            </p>
            <p className="text-xs text-[#646E65] dark:text-[#8E9A93]">
              {autoDownload
                ? "It will automatically download as a playable .html file once finished."
                : "Creating procedural canvas textures, controls, and offline Verity helper."}
            </p>
          </div>
        )}

        {/* Live playable clone iframe */}
        {activeClone && !loading && (
          <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E3E7E1] dark:border-[#252C33] flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                  {activeClone.title}
                </h2>
                <p className="text-xs text-[#5E685F] dark:text-[#8E9A93]">
                  {activeClone.description}
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleDownloadHtml(activeClone)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {downloadedId === activeClone.id ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {downloadedId === activeClone.id ? "Downloaded (.html)" : "Download Playable (.html)"}
              </button>
            </div>

            <div className="w-full h-[460px] bg-[#111518]">
              <iframe
                title={activeClone.title}
                srcDoc={activeClone.html}
                sandbox="allow-scripts"
                className="w-full h-full border-0"
              />
            </div>

            {activeClone.controls.length > 0 && (
              <div className="px-5 py-2.5 border-t border-[#E3E7E1] dark:border-[#252C33] text-xs text-[#566057] dark:text-[#96A29B]">
                Controls: {activeClone.controls.join(" · ")}
              </div>
            )}
          </div>
        )}

        {/* Saved Clones List */}
        {savedClones.length > 0 && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                Your Generated Clones ({savedClones.length})
              </h2>
              {savedClones.length > 1 && (
                <button
                  type="button"
                  onClick={handleDownloadAll}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-lg border border-[#CED4CC] dark:border-[#2E353D] text-[#353F36] dark:text-[#C5CFC8] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download All (.html)
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {savedClones.map((clone) => (
                <div
                  key={clone.id}
                  className="rounded-lg border border-[#DCE1DA] dark:border-[#262D34] bg-white dark:bg-[#191D21] p-4 flex flex-col gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1] leading-snug">
                      {clone.title}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteClone(clone.id);
                        if (activeClone?.id === clone.id) setActiveClone(null);
                      }}
                      aria-label={`Delete ${clone.title}`}
                      className="text-[#7C867D] hover:text-[#B93030] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#5E685F] dark:text-[#8E9A93] line-clamp-2">
                    {clone.description}
                  </p>
                  <div className="mt-auto pt-2 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveClone(clone)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#3C8527] dark:text-[#63BC47] hover:underline cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      Play
                    </button>
                    <span className="text-[#B4BEB5] dark:text-[#3A434B]" aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => handleDownloadHtml(clone)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#4B554C] dark:text-[#B2BEB6] hover:underline cursor-pointer"
                    >
                      {downloadedId === clone.id ? (
                        <Check className="w-3 h-3 text-[#3C8527] dark:text-[#63BC47]" />
                      ) : (
                        <Download className="w-3 h-3" />
                      )}
                      {downloadedId === clone.id ? "Downloaded" : "Download (.html)"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
