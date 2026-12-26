import React, { useState } from "react";
import { ArrowRight, Loader2, Search } from "lucide-react";
import type { MinecraftEdition, RecipeResult } from "../types";
import { formatEditionBadge } from "../versions";
import {
  isOfflineOrNetworkError,
  offlineRecipeLookup,
  setCachedResult,
} from "../utils/offlineFallback";

interface CraftingStudioProps {
  edition: MinecraftEdition;
  version: string;
}

const POPULAR_ITEMS = [
  "Crafter",
  "Observer",
  "Hopper",
  "Beacon",
  "Mace",
  "Blast Furnace",
  "Brewing Stand",
  "Shulker Box",
  "Netherite Upgrade",
  "Redstone Comparator",
];

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export const CraftingStudio: React.FC<CraftingStudioProps> = ({ edition, version }) => {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recipe, setRecipe] = useState<RecipeResult | null>(null);

  const handleLookup = async (e?: React.FormEvent, itemOverride?: string) => {
    e?.preventDefault();
    const target = (itemOverride ?? query).trim();
    if (!target || loading) return;

    if (itemOverride) setQuery(itemOverride);
    setLoading(true);
    setError(null);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setRecipe(offlineRecipeLookup(target, edition));
        return;
      }
      const res = await fetch("/api/recipe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemQuery: target,
          edition,
          version,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not look up recipe.");
      }
      const typed = data as RecipeResult;
      setCachedResult("recipe", `${edition}:${target}`, typed);
      setRecipe(typed);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        setRecipe(offlineRecipeLookup(target, edition));
      } else {
        setError(err instanceof Error ? err.message : "Network error while loading recipe.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
            {formatEditionBadge(edition, version)} recipes
          </p>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
            Crafting Studio
          </h1>
          <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
            Look up any crafting, smelting, brewing, or smithing recipe. Click an ingredient to chain-search its recipe immediately.
          </p>
        </div>

        {/* Search bar */}
        <form onSubmit={(e) => handleLookup(e)} className="flex flex-col sm:flex-row gap-2 max-w-2xl">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#737E74] dark:text-[#808C85] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search an item (e.g. Crafter, Observer, Beacon, Mace)..."
              className="w-full rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-white dark:bg-[#191D21] pl-9 pr-3 py-2 text-sm text-[#171C17] dark:text-[#F0F4F1] placeholder:text-[#747E75] focus:border-[#3C8527] dark:focus:border-[#52A535] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Look Up Recipe"}
          </button>
        </form>

        {/* Quick item buttons */}
        <div className="flex flex-wrap gap-1.5">
          {POPULAR_ITEMS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleLookup(undefined, item)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D8DDD6] dark:border-[#282F36] bg-[#FAFBF9] dark:bg-[#191D21] text-[#333D34] dark:text-[#C5CFC8] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {item}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
            <p className="font-semibold">Recipe lookup failed</p>
            <p className="mt-1">{error}</p>
          </div>
        )}

        {loading && (
          <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-6 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5 aspect-square max-w-[300px] rounded-xl bg-[#EAEFE8] dark:bg-[#22282E]" />
              <div className="lg:col-span-7 space-y-3">
                <div className="h-6 w-48 rounded bg-[#E4E9E2] dark:bg-[#252C33]" />
                <div className="h-4 w-full rounded bg-[#EAEFE8] dark:bg-[#20262B]" />
                <div className="h-32 w-full rounded-lg bg-[#EFF2ED] dark:bg-[#1E2429]" />
              </div>
            </div>
          </div>
        )}

        {recipe && !loading && (
          <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-6 space-y-6">
            {/* Header */}
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E3E7E1] dark:border-[#252C33] pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold text-[#141814] dark:text-[#F2F5F3]">
                  {recipe.itemName}
                </h2>
                <p className="mt-1 text-xs text-[#5B655C] dark:text-[#8E9B94] tabular-nums">
                  {recipe.station} · Yields {recipe.yieldCount} · {recipe.category}
                </p>
              </div>
            </div>

            <p className="text-sm text-[#2F3830] dark:text-[#CFD7D1] max-w-3xl leading-relaxed">
              {recipe.summary}
            </p>

            {/* Grid + Output + Ingredients */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* 3x3 Crafting Table grid */}
              <div className="lg:col-span-5 space-y-3">
                <p className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9]">
                  {recipe.station} Layout
                </p>
                <div className="flex items-center gap-3">
                  <div className="grid grid-cols-3 gap-1.5 p-2.5 rounded-xl bg-[#E8ECE6] dark:bg-[#121518] border border-[#D0D6CE] dark:border-[#262D34] w-full max-w-[276px]">
                    {recipe.grid.slice(0, 9).map((slot, idx) => {
                      const filled = Boolean(slot && slot.trim());
                      return (
                        <button
                          key={idx}
                          type="button"
                          disabled={!filled}
                          onClick={() => filled && handleLookup(undefined, slot)}
                          title={filled ? `Look up ${slot}` : "Empty slot"}
                          className={`aspect-square rounded-lg border flex flex-col items-center justify-center p-1.5 text-center transition-colors ${
                            filled
                              ? "bg-white dark:bg-[#1D2227] border-[#C6CEC4] dark:border-[#323A42] hover:border-[#3C8527] dark:hover:border-[#52A535] cursor-pointer"
                              : "bg-[#DDE2DA]/70 dark:bg-[#161A1E] border-[#D2D8D0] dark:border-[#22272D] cursor-default"
                          }`}
                        >
                          {filled && (
                            <>
                              <span className="text-[11px] font-mono font-semibold text-[#3C8527] dark:text-[#63BC47]">
                                {getInitials(slot)}
                              </span>
                              <span className="mt-0.5 text-[10px] leading-tight text-[#232A24] dark:text-[#DCE3DE] line-clamp-2">
                                {slot}
                              </span>
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <ArrowRight className="w-5 h-5 text-[#6D776E] dark:text-[#7D8982] shrink-0 hidden sm:block" />

                  <div className="hidden sm:flex flex-col items-center justify-center w-20 h-20 rounded-xl border border-[#3C8527]/50 dark:border-[#52A535]/50 bg-[#EEF4EC] dark:bg-[#1A241B] p-2 text-center shrink-0">
                    <span className="text-xs font-semibold text-[#182119] dark:text-[#ECF3ED] line-clamp-2 leading-tight">
                      {recipe.itemName}
                    </span>
                    <span className="mt-1 text-[11px] font-mono text-[#3C8527] dark:text-[#63BC47] tabular-nums">
                      ×{recipe.yieldCount}
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[#646E65] dark:text-[#89958E]">
                  Click any filled slot to inspect how to craft that ingredient.
                </p>
              </div>

              {/* Materials table */}
              <div className="lg:col-span-7 space-y-5">
                <div>
                  <h3 className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2">
                    Materials Required
                  </h3>
                  <div className="overflow-x-auto rounded-lg border border-[#E1E5DF] dark:border-[#262C33]">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#F2F4F0] dark:bg-[#15191D] border-b border-[#E1E5DF] dark:border-[#262C33]">
                          <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB]">Item</th>
                          <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB] text-right">Qty</th>
                          <th className="px-3.5 py-2 text-xs font-semibold text-[#3C453D] dark:text-[#B8C2BB]">Where to Find</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recipe.ingredients.map((ing, idx) => (
                          <tr key={idx} className="border-b last:border-b-0 border-[#E9ECE7] dark:border-[#22282E]">
                            <td className="px-3.5 py-2.5 text-xs font-medium">
                              <button
                                type="button"
                                onClick={() => handleLookup(undefined, ing.name)}
                                className="text-[#3C8527] dark:text-[#63BC47] hover:underline cursor-pointer"
                              >
                                {ing.name}
                              </button>
                            </td>
                            <td className="px-3.5 py-2.5 text-xs text-right font-mono tabular-nums text-[#2A332B] dark:text-[#CED6D0]">
                              {ing.quantity}
                            </td>
                            <td className="px-3.5 py-2.5 text-xs text-[#4A544B] dark:text-[#A7B2AA]">
                              {ing.source}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2">
                    Survival Steps
                  </h3>
                  <ol className="list-decimal pl-5 space-y-1.5 text-sm text-[#2E372F] dark:text-[#CFD7D1] marker:text-[#3C8527] dark:marker:text-[#52A535]">
                    {recipe.steps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>

                {recipe.editionDifferences && (
                  <p className="text-xs text-[#5B655C] dark:text-[#929F97] border-t border-[#E5E9E3] dark:border-[#242A30] pt-3">
                    <strong className="text-[#202721] dark:text-[#E5EBE7]">Edition notes:</strong>{" "}
                    {recipe.editionDifferences}
                  </p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
