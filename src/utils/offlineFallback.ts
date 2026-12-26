import type {
  BlueprintResult,
  CommandSpecResult,
  GameMode,
  GeneratedCloneResult,
  LearnLevel,
  MinecraftEdition,
  MinecraftTip,
  RecipeResult,
  SkinPalette,
  TipsResult,
  VerityActionResult,
} from "../types";

const CACHE_STORAGE_KEY = "mma-offline-cache-v1";
const MAX_CACHE_ENTRIES = 60;

interface CacheStore {
  entries: Record<string, { value: unknown; savedAt: number }>;
}

function readCacheStore(): CacheStore {
  try {
    const raw = window.localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return { entries: {} };
    const parsed = JSON.parse(raw) as CacheStore;
    if (parsed && typeof parsed.entries === "object" && parsed.entries) {
      return parsed;
    }
  } catch {
    // Ignore storage parse failure
  }
  return { entries: {} };
}

export function getCachedResult<T>(namespace: string, key: string): T | null {
  if (typeof window === "undefined") return null;
  const normalized = `${namespace}:${key.trim().toLowerCase()}`;
  const store = readCacheStore();
  const hit = store.entries[normalized];
  return hit ? (hit.value as T) : null;
}

export function setCachedResult<T>(namespace: string, key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    const normalized = `${namespace}:${key.trim().toLowerCase()}`;
    const store = readCacheStore();
    store.entries[normalized] = { value, savedAt: Date.now() };

    const keys = Object.keys(store.entries);
    if (keys.length > MAX_CACHE_ENTRIES) {
      keys
        .sort((a, b) => (store.entries[a]?.savedAt ?? 0) - (store.entries[b]?.savedAt ?? 0))
        .slice(0, keys.length - MAX_CACHE_ENTRIES)
        .forEach((oldKey) => {
          delete store.entries[oldKey];
        });
    }

    window.localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function isOfflineOrNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  if (err instanceof TypeError) return true;
  if (err instanceof Error) {
    return /failed to fetch|network|offline|load failed/i.test(err.message);
  }
  return false;
}

/* ──────────────────────────────────────────────────────────
 * 1. Offline Crafting Recipes Library
 * ────────────────────────────────────────────────────────── */
