import React, { useEffect, useState } from "react";
import { Lightbulb, Loader2 } from "lucide-react";
import type { MinecraftEdition, TipsResult } from "../types";
import { formatEditionBadge } from "../versions";
import { isOfflineOrNetworkError, offlineTips, setCachedResult } from "../utils/offlineFallback";

type TipsEdition = MinecraftEdition | "education";

interface TipsHubProps {
  edition: MinecraftEdition;
  version: string;
}

const STANDARD_TOPICS = [
  "Diamond & Ancient Debris Mining",
  "Day 1–3 Survival Mastery",
  "Redstone Essentials",
  "Building Depth & Palettes",
  "Villager Trading Hall",
  "Combat & Mace Tricks",
  "XP & Automatic Farms",
  "Nether & End Prep",
];

const EDUCATION_TOPICS = [
  "Chemistry Lab & Compounds",
  "Code Builder & Agent (MakeCode)",
  "Python Coding in Minecraft",
  "Classroom Mode & World Builder",
  "NPCs, Camera & Portfolio",
  "Allow, Deny & Border Blocks",
  "Redstone & STEM Builds",
  "World Export & .mcworld Tips",
];

const CURATED_STARTERS: Record<TipsEdition, TipsResult> = {
  java: {
    topic: "Essential Java Edition Pro Tips",
    tips: [
      {
        title: "Optimal Diamond & Debris Levels",
        level: "Intermediate",
        summary:
          "Mine diamonds at Y=-58 (just above bedrock lava lakes) and Ancient Debris in the Nether at Y=15 using bed explosions or TNT chains.",
        whyItWorks:
          "Diamond ore density rises smoothly the deeper you go below Y=0, while Ancient Debris peaks specifically between Y=8 and Y=22.",
        shortcut: "Press F3 to view exact XYZ coordinates",
      },
      {
        title: "Off-Hand Swap & Water Clutch",
        level: "Beginner",
        summary:
          "Keep a water bucket on your hotbar and torches, food, or a shield in your off-hand to cancel fall damage and light caves without swapping pickaxes.",
        whyItWorks:
          "A single water source negates all fall damage on impact and lets you escape lava pools by turning them into obsidian.",
        shortcut: "Press F to swap items to off-hand",
      },
      {
        title: "Half-Slab Spawn Proofing",
        level: "Pro",
        summary:
          "Use bottom-half slabs or carpets over redstone floors, Nether bridges, and dark roofs to block hostile mob spawning completely without spamming torches.",
        whyItWorks:
          "Hostile mobs cannot spawn on bottom slabs, carpets, or transparent non-full top surfaces regardless of light level.",
        shortcut: "Shift + Right Click to place against containers",
      },
      {
        title: "Chunk Borders & Durability View",
        level: "Intermediate",
        summary:
          "Align iron farms, slime chunks, and villager breeders cleanly inside single 16×16 chunks, and monitor exact tool durability while caving.",
        whyItWorks:
          "Chunk boundaries determine redstone chunk-loading behavior and help prevent farms from breaking across chunk borders.",
        shortcut: "F3 + G (chunk borders) · F3 + H (tooltips)",
      },
    ],
  },
  bedrock: {
    topic: "Essential Bedrock Edition Pro Tips",
    tips: [
      {
        title: "Optimal Diamond & Debris Levels",
        level: "Intermediate",
        summary:
          "Mine diamonds at Y=-58 just above bedrock and blast for Ancient Debris at Y=15 in the Nether using beds or TNT.",
        whyItWorks:
          "Modern Bedrock terrain generation shares Java's deep ore distribution, peaking for Ancient Debris between Y=8 and Y=22.",
        shortcut: "Settings → Game → Show Coordinates",
      },
      {
        title: "Trident Killer XP Farms",
        level: "Pro",
        summary:
          "Push farm mobs into a 2×2 pit with four pistons pulsing a thrown trident around the floor while holding a Looting III sword.",
        whyItWorks:
          "In Bedrock, a thrown trident retains the player's ownership and benefits from Looting III on your held sword automatically.",
        shortcut: "Hook 4 observers into a piston clock loop",
      },
      {
        title: "Safe Forward Bridging",
        level: "Beginner",
        summary:
          "Bridge directly forward over voids or lava by aiming just past the front edge of the block you are standing on while sneaking or walking.",
        whyItWorks:
          "Bedrock's native front-edge block placement lets you extend bridges rapidly without having to crouch-walk backwards.",
        shortcut: "Hold Place while aiming past the leading edge",
      },
      {
        title: "Fast Inventory & Armor Swapping",
        level: "Intermediate",
        summary:
          "Quick-equip spare elytra, armor pieces, or water buckets without dragging items across slots during boss fights or cave escapes.",
        whyItWorks:
          "Direct hotbar activation swaps matching armor pieces immediately, reducing downtime in combat.",
        shortcut: "Right-click / LT / tap with armor in hand",
      },
    ],
  },
  education: {
    topic: "Essential Education Edition Pro Tips",
    tips: [
      {
        title: "Chemistry Lab Essentials",
        level: "Beginner",
        summary:
          "Pair the Element Constructor, Compound Creator, and Lab Table to craft Underwater Torches (Magnesium + Torch), Underwater TNT (Sodium + TNT), and Ice Bombs (4× Sodium Acetate).",
        whyItWorks:
          "Chemistry blocks unlock real element recipes unavailable in standard Java or Bedrock survival without mods or add-ons.",
        shortcut: "Enable Education toggle · Lab Table for Ice Bombs",
      },
      {
        title: "Code Builder & Agent Automation",
        level: "Intermediate",
        summary:
          "Program your personal Agent using MakeCode Blocks, JavaScript, or Python to strip-mine tunnels, clear land, plant farms, and construct symmetrical builds.",
        whyItWorks:
          "The Agent executes loops and coordinate commands faster and more consistently than manual block placement.",
        shortcut: "Press C to open Code Builder",
      },
      {
        title: "Allow, Deny & Border Blocks",
        level: "Pro",
        summary:
          "Frame protected builds with Border blocks (invisible vertical barriers from bedrock to sky), Allow blocks for buildable zones, and Deny blocks to lock redstone labs.",
        whyItWorks:
          "World Builder permissions let hosts keep shared lesson maps safe from accidental griefing while allowing creative freedom inside designated plots.",
        shortcut: "Run /wb to toggle World Builder mode",
      },
      {
        title: "Camera, Portfolio & NPC Guides",
        level: "Beginner",
        summary:
          "Use the Camera to snap in-game screenshots into a Portfolio for project journals, and spawn NPCs with custom dialogue buttons that run lesson commands.",
        whyItWorks:
          "NPC buttons can trigger /tp, /give, or links cleanly in Adventure Mode, guiding players step by step through custom worlds.",
        shortcut: "Run /summon npc (World Builder required)",
      },
    ],
  },
};

