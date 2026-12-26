import React, { useState } from "react";
import { Bookmark, Check, Compass, Loader2, RotateCcw, Trash2 } from "lucide-react";
import type { BlueprintResult, GameMode, SavedBlueprint } from "../types";
import {
  isOfflineOrNetworkError,
  offlineBlueprint,
  setCachedResult,
} from "../utils/offlineFallback";

const CASTLE_IMG = "/src/assets/images/minecraft_castle_blueprint_1798196046361.jpg";

interface BlueprintStudioProps {
  mode: GameMode;
  savedBlueprints: SavedBlueprint[];
  onSaveBlueprint: (plan: BlueprintResult) => void;
  onToggleCheckedBlock: (blueprintId: string, blockName: string) => void;
  onResetChecklist: (blueprintId: string) => void;
  onDeleteBlueprint: (blueprintId: string) => void;
}

const SCALES = [
  "Starter (9×9 – 13×13)",
  "Medium (15×15 – 25×25)",
  "Grand (30×30+)",
];

const STARTER_IDEAS = [
  "Spruce cliffside tavern with stone brick cellar and glowing balcony lanterns",
  "Compact desert oasis trading hall styled with sandstone and turquoise copper domes",
  "Cherry grove Japanese bridge and koi pavilion overlooking a terraced hillside",
  "Deepslate underground vault library with enchanting alcove and hidden storage room",
];