const OFFLINE_RECIPES: Record<string, RecipeResult> = {
  crafter: {
    itemName: "Crafter",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Automated crafting block that crafts items when powered by a Redstone pulse.",
    grid: [
      "Iron Ingot", "Iron Ingot", "Iron Ingot",
      "Iron Ingot", "Crafting Table", "Iron Ingot",
      "Redstone Dust", "Dropper", "Redstone Dust",
    ],
    ingredients: [
      { name: "Iron Ingot", quantity: "5", source: "Smelt Iron Ore in a Furnace" },
      { name: "Crafting Table", quantity: "1", source: "4 Wooden Planks" },
      { name: "Redstone Dust", quantity: "2", source: "Mine Redstone Ore at Y=-58" },
      { name: "Dropper", quantity: "1", source: "7 Cobblestone + 1 Redstone Dust" },
    ],
    steps: [
      "Place the Crafting Table in the exact center slot and Dropper directly underneath it.",
      "Place Iron Ingots across the top row and both middle side slots, then fill bottom corners with Redstone Dust.",
      "Power with a clock or button pulse; click slots inside the Crafter UI to lock unused grid spaces.",
    ],
    editionDifferences: "Identical 3×3 recipe in both Java and Bedrock Edition (1.21+).",
  },
  observer: {
    itemName: "Observer",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Detects block state updates on its face and emits a crisp 1-tick Redstone pulse from its back.",
    grid: [
      "Cobblestone", "Cobblestone", "Cobblestone",
      "Redstone Dust", "Redstone Dust", "Nether Quartz",
      "Cobblestone", "Cobblestone", "Cobblestone",
    ],
    ingredients: [
      { name: "Cobblestone", quantity: "6", source: "Mine Stone with a Pickaxe" },
      { name: "Redstone Dust", quantity: "2", source: "Mine Redstone Ore" },
      { name: "Nether Quartz", quantity: "1", source: "Mine Nether Quartz Ore in the Nether" },
    ],
    steps: [
      "Line the top and bottom rows completely with Cobblestone.",
      "Put 2 Redstone Dust in the left & center slots and 1 Nether Quartz on the right middle slot.",
      "Place facing the block you want to monitor (the arrow on top points toward the Redstone output).",
    ],
    editionDifferences: "Same recipe on Java and Bedrock; Bedrock pistons take 1 tick longer on some clocks.",
  },
  hopper: {
    itemName: "Hopper",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Collects dropped items above it and transfers them into adjacent containers.",
    grid: [
      "Iron Ingot", "", "Iron Ingot",
      "Iron Ingot", "Chest", "Iron Ingot",
      "", "Iron Ingot", "",
    ],
    ingredients: [
      { name: "Iron Ingot", quantity: "5", source: "Smelt Raw Iron" },
      { name: "Chest", quantity: "1", source: "8 Wooden Planks" },
    ],
    steps: [
      "Place a Chest in the center slot of the crafting grid.",
      "Arrange 5 Iron Ingots in a V-shape around and below the Chest.",
      "Sneak-click onto a Chest or Furnace so the Hopper nozzle points directly into it.",
    ],
    editionDifferences: "Same crafting recipe in Java and Bedrock Edition.",
  },
  beacon: {
    itemName: "Beacon",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Utility",
    summary: "Projects a sky beam and grants Status Effects like Haste II, Speed, and Regeneration near a pyramid base.",
    grid: [
      "Glass", "Glass", "Glass",
      "Glass", "Nether Star", "Glass",
      "Obsidian", "Obsidian", "Obsidian",
    ],
    ingredients: [
      { name: "Glass", quantity: "5", source: "Smelt Sand in a Furnace" },
      { name: "Nether Star", quantity: "1", source: "Defeat the Wither boss" },
      { name: "Obsidian", quantity: "3", source: "Pour Water onto Lava source blocks, mine with Diamond+ Pickaxe" },
    ],
    steps: [
      "Fill the bottom row with 3 Obsidian and the center slot with your Nether Star.",
      "Surround the top and middle sides with 5 Glass blocks.",
      "Place the Beacon atop a 1–4 layer pyramid of Iron, Gold, Emerald, Diamond, or Netherite blocks with sky access.",
    ],
    editionDifferences: "Java and Bedrock share the exact recipe and pyramid tiers.",
  },
  mace: {
    itemName: "Mace",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Combat",
    summary: "Heavy melee weapon whose smash attack converts fall height into devastating knockback and damage.",
    grid: [
      "", "Heavy Core", "",
      "", "Breeze Rod", "",
      "", "", "",
    ],
    ingredients: [
      { name: "Heavy Core", quantity: "1", source: "Rare drop from Ominous Vaults in Trial Chambers" },
      { name: "Breeze Rod", quantity: "1", source: "Dropped by Breezes in Trial Chambers" },
    ],
    steps: [
      "Place 1 Heavy Core directly above 1 Breeze Rod in any vertical column.",
      "Jump or Wind Charge boost before striking mobs to negate fall damage and amplify smash damage.",
      "Repair with Breeze Rods on an Anvil and enchant with Density, Breach, or Wind Burst.",
    ],
    editionDifferences: "Added in Java 1.21 and Bedrock 1.21 with identical crafting.",
  },
  "blast furnace": {
    itemName: "Blast Furnace",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Utility",
    summary: "Smelts ores, raw metals, and armor twice as fast as a standard Furnace.",
    grid: [
      "Iron Ingot", "Iron Ingot", "Iron Ingot",
      "Iron Ingot", "Furnace", "Iron Ingot",
      "Smooth Stone", "Smooth Stone", "Smooth Stone",
    ],
    ingredients: [
      { name: "Iron Ingot", quantity: "5", source: "Smelt Raw Iron" },
      { name: "Furnace", quantity: "1", source: "8 Cobblestone" },
      { name: "Smooth Stone", quantity: "3", source: "Smelt Stone in a regular Furnace" },
    ],
    steps: [
      "Smelt Cobblestone into Stone, then smelt Stone once more into Smooth Stone.",
      "Put the Furnace in the center, 3 Smooth Stone along the bottom, and 5 Iron Ingots around the top and sides.",
    ],
    editionDifferences: "Identical in Java and Bedrock; also serves as an Armorer villager workstation.",
  },
  "brewing stand": {
    itemName: "Brewing Stand",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Brewing",
    summary: "Crafts potions from Water Bottles, Nether Wart, and modifier ingredients powered by Blaze Powder.",
    grid: [
      "", "", "",
      "", "Blaze Rod", "",
      "Cobblestone", "Cobblestone", "Cobblestone",
    ],
    ingredients: [
      { name: "Blaze Rod", quantity: "1", source: "Defeat Blazes in a Nether Fortress" },
      { name: "Cobblestone", quantity: "3", source: "Mine Stone" },
    ],
    steps: [
      "Place 3 Cobblestone (or Blackstone/Cobbled Deepslate) across the bottom row.",
      "Place 1 Blaze Rod directly in the center slot.",
      "Fuel the left blaze slot with Blaze Powder before brewing Awkward Potions.",
    ],
    editionDifferences: "Identical in Java and Bedrock Edition.",
  },
  "shulker box": {
    itemName: "Shulker Box",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Storage",
    summary: "Portable 27-slot chest that keeps all stored items inside even when broken and carried.",
    grid: [
      "", "Shulker Shell", "",
      "", "Chest", "",
      "", "Shulker Shell", "",
    ],
    ingredients: [
      { name: "Shulker Shell", quantity: "2", source: "Defeat Shulkers in End Cities" },
      { name: "Chest", quantity: "1", source: "8 Wooden Planks" },
    ],
    steps: [
      "Place a Chest in the center slot.",
      "Place 1 Shulker Shell above the Chest and 1 Shulker Shell below it.",
      "Combine with any Dye in a crafting grid to color-code your inventory.",
    ],
    editionDifferences: "Identical in Java and Bedrock Edition.",
  },
  "netherite upgrade": {
    itemName: "Netherite Upgrade Smithing Template",
    station: "Crafting Table (Duplication)",
    yieldCount: 2,
    category: "Equipment",
    summary: "Required template to upgrade Diamond gear into Netherite at a Smithing Table.",
    grid: [
      "Diamond", "Netherite Upgrade", "Diamond",
      "Diamond", "Netherrack", "Diamond",
      "Diamond", "Diamond", "Diamond",
    ],
    ingredients: [
      { name: "Diamond", quantity: "7", source: "Mine Diamond Ore at Y=-58" },
      { name: "Netherite Upgrade", quantity: "1", source: "Found inside Bastion Remnant chests" },
      { name: "Netherrack", quantity: "1", source: "Mined anywhere in the Nether" },
    ],
    steps: [
      "First find one Netherite Upgrade template in a Bastion Remnant (guaranteed in Treasure Room chests).",
      "Place the template top-center, Netherrack in the center, and surround with 7 Diamonds to duplicate into 2 templates.",
    ],
    editionDifferences: "Added in 1.20 for both Java and Bedrock Edition.",
  },
  "redstone comparator": {
    itemName: "Redstone Comparator",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Measures container fullness, compares signal strengths, or subtracts side Redstone inputs.",
    grid: [
      "", "Redstone Torch", "",
      "Redstone Torch", "Nether Quartz", "Redstone Torch",
      "Stone", "Stone", "Stone",
    ],
    ingredients: [
      { name: "Redstone Torch", quantity: "3", source: "1 Stick + 1 Redstone Dust each" },
      { name: "Nether Quartz", quantity: "1", source: "Mine Quartz Ore in the Nether" },
      { name: "Stone", quantity: "3", source: "Smelt Cobblestone in a Furnace" },
    ],
    steps: [
      "Place 3 smooth regular Stone (not Cobblestone) along the bottom row.",
      "Place 1 Nether Quartz in the center and arrange 3 Redstone Torches around it in a triangle.",
    ],
    editionDifferences: "Same recipe and modes in Java and Bedrock Edition.",
  },
  piston: {
    itemName: "Piston",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Pushes up to 12 blocks forward when powered by Redstone.",
    grid: [
      "Wooden Planks", "Wooden Planks", "Wooden Planks",
      "Cobblestone", "Iron Ingot", "Cobblestone",
      "Cobblestone", "Redstone Dust", "Cobblestone",
    ],
    ingredients: [
      { name: "Wooden Planks", quantity: "3", source: "Any wood logs" },
      { name: "Cobblestone", quantity: "4", source: "Mine Stone" },
      { name: "Iron Ingot", quantity: "1", source: "Smelt Iron Ore" },
      { name: "Redstone Dust", quantity: "1", source: "Mine Redstone Ore" },
    ],
    steps: [
      "Put 3 Planks across the top row, Iron Ingot center, Redstone Dust bottom-center, and Cobblestone in the 4 remaining slots.",
    ],
    editionDifferences: "Java Pistons feature quasi-connectivity; Bedrock Pistons can push tile entities like Chests.",
  },
  "sticky piston": {
    itemName: "Sticky Piston",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Pushes and pulls attached blocks when powered and unpowered.",
    grid: [
      "", "Slimeball", "",
      "", "Piston", "",
      "", "", "",
    ],
    ingredients: [
      { name: "Slimeball", quantity: "1", source: "Defeat Slimes in Swamps or Slime Chunks" },
      { name: "Piston", quantity: "1", source: "3 Planks + 4 Cobblestone + 1 Iron + 1 Redstone" },
    ],
    steps: ["Place 1 Slimeball directly above 1 regular Piston in the crafting grid."],
    editionDifferences: "In Java, a 1-tick pulse causes a Sticky Piston to spit out its block; Bedrock does not.",
  },
  "enchanting table": {
    itemName: "Enchanting Table",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Utility",
    summary: "Enchants tools, weapons, armor, and books up to Level 30 when ringed with 15 Bookshelves.",
    grid: [
      "", "Book", "",
      "Diamond", "Obsidian", "Diamond",
      "Obsidian", "Obsidian", "Obsidian",
    ],
    ingredients: [
      { name: "Book", quantity: "1", source: "3 Paper + 1 Leather" },
      { name: "Diamond", quantity: "2", source: "Mine Diamond Ore" },
      { name: "Obsidian", quantity: "4", source: "Water + Lava source" },
    ],
    steps: [
      "Place 4 Obsidian in an inverted T across the bottom and center.",
      "Place 2 Diamonds on the middle left/right and 1 Book at top-center.",
    ],
    editionDifferences: "Identical in Java and Bedrock Edition.",
  },
  anvil: {
    itemName: "Anvil",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Utility",
    summary: "Combines Enchanted Books, repairs tools, and renames items using XP levels.",
    grid: [
      "Block of Iron", "Block of Iron", "Block of Iron",
      "", "Iron Ingot", "",
      "Iron Ingot", "Iron Ingot", "Iron Ingot",
    ],
    ingredients: [
      { name: "Block of Iron", quantity: "3", source: "27 Iron Ingots total" },
      { name: "Iron Ingot", quantity: "4", source: "Smelt Iron Ore" },
    ],
    steps: [
      "Place 3 Blocks of Iron across the entire top row (31 Iron Ingots total for the full craft).",
      "Place 1 Iron Ingot in the center and 3 Iron Ingots across the bottom row.",
    ],
    editionDifferences: "Same recipe on Java and Bedrock Edition.",
  },
  "ender chest": {
    itemName: "Ender Chest",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Storage",
    summary: "Cloud-linked personal storage chest accessible across dimensions from any Ender Chest.",
    grid: [
      "Obsidian", "Obsidian", "Obsidian",
      "Obsidian", "Eye of Ender", "Obsidian",
      "Obsidian", "Obsidian", "Obsidian",
    ],
    ingredients: [
      { name: "Obsidian", quantity: "8", source: "Water + Lava source" },
      { name: "Eye of Ender", quantity: "1", source: "1 Ender Pearl + 1 Blaze Powder" },
    ],
    steps: [
      "Place 1 Eye of Ender in the center slot and surround it with 8 Obsidian.",
      "Always mine with a Silk Touch pickaxe so it drops as an Ender Chest instead of 8 Obsidian.",
    ],
    editionDifferences: "Same recipe and behavior across Java and Bedrock.",
  },
  shield: {
    itemName: "Shield",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Combat",
    summary: "Blocks melee arrows, Creeper blasts, and Ravager hits cleanly.",
    grid: [
      "Wooden Planks", "Iron Ingot", "Wooden Planks",
      "Wooden Planks", "Wooden Planks", "Wooden Planks",
      "", "Wooden Planks", "",
    ],
    ingredients: [
      { name: "Wooden Planks", quantity: "6", source: "Any Wood Logs" },
      { name: "Iron Ingot", quantity: "1", source: "Smelt Iron Ore" },
    ],
    steps: [
      "Place 1 Iron Ingot top-center, Planks on the top corners, full middle row, and bottom-center.",
    ],
    editionDifferences: "Right-click to block on Java; Sneak/Crouch to raise the shield on Bedrock.",
  },
  "crafting table": {
    itemName: "Crafting Table",
    station: "Inventory 2×2 Grid",
    yieldCount: 1,
    category: "Utility",
    summary: "Unlocks the 3×3 crafting grid needed for tools, armor, and machinery.",
    grid: [
      "Wooden Planks", "Wooden Planks", "",
      "Wooden Planks", "Wooden Planks", "",
      "", "", "",
    ],
    ingredients: [{ name: "Wooden Planks", quantity: "4", source: "1 Wood Log → 4 Planks" }],
    steps: ["Fill any 2×2 square of your inventory crafting grid with 4 Wooden Planks."],
    editionDifferences: "Identical in all Minecraft editions.",
  },
  furnace: {
    itemName: "Furnace",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Utility",
    summary: "Smelts ores, cooks food, and turns Sand into Glass.",
    grid: [
      "Cobblestone", "Cobblestone", "Cobblestone",
      "Cobblestone", "", "Cobblestone",
      "Cobblestone", "Cobblestone", "Cobblestone",
    ],
    ingredients: [{ name: "Cobblestone", quantity: "8", source: "Mine Stone (or Blackstone / Deepslate)" }],
    steps: ["Ring the outer 8 slots with Cobblestone, leaving the center empty."],
    editionDifferences: "Identical in Java and Bedrock Edition.",
  },
  "redstone repeater": {
    itemName: "Redstone Repeater",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Redstone",
    summary: "Boosts Redstone signals back to strength 15 and adds 1–4 ticks of delay.",
    grid: [
      "", "", "",
      "Redstone Torch", "Redstone Dust", "Redstone Torch",
      "Stone", "Stone", "Stone",
    ],
    ingredients: [
      { name: "Redstone Torch", quantity: "2", source: "Stick + Redstone Dust" },
      { name: "Redstone Dust", quantity: "1", source: "Mine Redstone Ore" },
      { name: "Stone", quantity: "3", source: "Smelt Cobblestone" },
    ],
    steps: ["Place 3 Stone across the bottom row, Redstone Dust center, and 2 Redstone Torches on the middle sides."],
    editionDifferences: "Identical recipe in Java and Bedrock.",
  },
  torch: {
    itemName: "Torch",
    station: "Inventory 2×2 Grid",
    yieldCount: 4,
    category: "Lighting",
    summary: "Prevents hostile mob spawns within light radius and illuminates caves.",
    grid: [
      "", "Coal", "",
      "", "Stick", "",
      "", "", "",
    ],
    ingredients: [
      { name: "Coal or Charcoal", quantity: "1", source: "Mine Coal Ore or smelt Logs" },
      { name: "Stick", quantity: "1", source: "2 Wooden Planks" },
    ],
    steps: ["Place 1 Coal or Charcoal directly above 1 Stick."],
    editionDifferences: "Identical in Java, Bedrock, and Education Edition.",
  },
  "diamond pickaxe": {
    itemName: "Diamond Pickaxe",
    station: "Crafting Table",
    yieldCount: 1,
    category: "Tools",
    summary: "High-durability pickaxe capable of mining Obsidian and Ancient Debris.",
    grid: [
      "Diamond", "Diamond", "Diamond",
      "", "Stick", "",
      "", "Stick", "",
    ],
    ingredients: [
      { name: "Diamond", quantity: "3", source: "Mine Diamond Ore at Y=-58" },
      { name: "Stick", quantity: "2", source: "2 Wooden Planks" },
    ],
    steps: ["Place 3 Diamonds across the top row and 2 Sticks vertically down the center."],
    editionDifferences: "Identical in Java and Bedrock Edition.",
  },
};