const EDITION_OPTIONS: Array<{ id: TipsEdition; label: string }> = [
  { id: "java", label: "Java" },
  { id: "bedrock", label: "Bedrock" },
  { id: "education", label: "Education" },
];

export const TipsHub: React.FC<TipsHubProps> = ({ edition, version }) => {
  const [tipsEdition, setTipsEdition] = useState<TipsEdition>(edition);
  const [customTopic, setCustomTopic] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TipsResult>(CURATED_STARTERS[edition]);

  useEffect(() => {
    setTipsEdition((prev) => {
      if (prev === "education") return prev;
      setResult(CURATED_STARTERS[edition]);
      return edition;
    });
  }, [edition]);

  const handleSelectEdition = (next: TipsEdition) => {
    setTipsEdition(next);
    setError(null);
    setResult(CURATED_STARTERS[next]);
  };

  const activeTopics = tipsEdition === "education" ? EDUCATION_TOPICS : STANDARD_TOPICS;
  const activeVersion = tipsEdition === "education" ? "All Versions" : version;
  const badgeText =
    tipsEdition === "education"
      ? "Education Edition"
      : formatEditionBadge(tipsEdition, version);

  const loadTips = async (topic: string) => {
    if (!topic.trim() || loading) return;
    setLoading(true);
    setError(null);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setResult(offlineTips(topic, tipsEdition));
        return;
      }
      const res = await fetch("/api/tips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topic.trim(),
          edition: tipsEdition,
          version: activeVersion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not load tips.");
      const typed = data as TipsResult;
      setCachedResult("tips", `${tipsEdition}:${topic.trim()}`, typed);
      setResult(typed);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        setResult(offlineTips(topic, tipsEdition));
      } else {
        setError(err instanceof Error ? err.message : "Failed to fetch Minecraft tips.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
              Curated by Verity · {badgeText}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
              Minecraft Tips &amp; Guides
            </h1>
            <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
              {tipsEdition === "education"
                ? "Explore Chemistry recipes, Code Builder & Agent tricks, Classroom Mode, NPCs, and STEM build tips for Minecraft Education."
                : "Pick a topic or ask for tips on any mechanic to get concise Y-levels, ratios, shortcuts, and survival tricks."}
            </p>
          </div>

          <div
            className="inline-flex items-center rounded-lg border border-[#D4DAD2] dark:border-[#2A3138] bg-[#F2F4F1] dark:bg-[#191D21] p-1 self-start sm:self-auto shrink-0"
            role="tablist"
            aria-label="Tips edition"
          >
            {EDITION_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={tipsEdition === opt.id}
                onClick={() => handleSelectEdition(opt.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  tipsEdition === opt.id
                    ? "bg-[#3C8527] text-white shadow-sm"
                    : "text-[#49534A] dark:text-[#9BA8A0] hover:text-[#151A15] dark:hover:text-[#F0F4F1]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void loadTips(customTopic);
          }}
          className="flex flex-col sm:flex-row gap-2 max-w-2xl"
        >
          <input
            type="text"
            value={customTopic}
            onChange={(e) => setCustomTopic(e.target.value)}
            placeholder={
              tipsEdition === "education"
                ? "Ask for Education tips (e.g. Lab Table recipes, Agent maze)..."
                : "Ask for tips on anything (e.g. Trial Chambers, iron farm)..."
            }
            className="flex-1 rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-white dark:bg-[#191D21] px-3.5 py-2 text-sm text-[#171C17] dark:text-[#F0F4F1] placeholder:text-[#747E75] focus:border-[#3C8527] focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !customTopic.trim()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Lightbulb className="w-4 h-4" />}
            Get Tips
          </button>
        </form>

        <div className="flex flex-wrap gap-1.5">
          {activeTopics.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => void loadTips(t)}
              className="px-3 py-1.5 text-xs font-medium rounded-lg border border-[#D8DDD6] dark:border-[#282F36] bg-[#FAFBF9] dark:bg-[#191D21] text-[#333D34] dark:text-[#C5CFC8] hover:border-[#3C8527] dark:hover:border-[#52A535] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {t}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-lg border border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] px-4 py-3 text-sm text-[#8F2020] dark:text-[#F4A6A6]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 animate-pulse">
            {[1, 2, 3, 4].map((n) => (
              <div key={n} className="h-36 rounded-xl bg-[#EAEFE8] dark:bg-[#1C2126]" />
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <h2 className="font-display text-lg font-semibold text-[#151A15] dark:text-[#F0F4F1]">
              {result.topic}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {result.tips.map((tip, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-2.5"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-display text-[15px] font-semibold text-[#141814] dark:text-[#F0F4F1]">
                      {String(idx + 1).padStart(2, "0")}. {tip.title}
                    </h3>
                    <span className="text-[11px] font-medium text-[#5B655C] dark:text-[#8E9B94] shrink-0">
                      {tip.level}
                    </span>
                  </div>
                  <p className="text-sm text-[#2E372F] dark:text-[#CFD7D1] leading-relaxed">
                    {tip.summary}
                  </p>
                  <p className="text-xs text-[#59635A] dark:text-[#929F97] leading-relaxed">
                    <strong className="text-[#202721] dark:text-[#E5EBE7]">Why it works:</strong>{" "}
                    {tip.whyItWorks}
                  </p>
                  <p className="pt-1 border-t border-[#E6EAE4] dark:border-[#242A30] text-xs font-mono text-[#3C8527] dark:text-[#63BC47]">
                    {tip.shortcut}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