export const BlueprintStudio: React.FC<BlueprintStudioProps> = ({
  mode,
  savedBlueprints,
  onSaveBlueprint,
  onToggleCheckedBlock,
  onResetChecklist,
  onDeleteBlueprint,
}) => {
  const [idea, setIdea] = useState("");
  const [scale, setScale] = useState(SCALES[1]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activePlan, setActivePlan] = useState<BlueprintResult | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [localChecked, setLocalChecked] = useState<string[]>([]);
  const [imgFailed, setImgFailed] = useState(false);

  const activeSavedRecord = activeSavedId
    ? savedBlueprints.find((b) => b.id === activeSavedId) ?? null
    : null;
  const checkedList = activeSavedRecord ? activeSavedRecord.checkedBlocks : localChecked;

  const handleGenerate = async (e?: React.FormEvent, ideaOverride?: string) => {
    e?.preventDefault();
    const text = (ideaOverride ?? idea).trim();
    if (!text || loading) return;

    if (ideaOverride) setIdea(ideaOverride);
    setLoading(true);
    setError(null);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setActivePlan(offlineBlueprint(text, scale, mode));
        setActiveSavedId(null);
        setLocalChecked([]);
        return;
      }
      const res = await fetch("/api/blueprint", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idea: text,
          scale,
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not create blueprint.");
      }
      const typed = data as BlueprintResult;
      setCachedResult("blueprint", `${mode}:${scale}:${text}`, typed);
      setActivePlan(typed);
      setActiveSavedId(null);
      setLocalChecked([]);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        setActivePlan(offlineBlueprint(text, scale, mode));
        setActiveSavedId(null);
        setLocalChecked([]);
      } else {
        setError(err instanceof Error ? err.message : "Network error while generating blueprint.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleToggleBlock = (blockName: string) => {
    if (activeSavedId) {
      onToggleCheckedBlock(activeSavedId, blockName);
    } else {
      setLocalChecked((prev) =>
        prev.includes(blockName) ? prev.filter((b) => b !== blockName) : [...prev, blockName]
      );
    }
  };

  const handleResetChecks = () => {
    if (activeSavedId) {
      onResetChecklist(activeSavedId);
    } else {
      setLocalChecked([]);
    }
  };

  const totalPaletteCount = activePlan?.palette.length ?? 0;
  const completedCount = activePlan
    ? activePlan.palette.filter((p) => checkedList.includes(p.block)).length
    : 0;
  const progressPct = totalPaletteCount > 0 ? Math.round((completedCount / totalPaletteCount) * 100) : 0;

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
            {mode === "survival" ? "Survival-friendly block gathering" : "Creative architectural detailing"}
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
            Build Blueprint Planner
          </h1>
          <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
            Turn any build idea into footprint dimensions, a block palette with an interactive Survival gathering checklist, and layer-by-layer construction phases.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main builder column */}
          <div className="lg:col-span-8 space-y-5">
            <form
              onSubmit={(e) => handleGenerate(e)}
              className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-4"
            >
              <div>
                <label className="block text-xs font-medium text-[#566057] dark:text-[#94A099] mb-2">
                  Target Footprint Scale
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SCALES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setScale(s)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        scale === s
                          ? "bg-[#3C8527] text-white"
                          : "bg-[#EFF2ED] dark:bg-[#23282E] text-[#353E36] dark:text-[#BCC6BF] hover:bg-[#E1E6DE] dark:hover:bg-[#2C333B]"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="blueprint-idea"
                  className="block text-xs font-medium text-[#566057] dark:text-[#94A099] mb-2"
                >
                  Describe your structure
                </label>
                <textarea
                  id="blueprint-idea"
                  value={idea}
                  onChange={(e) => setIdea(e.target.value)}
                  rows={3}
                  placeholder="Example: A mossy stone watchtower beside a spruce pine bridge with warm lantern lighting and an underground storage basement..."
                  className="w-full rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-3.5 py-2.5 text-sm text-[#171C17] dark:text-[#EEF2EF] placeholder:text-[#747E75] focus:border-[#3C8527] dark:focus:border-[#52A535] focus:outline-none resize-none"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={loading || !idea.trim()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Compass className="w-4 h-4" />}
                  {loading ? "Drafting Plan..." : "Create Blueprint"}
                </button>
              </div>
            </form>

            {/* Empty visual inspiration */}
            {!activePlan && !loading && (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-[#181C20]">
                  {!imgFailed ? (
                    <img
                      src={CASTLE_IMG}
                      alt="Medieval fortress architectural miniature"
                      referrerPolicy="no-referrer"
                      onError={() => setImgFailed(true)}
                      className="w-full h-48 object-cover"
                    />
                  ) : (
                    <div className="w-full h-48 bg-gradient-to-br from-[#1E2620] to-[#13171A]" />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101412]/85 via-[#101412]/30 to-transparent" />
                  <div className="absolute bottom-0 left-0 right-0 p-5">
                    <p className="text-sm font-display font-semibold text-white">
                      Try an architectural preset
                    </p>
                    <p className="text-xs text-[#CFD8D0] mt-0.5">
                      Every blueprint creates a checkable Bill of Materials saved in your browser.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {STARTER_IDEAS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => handleGenerate(undefined, preset)}
                      className="text-left p-3.5 rounded-lg border border-[#DCE1DA] dark:border-[#262D34] bg-[#FAFBF9] dark:bg-[#171B1F] hover:border-[#3C8527] dark:hover:border-[#52A535] text-[13px] text-[#2B332C] dark:text-[#CBD3CE] leading-snug transition-colors cursor-pointer"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
                <p className="font-semibold">Blueprint generation failed</p>
                <p className="mt-1">{error}</p>
              </div>
            )}

            {loading && (
              <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-6 space-y-4 animate-pulse">
                <div className="h-6 w-56 rounded bg-[#E4E9E2] dark:bg-[#252C33]" />
                <div className="grid grid-cols-3 gap-3">
                  <div className="h-16 rounded-lg bg-[#EAEFE8] dark:bg-[#20262B]" />
                  <div className="h-16 rounded-lg bg-[#EAEFE8] dark:bg-[#20262B]" />
                  <div className="h-16 rounded-lg bg-[#EAEFE8] dark:bg-[#20262B]" />
                </div>
                <div className="h-40 rounded-lg bg-[#EFF2ED] dark:bg-[#1E2429]" />
              </div>
            )}

            {/* Active Blueprint Plan */}
            {activePlan && !loading && (
              <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-6 space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E3E7E1] dark:border-[#252C33] pb-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#141814] dark:text-[#F2F5F3]">
                      {activePlan.title}
                    </h2>
                    <p className="mt-1 text-xs text-[#5B655C] dark:text-[#8E9B94] tabular-nums">
                      {activePlan.style} · {activePlan.difficulty} · {activePlan.dimensions.width} × {activePlan.dimensions.depth} × {activePlan.dimensions.height} blocks
                    </p>
                  </div>

                  {!activeSavedId && (
                    <button
                      type="button"
                      onClick={() => onSaveBlueprint(activePlan)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#CFD5CD] dark:border-[#30373F] text-[#283029] dark:text-[#DCE3DE] hover:bg-[#EFF2ED] dark:hover:bg-[#242A30] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5" />
                      Save Blueprint
                    </button>
                  )}
                </div>

                {/* Summary & metrics row */}
                <p className="text-sm text-[#2E372F] dark:text-[#CFD7D1] leading-relaxed">
                  {activePlan.summary}
                </p>

                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-lg bg-[#F4F6F3] dark:bg-[#14171A] border border-[#E2E7E0] dark:border-[#242A30] p-3.5">
                    <p className="text-xs text-[#646E65] dark:text-[#8B9790]">Footprint</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#141814] dark:text-[#F0F4F1] tabular-nums">
                      {activePlan.dimensions.width}×{activePlan.dimensions.depth}
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F4F6F3] dark:bg-[#14171A] border border-[#E2E7E0] dark:border-[#242A30] p-3.5">
                    <p className="text-xs text-[#646E65] dark:text-[#8B9790]">Max Height</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#141814] dark:text-[#F0F4F1] tabular-nums">
                      {activePlan.dimensions.height} blks
                    </p>
                  </div>
                  <div className="rounded-lg bg-[#F4F6F3] dark:bg-[#14171A] border border-[#E2E7E0] dark:border-[#242A30] p-3.5">
                    <p className="text-xs text-[#646E65] dark:text-[#8B9790]">Est. Materials</p>
                    <p className="mt-1 font-mono text-lg font-semibold text-[#141814] dark:text-[#F0F4F1] tabular-nums">
                      ~{activePlan.estimatedStacks} stacks
                    </p>
                  </div>
                </div>

                {/* Interactive Bill of Materials Checklist */}
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                        Block Palette &amp; Gathering Checklist
                      </h3>
                      <p className="text-xs text-[#646E65] dark:text-[#8E9A93] tabular-nums">
                        {completedCount} of {totalPaletteCount} block types gathered ({progressPct}%)
                      </p>
                    </div>
                    {completedCount > 0 && (
                      <button
                        type="button"
                        onClick={handleResetChecks}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5A645B] dark:text-[#96A29B] hover:text-[#151A15] dark:hover:text-[#F0F4F1] cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset
                      </button>
                    )}
                  </div>

                  {/* Subtle progress bar */}
                  <div className="h-1.5 w-full rounded-full bg-[#E5EAE3] dark:bg-[#23292F] overflow-hidden">
                    <div
                      className="h-full bg-[#3C8527] dark:bg-[#52A535] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>

                  <div className="divide-y divide-[#E7EBE5] dark:divide-[#242A30] rounded-lg border border-[#E1E5DF] dark:border-[#262C33]">
                    {activePlan.palette.map((item) => {
                      const checked = checkedList.includes(item.block);
                      return (
                        <button
                          key={item.block}
                          type="button"
                          onClick={() => handleToggleBlock(item.block)}
                          className={`w-full text-left flex items-start gap-3 px-4 py-3 transition-colors cursor-pointer ${
                            checked
                              ? "bg-[#F1F6EF] dark:bg-[#182119]"
                              : "hover:bg-[#F7F9F6] dark:hover:bg-[#1E2328]"
                          }`}
                        >
                          <span
                            className={`mt-0.5 w-4 h-4 rounded flex items-center justify-center border shrink-0 transition-colors ${
                              checked
                                ? "bg-[#3C8527] border-[#3C8527] text-white"
                                : "border-[#AEB7AE] dark:border-[#49535C]"
                            }`}
                          >
                            {checked && <Check className="w-3 h-3" />}
                          </span>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-baseline justify-between gap-2">
                              <span
                                className={`text-sm font-medium ${
                                  checked
                                    ? "line-through text-[#637064] dark:text-[#7D9180]"
                                    : "text-[#171C17] dark:text-[#EFF3F0]"
                                }`}
                              >
                                {item.block}
                              </span>
                              <span className="font-mono text-xs text-[#3C8527] dark:text-[#63BC47] tabular-nums shrink-0">
                                {item.count} ({Math.ceil(item.count / 64)} st)
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-[#5E685F] dark:text-[#8F9B94]">
                              {item.role} · {item.gatherTip}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Construction phases */}
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                    Layer-by-Layer Build Phases
                  </h3>
                  <div className="space-y-2.5">
                    {activePlan.phases.map((phase) => (
                      <div
                        key={phase.step}
                        className="rounded-lg border border-[#E2E7E0] dark:border-[#262D34] bg-[#F9FBF8] dark:bg-[#14171A] p-4"
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="font-display text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                            {String(phase.step).padStart(2, "0")}. {phase.title}
                          </h4>
                          <span className="font-mono text-xs text-[#5B655C] dark:text-[#8E9B94] tabular-nums shrink-0">
                            {phase.heightRange}
                          </span>
                        </div>
                        <p className="mt-1.5 text-sm text-[#323B33] dark:text-[#CBD3CE] leading-relaxed">
                          {phase.instructions}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Lighting & upgrades */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border-t border-[#E3E7E1] dark:border-[#252C33] pt-4 text-sm">
                  <div>
                    <h4 className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-1.5">
                      Lighting &amp; Mob-Proofing
                    </h4>
                    <p className="text-[13px] text-[#313A32] dark:text-[#CBD3CE] leading-relaxed">
                      {activePlan.lightingAndDefense}
                    </p>
                  </div>
                  <div>
                    <h4 className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-1.5">
                      Expansion Ideas
                    </h4>
                    <ul className="list-disc pl-5 space-y-1 text-[13px] text-[#313A32] dark:text-[#CBD3CE] marker:text-[#3C8527] dark:marker:text-[#52A535]">
                      {activePlan.upgrades.map((u, idx) => (
                        <li key={idx}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Saved Blueprints sidebar */}
          <div className="lg:col-span-4 rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#151A15] dark:text-[#F0F4F1]">
                Saved Blueprints
              </h2>
              <span className="text-xs text-[#646E65] dark:text-[#8E9A93] tabular-nums">
                {savedBlueprints.length}
              </span>
            </div>

            {savedBlueprints.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B756C] dark:text-[#85918A] leading-relaxed">
                Save a blueprint to preserve your Survival gathering checklist across sessions.
              </p>
            ) : (
              <div className="space-y-2 max-h-[520px] overflow-y-auto pr-1">
                {savedBlueprints.map((bp) => {
                  const done = bp.plan.palette.filter((p) => bp.checkedBlocks.includes(p.block)).length;
                  const total = bp.plan.palette.length;
                  const isActive = activeSavedId === bp.id;
                  return (
                    <div
                      key={bp.id}
                      className={`rounded-lg border p-3 space-y-1.5 transition-colors ${
                        isActive
                          ? "border-[#3C8527] dark:border-[#52A535] bg-[#F1F6EF] dark:bg-[#1A231B]"
                          : "border-[#E2E7E0] dark:border-[#262D34] bg-[#F8FAF7] dark:bg-[#14171A]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setActivePlan(bp.plan);
                            setActiveSavedId(bp.id);
                          }}
                          className="text-left text-xs font-semibold text-[#1A1F1A] dark:text-[#ECF0ED] hover:text-[#3C8527] dark:hover:text-[#63BC47] transition-colors cursor-pointer"
                        >
                          {bp.plan.title}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteBlueprint(bp.id);
                            if (activeSavedId === bp.id) {
                              setActiveSavedId(null);
                            }
                          }}
                          aria-label={`Delete ${bp.plan.title}`}
                          className="text-[#7B847C] hover:text-[#B93030] transition-colors shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <p className="text-[11px] text-[#646E65] dark:text-[#8E9A93] tabular-nums">
                        {bp.plan.dimensions.width}×{bp.plan.dimensions.depth}×{bp.plan.dimensions.height} · {done}/{total} gathered
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