export function offlineRecipeLookup(itemQuery: string, edition: MinecraftEdition): RecipeResult {
  const cached = getCachedResult<RecipeResult>("recipe", `${edition}:${itemQuery}`);
  if (cached) return cached;

  const q = itemQuery.trim().toLowerCase();
  if (OFFLINE_RECIPES[q]) return OFFLINE_RECIPES[q];

  const partialKey = Object.keys(OFFLINE_RECIPES).find(
    (k) => k.includes(q) || q.includes(k)
  );
  if (partialKey) return OFFLINE_RECIPES[partialKey];

  return {
    itemName: itemQuery.trim(),
    station: "Crafting Table (Offline Lookup)",
    yieldCount: 1,
    category: "Offline Guide",
    summary: `Exact offline grid for "${itemQuery.trim()}" is not in the built-in 21-item offline pack yet. Check the in-game Recipe Book (green book icon in ${edition === "java" ? "Java" : "Bedrock"}) or connect once to fetch and cache it automatically for future offline use.`,
    grid: ["", "", "", "", itemQuery.trim(), "", "", "", ""],
    ingredients: [
      { name: itemQuery.trim(), quantity: "Check Recipe Book", source: "In-game Crafting Table Recipe Book" },
    ],
    steps: [
      "Open a Crafting Table in Minecraft and click the green Recipe Book icon.",
      "Type the item name in the search bar and toggle 'Showing All' to preview missing ingredients.",
      "Once you search this item online here once, it will be saved locally for offline access.",
    ],
    editionDifferences: "Both Java and Bedrock include an interactive in-game Recipe Book.",
  };
}

/* ──────────────────────────────────────────────────────────
 * 2. Offline Command Builder
 * ────────────────────────────────────────────────────────── */
export function offlineCommandSpec(
  description: string,
  edition: MinecraftEdition,
  _version: string,
  category: string
): CommandSpecResult {
  const cached = getCachedResult<CommandSpecResult>("cmd", `${edition}:${description}`);
  if (cached) return cached;

  const q = description.toLowerCase();
  const isJava = edition === "java";

  if (q.includes("villager") || q.includes("trade") || q.includes("merchant")) {
    return {
      title: "Custom Villager / Trader (Offline)",
      command: isJava
        ? `/summon minecraft:villager ~ ~1 ~ {Invulnerable:1b,Silent:1b,NoAI:1b,VillagerData:{profession:"minecraft:librarian",level:5,type:"minecraft:plains"},Offers:{Recipes:[{buy:{id:"minecraft:emerald",count:12},sell:{id:"minecraft:enchanted_book",count:1,components:{"minecraft:stored_enchantments":{"minecraft:mending":1}}},maxUses:999}]}}`
        : `/summon villager ~ ~1 ~ minecraft:become_librarian`,
      alternateCommand: isJava
        ? `/summon minecraft:wandering_trader ~ ~1 ~ {NoAI:1b,Silent:1b}`
        : `/dialogue open @e[type=npc,c=1] @p`,
      permissionLevel: "OP Level 2 (Cheats Enabled)",
      commandBlockType: "Impulse",
      redstoneMode: "Needs Redstone",
      editionNotes: isJava
        ? "Java 1.20.5+ uses item components (`components:{...}`) instead of legacy `tag:{}`."
        : "Bedrock does not support raw JSON NBT in `/summon`; spawn an NPC or Librarian and customize trades via behavior packs.",
      arguments: [
        { token: "~ ~1 ~", meaning: "Spawn 1 block above the player or command block", example: "~ ~1 ~" },
        { token: "NoAI / Invulnerable", meaning: "Keeps the trader stationary and unkillable (Java)", example: "NoAI:1b" },
      ],
      tips: [
        "Run inside a standard Impulse Command Block powered by a button.",
        "Offline mode used built-in Java/Bedrock syntax templates.",
      ],
    };
  }

  if (q.includes("fill") || q.includes("replace") || q.includes("stone brick") || category.includes("Fill")) {
    return {
      title: "Area Fill & Replace Command (Offline)",
      command: isJava
        ? `/fill ~-15 ~-5 ~-15 ~15 ~5 ~15 minecraft:stone_bricks replace minecraft:cobblestone`
        : `/fill ~-15 ~-5 ~-15 ~15 ~5 ~15 stonebrick replace cobblestone`,
      alternateCommand: isJava
        ? `/fill ~-10 ~-1 ~-10 ~10 ~-1 ~10 minecraft:grass_block`
        : `/fill ~-10 ~-1 ~-10 ~10 ~-1 ~10 grass_block`,
      permissionLevel: "OP Level 2 (Cheats Enabled)",
      commandBlockType: "Chat",
      redstoneMode: "Not Applicable",
      editionNotes: isJava
        ? "Java allows replacing up to 32,768 blocks per `/fill` command."
        : "Bedrock also caps `/fill` at 32,768 blocks; split larger builds into smaller regions.",
      arguments: [
        { token: "~-15 ~-5 ~-15 ~15 ~5 ~15", meaning: "Relative bounding box around you", example: "~-15 ~-5 ~-15 ~15 ~5 ~15" },
        { token: "replace", meaning: "Only swaps matching blocks instead of overwriting air", example: "replace cobblestone" },
      ],
      tips: [
        "Stand at the center of the region before running relative `~` coordinates.",
        "Test on a small radius (`~-3` to `~3`) before large terrain edits.",
      ],
    };
  }

  if (q.includes("detect") || q.includes("execute") || q.includes("emerald") || category.includes("Execute")) {
    return {
      title: "Player Trigger & Sound Effect (Offline)",
      command: isJava
        ? `/execute as @a at @s if block ~ ~-1 ~ minecraft:emerald_block run playsound minecraft:entity.player.levelup master @s ~ ~ ~ 1 1`
        : `/execute as @a at @s if block ~ ~-1 ~ emerald_block run playsound random.levelup @s ~ ~ ~ 1 1`,
      alternateCommand: isJava
        ? `/execute as @a at @s if block ~ ~-1 ~ minecraft:emerald_block run effect give @s minecraft:speed 3 1 true`
        : `/execute as @a at @s if block ~ ~-1 ~ emerald_block run effect @s speed 3 1 true`,
      permissionLevel: "OP Level 2 (Cheats Enabled)",
      commandBlockType: "Repeat",
      redstoneMode: "Always Active",
      editionNotes: "Uses the modern unified `execute as @a at @s if block` syntax supported in both Java & modern Bedrock.",
      arguments: [
        { token: "@a / @s", meaning: "Evaluate for every player individually", example: "as @a at @s" },
        { token: "~ ~-1 ~", meaning: "Checks the block directly beneath the player's feet", example: "if block ~ ~-1 ~ emerald_block" },
      ],
      tips: [
        "Put this in a Repeating Always-Active Command Block near spawn or a ticking area.",
        "Pair with a Chain Conditional Command Block for one-time rewards.",
      ],
    };
  }

  if (q.includes("effect") || q.includes("speed") || q.includes("night vision") || category.includes("Effect")) {
    return {
      title: "Status Effect Command (Offline)",
      command: isJava
        ? `/effect give @p minecraft:night_vision 300 0 true`
        : `/effect @p night_vision 300 0 true`,
      alternateCommand: isJava
        ? `/effect clear @p`
        : `/effect @p clear`,
      permissionLevel: "OP Level 2",
      commandBlockType: "Chat",
      redstoneMode: "Not Applicable",
      editionNotes: "Trailing `true` hides distracting potion swirl particles.",
      arguments: [
        { token: "300", meaning: "Duration in seconds (5 minutes)", example: "300" },
        { token: "0", meaning: "Amplifier (0 = Level I, 1 = Level II)", example: "0" },
      ],
      tips: ["Use `infinite` in Java 1.19.4+ or Bedrock 1.20+ for permanent effects."],
    };
  }

  return {
    title: "Enchanted Gear & Give Command (Offline)",
    command: isJava
      ? `/give @p minecraft:netherite_pickaxe[minecraft:custom_name='{"text":"Veinbreaker","italic":false}',minecraft:enchantments={levels:{"minecraft:efficiency":5,"minecraft:unbreaking":3,"minecraft:mending":1}}] 1`
      : `/give @p netherite_pickaxe 1`,
    alternateCommand: isJava
      ? `/enchant @p minecraft:efficiency 5`
      : `/enchant @p efficiency 5`,
    permissionLevel: "OP Level 2 (Cheats Enabled)",
    commandBlockType: "Impulse",
    redstoneMode: "Needs Redstone",
    editionNotes: isJava
      ? "Java 1.20.5+ uses item components `[...]` directly inside `/give`."
      : "In Bedrock, `/give` creates the base item, then run `/enchant @p efficiency 5` while holding it.",
    arguments: [
      { token: "@p", meaning: "Targets the nearest player", example: "@p" },
      { token: "1", meaning: "Item stack quantity", example: "1" },
    ],
    tips: [
      "Remember that commands longer than 256 characters in Bedrock or chat should be pasted into a Command Block.",
      "Online mode generates fully custom commands for any prompt.",
    ],
  };
}

/* ──────────────────────────────────────────────────────────
 * 3. Offline Tips Generator
 * ────────────────────────────────────────────────────────── */
export function offlineTips(topic: string, edition: "java" | "bedrock" | "education"): TipsResult {
  const cached = getCachedResult<TipsResult>("tips", `${edition}:${topic}`);
  if (cached) return cached;

  const cleanTopic = topic.trim() || "Survival Essentials";
  const q = cleanTopic.toLowerCase();

  if (edition === "education") {
    return {
      topic: `${cleanTopic} (Offline Guide)`,
      tips: [
        {
          title: `Chemistry & Material Setup for ${cleanTopic}`,
          level: "Beginner",
          summary:
            "Open Creative or enable Education Edition in World Settings to access Element Constructor, Compound Creator, Material Reducer, and Lab Table blocks.",
          whyItWorks:
            "Combining compounds offline works identically inside local worlds—create Bleaches, Glow Sticks, Ice Bombs, and Super Fertilizer cleanly.",
          shortcut: "Recipe Guide: 4× Sodium Acetate → Ice Bomb",
        },
        {
          title: "Automate Builds with Your Code Builder Agent",
          level: "Intermediate",
          summary:
            "Press C to launch MakeCode Blocks or Python, summon your Agent with `agent.teleport_to_player()`, and use repeat loops for walls or farms.",
          whyItWorks:
            "Repeating 3-axis loops builds uniform classrooms, pixel art, and tunnels in seconds.",
          shortcut: "Press C → MakeCode / Python",
        },
        {
          title: "Protect Areas Using Allow, Deny & Border Blocks",
          level: "Pro",
          summary:
            "Toggle `/wb` (World Builder) to place invisible vertical Border walls and Allow/Deny floor plates around lesson zones.",
          whyItWorks:
            "Students can build inside Allow plots without accidentally modifying Redstone wiring or NPC instructions.",
          shortcut: "/wb (World Builder permission)",
        },
      ],
    };
  }

  const tips: MinecraftTip[] = q.includes("redstone")
    ? [
        {
          title: "Master Repeater Locking & Observer Clocks",
          level: "Intermediate",
          summary:
            "Feed one Redstone Repeater sideways into another to lock its state, or face two Observers together for a super-compact clock.",
          whyItWorks:
            "Locked repeaters act as 1-bit memory latches, while paired observers pulse every 2 game ticks reliably.",
          shortcut: "Face 2 Observers toward each other",
        },
        {
          title: "Use Comparators for Automatic Item Sorters",
          level: "Pro",
          summary:
            "Read a Hopper holding 41 target items + 4 renamed filler sticks so only matching items pass into your chest.",
          whyItWorks:
            "45 items emit signal strength 2, rising to 3 the moment one extra matching item enters the hopper.",
          shortcut: "41 target + 1+1+1+1 renamed filler items",
        },
        {
          title: "Target Blocks Redirect Redstone Dust Cleanly",
          level: "Beginner",
          summary:
            "Place a Target Block next to Redstone lines so dust snaps directly into it without wasting Repeaters.",
          whyItWorks:
            "Target blocks are conductive full blocks that automatically attract adjacent Redstone dust.",
          shortcut: "Craft: 1 Hay Bale + 4 Redstone Dust",
        },
      ]
    : [
        {
          title: `${cleanTopic}: Optimal Depth & Preparation`,
          level: "Beginner",
          summary:
            "Carry a Water Bucket, spare Wood Logs, Food, and Torches on your hotbar before exploring caves, Bastions, or Trial Chambers.",
          whyItWorks:
            "Wood Logs convert into Crafting Tables, Sticks, and Torches anywhere, while Water neutralizes lava and fall damage.",
          shortcut: "Keep Water Bucket in hotbar slot 9",
        },
        {
          title: `${cleanTopic}: ${edition === "java" ? "F3 & Off-Hand Efficiency" : "Coordinates & Simulation Range"}`,
          level: "Intermediate",
          summary:
            edition === "java"
              ? "Press F3+G for chunk borders, hold Mending tools in off-hand when collecting XP, and swap items cleanly with number keys 1–9."
              : "Enable Show Coordinates in Game Settings and watch simulation distance so farms stay loaded while working nearby.",
          whyItWorks:
            edition === "java"
              ? "Java lets any item sit in your off-hand, making XP mending and torch placement effortless."
              : "Farms only tick inside active simulation chunks around the player on Bedrock.",
          shortcut: edition === "java" ? "F3+G (Chunks) · F (Off-hand)" : "Settings → Show Coordinates",
        },
        {
          title: `${cleanTopic}: Villager & Mending Synergy`,
          level: "Pro",
          summary:
            "Place and break a Lectern next to an unemployed Villager before trading until Mending or Unbreaking III appears, then lock the trade with 1 Emerald.",
          whyItWorks:
            "Once you complete one trade, the Villager's offers lock permanently—never lose rare enchantments again.",
          shortcut: "Lectern + 1 Emerald trade locks offers",
        },
      ];

  return { topic: `${cleanTopic} (Offline Guide)`, tips };
}

/* ──────────────────────────────────────────────────────────
 * 4. Offline Blueprint Planner
 * ────────────────────────────────────────────────────────── */
export function offlineBlueprint(idea: string, scale: string, mode: GameMode): BlueprintResult {
  const cached = getCachedResult<BlueprintResult>("blueprint", `${mode}:${scale}:${idea}`);
  if (cached) return cached;

  const isLarge = /large|grand|massive|castle|keep|citadel/i.test(`${scale} ${idea}`);
  const isCompact = /small|compact|starter|tiny|hut/i.test(`${scale} ${idea}`);

  const dims = isLarge
    ? { width: 29, depth: 29, height: 22 }
    : isCompact
    ? { width: 11, depth: 11, height: 8 }
    : { width: 19, depth: 17, height: 14 };

  const primaryBlock = mode === "creative" ? "Deepslate Bricks" : "Stone Bricks";
  const trimBlock = /nether|dark|gothic/i.test(idea) ? "Blackstone" : "Spruce Planks";

  return {
    title: `${idea.trim().slice(0, 48)} (Offline Plan)`,
    style: mode === "survival" ? "Practical Survival Architecture" : "Detailed Creative Build",
    dimensions: dims,
    difficulty: isLarge ? "Grand" : isCompact ? "Starter" : "Intermediate",
    estimatedStacks: isLarge ? 32 : isCompact ? 7 : 16,
    summary: `Offline architectural blueprint for "${idea.trim()}". Features a strong ${dims.width}×${dims.depth} stone foundation, framed ${trimBlock} timber walls, recessed depth windows, and perimeter lighting.`,
    palette: [
      { block: primaryBlock, role: "Foundation & lower wall framing", count: dims.width * dims.depth, gatherTip: "Smelt Cobblestone or mine deep slate veins" },
      { block: trimBlock, role: "Beams, roof trim & accents", count: Math.round(dims.width * dims.height * 0.8), gatherTip: "Plant 2×2 Spruce trees for fast logs" },
      { block: "Oak Planks", role: "Interior floors & loft decking", count: Math.round(dims.width * dims.depth * 0.7), gatherTip: "Craft 4 Planks per Oak Log" },
      { block: "Glass Pane", role: "Recessed windows & skylights", count: 36, gatherTip: "Smelt Sand → craft 6 Glass into 16 Panes" },
      { block: "Lantern", role: "Interior & exterior spawn-proofing", count: 18, gatherTip: "8 Iron Nuggets + 1 Torch" },
    ],
    phases: [
      {
        step: 1,
        title: "Stake Footprint & Foundation",
        heightRange: "Y+0 to Y+2",
        instructions: `Clear a flat ${dims.width}×${dims.depth} plot and outline the outer perimeter with ${primaryBlock}, adding 2-block-thick corner pillars.`,
      },
      {
        step: 2,
        title: "Frame Structural Walls & Windows",
        heightRange: `Y+3 to Y+${Math.round(dims.height * 0.55)}`,
        instructions: `Build recessed walls 1 block behind your ${trimBlock} corner pillars so windows and shutters create 3D depth.`,
      },
      {
        step: 3,
        title: "Roofing & Overhang Trim",
        heightRange: `Y+${Math.round(dims.height * 0.55) + 1} to Y+${dims.height}`,
        instructions: "Add pitched Stair gables extending 1 block past the exterior walls and crown the ridge with Slabs or Lantern hangers.",
      },
      {
        step: 4,
        title: "Interior & Spawn-Proof Lighting",
        heightRange: "All floors",
        instructions: "Hang Lanterns under eaves, place Chests/Furnaces/Beds neatly along interior walls, and hide Torches under Moss Carpets outside.",
      },
    ],
    lightingAndDefense: "Space Lanterns every 7 blocks along pathways and tuck Torches under Carpets or Leaves so hostile mobs never spawn indoors.",
    upgrades: [
      "Add a hidden basement storage vault with labeled Shulker Boxes",
      "Ring the exterior with Berry Bushes, Fence walls, or Flower planter boxes",
    ],
  };
}

/* ──────────────────────────────────────────────────────────
 * 5. Offline Verity Action (Play 3D Sandbox)
 * ────────────────────────────────────────────────────────── */
export function offlineVerityAction(message: string, edition: MinecraftEdition): VerityActionResult {
  const q = message.toLowerCase();

  let buildAction: VerityActionResult["buildAction"] = "none";
  if (/(house|shelter|cabin|hut|home|cottage|base)/.test(q)) buildAction = "shelter";
  else if (/(tower|castle|fort|spire|lookout)/.test(q)) buildAction = "tower";
  else if (/(bridge|path|walkway|pier|cross)/.test(q)) buildAction = "bridge";
  else if (/(farm|crop|wheat|garden|plot)/.test(q)) buildAction = "farm_plot";
  else if (/(torch|lantern|light|lamp|glow)/.test(q)) buildAction = "torch_ring";
  else if (/(tree|oak|forest|wood|nature)/.test(q)) buildAction = "tree";

  let timeOfDay: VerityActionResult["timeOfDay"] = "keep";
  if (/\b(night|midnight|dark|moon|stars)\b/.test(q)) timeOfDay = "night";
  else if (/\b(sunset|dusk|evening|orange)\b/.test(q)) timeOfDay = "sunset";
  else if (/\b(day|morning|noon|sun|sunny|bright)\b/.test(q)) timeOfDay = "day";

  const actionNote =
    buildAction !== "none"
      ? `Placed a ${buildAction.replace("_", " ")} in your ${edition === "java" ? "Java" : "Bedrock"} sandbox!`
      : timeOfDay !== "keep"
      ? `Switched the sky to ${timeOfDay}!`
      : "Offline Sandbox active! Ask me to build a shelter, watchtower, bridge, farm plot, tree, or change time to day, sunset, or night.";

  return {
    reply: actionNote,
    tipCategory: "Offline Sandbox",
    buildAction,
    timeOfDay,
  };
}

/* ──────────────────────────────────────────────────────────
 * 6. Offline Skin Design (Character Maker)
 * ────────────────────────────────────────────────────────── */
export function offlineSkinDesign(prompt: string): SkinPalette & { summary: string } {
  const cached = getCachedResult<SkinPalette & { summary: string }>("skin", prompt);
  if (cached) return cached;

  const q = prompt.toLowerCase();

  if (q.includes("creeper") || q.includes("green")) {
    return {
      name: "Creeper Hoodie Explorer",
      skin: "#E2B48D",
      hair: "#2A1F18",
      eyes: "#1B5E20",
      shirtPrimary: "#3D8E33",
      shirtSecondary: "#24571E",
      pants: "#1F2429",
      shoes: "#111417",
      accent: "#7DF264",
      hatStyle: "hood",
      slimArms: true,
      summary: "Designed offline: pixel-green Creeper hoodie with dark cargo pants and emerald eyes.",
    };
  }
  if (q.includes("knight") || q.includes("armor") || q.includes("diamond")) {
    return {
      name: "Diamond Paladin",
      skin: "#DCAA82",
      hair: "#4A2E1B",
      eyes: "#1E88E5",
      shirtPrimary: "#44C7C0",
      shirtSecondary: "#278B86",
      pants: "#2D9B95",
      shoes: "#22343A",
      accent: "#5CEAE2",
      hatStyle: "helmet",
      slimArms: false,
      summary: "Designed offline: armored Diamond Paladin featuring teal plating and protective visor helm.",
    };
  }
  if (q.includes("wizard") || q.includes("mage") || q.includes("end") || q.includes("purple")) {
    return {
      name: "Ender Arcanist",
      skin: "#D9B89C",
      hair: "#E5E7EB",
      eyes: "#B84DFF",
      shirtPrimary: "#3F2359",
      shirtSecondary: "#241236",
      pants: "#1D1629",
      shoes: "#120D1A",
      accent: "#D977FF",
      hatStyle: "crown",
      slimArms: true,
      summary: "Designed offline: mystical Ender Arcanist robes with glowing amethyst eyes and crown.",
    };
  }
  if (q.includes("nether") || q.includes("fire") || q.includes("red") || q.includes("ninja")) {
    return {
      name: "Nether Shadow Striker",
      skin: "#D6A888",
      hair: "#1A181B",
      eyes: "#FF4D2E",
      shirtPrimary: "#8E2020",
      shirtSecondary: "#451214",
      pants: "#1D1D22",
      shoes: "#0F0F12",
      accent: "#FF7B2E",
      hatStyle: "bandana",
      slimArms: true,
      summary: "Designed offline: stealthy Crimson & Obsidian striker with glowing ember bandana.",
    };
  }

  return {
    name: "Mojang Overworld Ranger",
    skin: "#DCA980",
    hair: "#5C3A21",
    eyes: "#3B82F6",
    shirtPrimary: "#3C8527",
    shirtSecondary: "#265919",
    pants: "#394B59",
    shoes: "#4A3A2E",
    accent: "#F2B830",
    hatStyle: "goggles",
    slimArms: false,
    summary: `Designed offline for "${prompt.trim()}": Overworld emerald tunic, rugged boots, and explorer goggles.`,
  };
}

/* ──────────────────────────────────────────────────────────
 * 7. Offline Clone Studio HTML5 Generator
 * ────────────────────────────────────────────────────────── */
export function offlineCloneGenerate(
  concept: string,
  engine: GeneratedCloneResult["engine"]
): { title: string; description: string; controls: string[]; html: string } {
  const cached = getCachedResult<{
    title: string;
    description: string;
    controls: string[];
    html: string;
  }>("clone", `${engine}:${concept}`);
  if (cached) return cached;

  const cleanTitle = concept.trim().slice(0, 46) || "Offline Voxel World";
  const escapedTitle = cleanTitle
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width,initial-scale=1.0" />
<title>${escapedTitle}</title>
<style>
  *{box-sizing:border-box}
  body{margin:0;background:#14181c;color:#eef3ee;font-family:system-ui,sans-serif;overflow:hidden;user-select:none}
  #hud{position:fixed;top:12px;left:12px;right:12px;display:flex;justify-content:space-between;align-items:center;pointer-events:none;z-index:10}
  .panel{background:rgba(18,22,26,.85);border:1px solid rgba(114,229,92,.35);border-radius:10px;padding:8px 12px;pointer-events:auto;font-size:12px}
  #hotbar{position:fixed;bottom:14px;left:50%;transform:translateX(-50%);display:flex;gap:6px;background:rgba(16,20,24,.9);border:1px solid #303a32;padding:6px;border-radius:12px;z-index:10}
  .slot{padding:6px 10px;border-radius:8px;border:1px solid #333c35;background:#1f252b;color:#dce5dd;font-size:12px;cursor:pointer}
  .slot.active{border-color:#72e55c;background:#294725;color:#fff;font-weight:700}
  canvas{display:block;width:100vw;height:100vh}
</style>
</head>
<body>
<div id="hud">
  <div class="panel"><strong>${escapedTitle}</strong> · Offline Voxel Sandbox</div>
  <div class="panel">Click: Place · Right-Click / Shift+Click: Mine · WASD / Arrows: Move</div>
</div>
<div id="hotbar"></div>
<canvas id="game"></canvas>
<script>
const canvas=document.getElementById('game'),ctx=canvas.getContext('2d');
const TILE=32,COLS=48,ROWS=28;
const BLOCKS=[
  {id:1,name:'Grass',color:'#52A535',top:'#68C248'},
  {id:2,name:'Dirt',color:'#8B5E3C',top:'#9E6E49'},
  {id:3,name:'Stone',color:'#7A8086',top:'#91979E'},
  {id:4,name:'Wood',color:'#6B4F32',top:'#7E5E3D'},
  {id:5,name:'Planks',color:'#BA8E56',top:'#CE9E62'},
  {id:6,name:'Lantern',color:'#F6BE4F',top:'#FFE07D'}
];
let selected=1;
const hotbar=document.getElementById('hotbar');
BLOCKS.forEach((b,idx)=>{
  const btn=document.createElement('button');
  btn.className='slot'+(b.id===selected?' active':'');
  btn.textContent=(idx+1)+'. '+b.name;
  btn.onclick=()=>{selected=b.id;document.querySelectorAll('.slot').forEach((s,i)=>s.classList.toggle('active',BLOCKS[i].id===selected));};
  hotbar.appendChild(btn);
});
const grid=Array.from({length:ROWS},(_,y)=>Array.from({length:COLS},(_,x)=>{
  const hill=Math.floor(15+Math.sin(x*0.3)*2);
  if(y===hill)return 1;
  if(y>hill&&y<hill+3)return 2;
  if(y>=hill+3)return 3;
  return 0;
}));
// Starter tree
grid[12][10]=4;grid[13][10]=4;grid[14][10]=4;
grid[11][9]=1;grid[11][10]=1;grid[11][11]=1;grid[10][10]=1;
const player={x:16*TILE,y:10*TILE,vx:0,vy:0,w:22,h:42,onGround:false};
const keys={};
window.addEventListener('keydown',e=>{
  keys[e.code]=true;
  if(e.key>='1'&&e.key<='6'){const b=BLOCKS[Number(e.key)-1];if(b){selected=b.id;document.querySelectorAll('.slot').forEach((s,i)=>s.classList.toggle('active',BLOCKS[i].id===selected));}}
});
window.addEventListener('keyup',e=>keys[e.code]=false);
function resize(){canvas.width=innerWidth;canvas.height=innerHeight;}
resize();window.addEventListener('resize',resize);
let camX=0,camY=0;
canvas.addEventListener('contextmenu',e=>e.preventDefault());
canvas.addEventListener('mousedown',e=>{
  const gx=Math.floor((e.clientX+camX)/TILE),gy=Math.floor((e.clientY+camY)/TILE);
  if(gx>=0&&gx<COLS&&gy>=0&&gy<ROWS){
    if(e.button===2||e.shiftKey)grid[gy][gx]=0;
    else if(grid[gy][gx]===0)grid[gy][gx]=selected;
  }
});
function solid(px,py){const gx=Math.floor(px/TILE),gy=Math.floor(py/TILE);return gx>=0&&gx<COLS&&gy>=0&&gy<ROWS&&grid[gy][gx]>0;}
function loop(){
  if(keys.KeyA||keys.ArrowLeft)player.vx=-3.6;
  else if(keys.KeyD||keys.ArrowRight)player.vx=3.6;
  else player.vx*=0.75;
  if((keys.KeyW||keys.ArrowUp||keys.Space)&&player.onGround){player.vy=-8.5;player.onGround=false;}
  player.vy=Math.min(10,player.vy+0.42);
  let nx=player.x+player.vx;
  if(!solid(nx,player.y+2)&&!solid(nx+player.w,player.y+2)&&!solid(nx,player.y+player.h-2)&&!solid(nx+player.w,player.y+player.h-2))player.x=nx;
  let ny=player.y+player.vy;
  player.onGround=false;
  if(player.vy>0&&(solid(player.x+2,ny+player.h)||solid(player.x+player.w-2,ny+player.h))){player.vy=0;player.onGround=true;ny=Math.floor((ny+player.h)/TILE)*TILE-player.h;}
  else if(player.vy<0&&(solid(player.x+2,ny)||solid(player.x+player.w-2,ny))){player.vy=0;}
  player.y=Math.max(0,Math.min((ROWS-2)*TILE,ny));
  camX=Math.max(0,Math.min(COLS*TILE-canvas.width,player.x-canvas.width/2));
  camY=Math.max(0,Math.min(ROWS*TILE-canvas.height,player.y-canvas.height/2));
  const sky=ctx.createLinearGradient(0,0,0,canvas.height);sky.addColorStop(0,'#4f8fd6');sky.addColorStop(1,'#9fd3f5');
  ctx.fillStyle=sky;ctx.fillRect(0,0,canvas.width,canvas.height);
  for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++){
    const id=grid[y][x];if(!id)continue;
    const b=BLOCKS[id-1],sx=x*TILE-camX,sy=y*TILE-camY;
    ctx.fillStyle=b.color;ctx.fillRect(sx,sy,TILE,TILE);
    ctx.fillStyle=b.top;ctx.fillRect(sx,sy,TILE,6);
    ctx.strokeStyle='rgba(0,0,0,.18)';ctx.strokeRect(sx,sy,TILE,TILE);
  }
  const px=player.x-camX,py=player.y-camY;
  ctx.fillStyle='#3c8527';ctx.fillRect(px,py+12,player.w,16);
  ctx.fillStyle='#384b5c';ctx.fillRect(px+2,py+28,player.w-4,14);
  ctx.fillStyle='#e2b48d';ctx.fillRect(px+3,py,player.w-6,13);
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;

  return {
    title: cleanTitle,
    description: `Playable ${engine} HTML5 world generated offline for "${cleanTitle}". Works without internet both in preview and when exported as an .html file.`,
    controls: ["WASD / Arrows: Move & Jump", "Left-Click: Place Block", "Right-Click / Shift+Click: Break Block", "Keys 1–6: Switch Blocks"],
    html,
  };
}

/* ──────────────────────────────────────────────────────────
 * 8. Offline Verity Chat & Learn Studio Replies
 * ────────────────────────────────────────────────────────── */
export function offlineVerityChatReply(
  message: string,
  edition: MinecraftEdition,
  version: string,
  mode: GameMode
): string {
  const q = message.toLowerCase();
  const edLabel = edition === "java" ? "Java Edition" : "Bedrock Edition";

  if (q.includes("craft") || q.includes("recipe") || q.includes("make ")) {
    return `You're in **Offline Mode** (${edLabel} ${version}, ${mode}).\n\nI can still help with crafting right now! Open **Tools → Crafting** to look up built-in offline 3×3 grids (Crafter, Observer, Hopper, Beacon, Mace, Blast Furnace, Enchanting Table, Shield, and more), or ask me specifically about any standard block.`;
  }
  if (q.includes("command") || q.includes("/give") || q.includes("/fill") || q.includes("/execute")) {
    return `You're in **Offline Mode** (${edLabel} ${version}).\n\nOpen **Tools → Commands** to generate copy-ready Java & Bedrock commands offline, or try quick starters like:\n- \`/fill ~-10 ~-1 ~-10 ~10 ~-1 ~10 ${edition === "java" ? "minecraft:stone_bricks" : "stonebrick"}\`\n- \`/effect ${edition === "java" ? "give @p minecraft:night_vision" : "@p night_vision"} 300 0 true\``;
  }
  if (q.includes("diamond") || q.includes("ancient debris") || q.includes("netherite") || q.includes("mine")) {
    return `**Offline Mining Reference (${edLabel} ${version}):**\n\n- **Diamonds:** Best depth is **Y = -58** (just above bedrock at Y = -64, avoiding lava lakes).\n- **Ancient Debris (Netherite):** Best depth is **Y = 15** in the Nether using beds or TNT tunnels.\n- **Iron & Coal:** High mountain peaks (Y = 96 to 232) or **Y = 16** caves.\n- Always keep a **Water Bucket**, **Wood Logs**, and **Fortune III** pickaxe ready!`;
  }
  if (q.includes("build") || q.includes("blueprint") || q.includes("house") || q.includes("castle")) {
    return `You're in **Offline Mode**, and all building tools work locally:\n\n1. **Play 3D Sandbox**: Build directly in 3D or ask Verity offline to construct a shelter, watchtower, bridge, farm plot, or tree.\n2. **Tools → Blueprints**: Generate offline layer-by-layer build plans & material checklists.\n3. **Character & Clones**: Design skins and generate playable HTML5 mini-games offline!`;
  }

  return `You're currently in **Offline Mode** (${edLabel} · ${version} · ${mode}).\n\nAll of these features continue working offline:\n- **Play 3D Sandbox** & offline Verity build commands (\`shelter\`, \`tower\`, \`bridge\`, \`farm\`, \`night\`, \`day\`)\n- **Character Maker** (64×64 PNG export + offline AI skin presets)\n- **Tools → Tips, Commands, Crafting & Blueprints** (offline templates + cached results)\n- **Clone Studio** (generates playable offline HTML5 mini-games)\n- **Saved Conversations & Library** in your sidebar\n\nReconnect anytime for full live Verity streaming responses on custom questions.`;
}

export function offlineLearnReply(
  message: string,
  subject: string,
  language: string,
  level: LearnLevel
): string {
  return `**[Offline Mode — ${subject} · ${level} · ${language}]**\n\nYou asked: *"${message.trim()}"*\n\nFull live AI tutoring in ${language} requires an internet connection, so here is an offline study structure you can practice right now:\n\n1. **Core Concept**: Break "${message.trim().slice(0, 60)}" in **${subject}** down into 3 parts: definition, one concrete real-world example, and one edge case.\n2. **Active Recall Drill (${level})**: Close your notes and write out the key formula, rule, or timeline from memory in 60 seconds.\n3. **Self-Check**: Explain the concept out loud as if teaching a beginner—any step where you hesitate marks what to review first.\n\nReconnect to continue live interactive Q&A, translations, and step-by-step problem solving in ${language}.`;
}
