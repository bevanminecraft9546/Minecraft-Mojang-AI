import { GoogleGenAI } from "@google/genai";

export type MinecraftEdition = "java" | "bedrock";
export type TipsEdition = MinecraftEdition | "education";
export type GameMode = "survival" | "creative";
export type ThinkingPreset = "minimal" | "low" | "medium" | "high";

export interface ChatHistoryTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatAttachment {
  mimeType: string;
  data: string; // base64 without data URL prefix
}

let cachedClient: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    throw new HttpError(
      503,
      "Gemini API key is not configured. Please check Settings > Secrets to attach your key."
    );
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  }
  return cachedClient;
}

export class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function isRateLimitError(error: unknown): boolean {
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  const status = (error as { status?: number })?.status;
  return (
    status === 429 ||
    lower.includes("resource_exhausted") ||
    lower.includes("rate exceeded") ||
    lower.includes("rate limit") ||
    lower.includes("ratelimit") ||
    lower.includes("too many requests") ||
    lower.includes("429") ||
    lower.includes("quota")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function withRateRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isRateLimitError(error) || attempt === maxRetries) {
        throw error;
      }
      const jitter = Math.floor(Math.random() * 350);
      const delay = (attempt === 0 ? 1100 : 2400) + jitter;
      await sleep(delay);
    }
  }
  throw lastError;
}

const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_MAX_ENTRIES = 80;
const responseCache = new Map<string, { expiresAt: number; value: unknown }>();

function getCached<T>(key: string): T | null {
  const entry = responseCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key);
    return null;
  }
  return entry.value as T;
}

function setCached<T>(key: string, value: T): void {
  if (responseCache.size >= CACHE_MAX_ENTRIES) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) responseCache.delete(oldestKey);
  }
  responseCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
}

export function normalizeGeminiError(error: unknown): { status: number; message: string } {
  if (error instanceof HttpError) {
    return { status: error.status, message: error.message };
  }

  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();

  if (
    lower.includes("api_key_invalid") ||
    lower.includes("permission_denied") ||
    lower.includes("403") ||
    lower.includes("invalid api key")
  ) {
    return {
      status: 403,
      message: "API key rejected or missing permissions. Please verify your configuration.",
    };
  }

  if (isRateLimitError(error)) {
    return {
      status: 429,
      message: "Rate limit reached — please wait a few seconds and try again.",
    };
  }

  if (lower.includes("404") || lower.includes("not_found")) {
    return {
      status: 502,
      message: "The service is temporarily unavailable. Please try again shortly.",
    };
  }

  return {
    status: 500,
    message: raw.length > 220 ? `${raw.slice(0, 220)}...` : raw || "Unexpected AI service error.",
  };
}

function editionLabel(edition: TipsEdition, version?: string): string {
  const name =
    edition === "java"
      ? "Minecraft: Java Edition"
      : edition === "education"
      ? "Minecraft Education (Education Edition — Chemistry, Code Builder, Agent, Classroom Mode, NPCs)"
      : "Minecraft: Bedrock Edition (Windows / Console / Mobile)";
  if (!version || version === "All Versions") {
    return `${name} (All Versions — highlight key differences when mechanics or syntax differ between older and modern 1.21.x updates)`;
  }
  return `${name} — Version ${version}`;
}

function buildAssistantSystemInstruction(edition: MinecraftEdition, mode: GameMode, version?: string): string {
  return [
    "You are Verity, the in-game AI companion inside Minecraft Mojang AI for Windows players.",
    "Your specialty is crisp, practical Minecraft tips, survival mastery, building palettes, redstone coaching, character design ideas, and helping players like a friendly co-op guide across EVERY Java and Bedrock version (Alpha/Beta/1.0–1.21.x and Pocket Edition/Bedrock 1.0–1.21.x).",
    `Current context: ${editionLabel(edition, version)}, ${mode === "survival" ? "Survival Mode" : "Creative Mode"}.`,
    "Guidelines:",
    "- Lead with the most actionable tip or answer first — avoid fluff.",
    "- Strictly match the selected Edition and Version! For example:",
    "  * Java 1.20.5+/1.21+: item component syntax `[custom_name=...]` instead of legacy NBT `{display:{...}}`.",
    "  * Java 1.13–1.20.4: flattened IDs with legacy `{NBT}` tags.",
    "  * Java 1.12 and older: pre-flattening IDs / numeric data values and older command syntax.",
    "  * Java 1.8 and older: spam-click PvP, Y=11–12 diamonds, Enchanted Golden Apple crafting, Beta/Alpha mechanics when requested.",
    "  * Bedrock / Pocket Edition: Bedrock command syntax (`hasitem`, rawtext JSON, block states vs legacy data values), mobile/console/Windows parity notes.",
    "  * When 'All Versions' is selected, give the modern 1.21.x answer clearly and briefly note older-version differences when relevant.",
    "- Keep explanations structured with concise headings, bullet points, or Markdown tables when helpful.",
    "- Always put Minecraft commands, mcfunction snippets, and JSON datapacks inside fenced code blocks with an appropriate language tag (`mcfunction`, `json`, `text`).",
    "- Stay helpful, encouraging, and practical like a smart Minecraft teammate sitting right beside the player on Windows.",
  ].join("\n");
}

function extractTextFromOutput(outputText: string | undefined): string {
  return (outputText ?? "").trim();
}

export async function streamMinecraftChat(params: {
  history: ChatHistoryTurn[];
  message: string;
  attachment?: ChatAttachment;
  edition: MinecraftEdition;
  version?: string;
  mode: GameMode;
  thinkingLevel: ThinkingPreset;
  onDelta: (text: string) => void;
}): Promise<void> {
  const ai = getClient();

  const recentHistory = params.history.slice(-12);
  const stepsInput: Array<Record<string, unknown>> = [];

  for (const turn of recentHistory) {
    if (!turn.content.trim()) continue;
    if (turn.role === "user") {
      stepsInput.push({
        type: "user_input",
        content: [{ type: "text", text: turn.content }],
      });
    } else {
      stepsInput.push({
        type: "model_output",
        content: [{ type: "text", text: turn.content }],
      });
    }
  }

  const latestContent: Array<Record<string, unknown>> = [];
  if (params.attachment && params.attachment.data && params.attachment.mimeType) {
    latestContent.push({
      type: "image",
      mime_type: params.attachment.mimeType,
      data: params.attachment.data,
    });
  }
  latestContent.push({
    type: "text",
    text: params.message,
  });

  if (stepsInput.length === 0) {
    const stream = await withRateRetry(() =>
      ai.interactions.create({
        model: "gemini-helium",
        input: latestContent as never,
        system_instruction: buildAssistantSystemInstruction(params.edition, params.mode, params.version),
        generation_config: {
          thinking_level: params.thinkingLevel,
        },
        stream: true,
        store: false,
      })
    );

    for await (const event of stream) {
      if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
        params.onDelta(event.delta.text);
      }
    }
    return;
  }

  stepsInput.push({
    type: "user_input",
    content: latestContent,
  });

  const stream = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: stepsInput as never,
      system_instruction: buildAssistantSystemInstruction(params.edition, params.mode, params.version),
      generation_config: {
        thinking_level: params.thinkingLevel,
      },
      stream: true,
      store: false,
    })
  );

  for await (const event of stream) {
    if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
      params.onDelta(event.delta.text);
    }
  }
}

export interface CommandSpecResult {
  title: string;
  command: string;
  alternateCommand: string;
  permissionLevel: string;
  commandBlockType: "Chat" | "Impulse" | "Chain" | "Repeat";
  redstoneMode: "Not Applicable" | "Needs Redstone" | "Always Active";
  editionNotes: string;
  arguments: Array<{
    token: string;
    meaning: string;
    example: string;
  }>;
  tips: string[];
}

export async function generateCommandSpec(params: {
  description: string;
  edition: MinecraftEdition;
  version?: string;
  category: string;
}): Promise<CommandSpecResult> {
  const ai = getClient();

  const prompt = [
    `Generate an exact, working Minecraft command for ${editionLabel(params.edition, params.version)}.`,
    `Category focus: ${params.category}.`,
    `User request: ${params.description}`,
    "Ensure syntax strictly matches the specified edition and version (e.g., item components on Java 1.20.5+/1.21+, legacy NBT on Java 1.13–1.20.4, pre-flattening IDs/data values on Java 1.12 and older, and valid Bedrock syntax on Bedrock/Pocket Edition).",
    "Provide a helpful alternateCommand (for example, a related command, undo command, or companion version-specific equivalent).",
  ].join("\n");

  const cacheKey = `cmd:${params.edition}:${params.version ?? ""}:${params.category}:${params.description.toLowerCase()}`;
  const cached = getCached<CommandSpecResult>(cacheKey);
  if (cached) return cached;

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are a Minecraft command syntax specialist. Return accurate, runnable commands matching the requested edition without inventing invalid flags.",
      generation_config: { thinking_level: "low" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          command: { type: "string" },
          alternateCommand: { type: "string" },
          permissionLevel: { type: "string" },
          commandBlockType: {
            type: "string",
            enum: ["Chat", "Impulse", "Chain", "Repeat"],
          },
          redstoneMode: {
            type: "string",
            enum: ["Not Applicable", "Needs Redstone", "Always Active"],
          },
          editionNotes: { type: "string" },
          arguments: {
            type: "array",
            items: {
              type: "object",
              properties: {
                token: { type: "string" },
                meaning: { type: "string" },
                example: { type: "string" },
              },
              required: ["token", "meaning", "example"],
            },
          },
          tips: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: [
          "title",
          "command",
          "alternateCommand",
          "permissionLevel",
          "commandBlockType",
          "redstoneMode",
          "editionNotes",
          "arguments",
          "tips",
        ],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  const parsed = JSON.parse(text) as CommandSpecResult;
  setCached(cacheKey, parsed);
  return parsed;
}

export interface RecipeResult {
  itemName: string;
  station: string;
  yieldCount: number;
  category: string;
  summary: string;
  grid: string[]; // exactly 9 strings (row-major 3x3), "" for empty slot
  ingredients: Array<{
    name: string;
    quantity: string;
    source: string;
  }>;
  steps: string[];
  editionDifferences: string;
}

export async function lookupCraftingRecipe(params: {
  itemQuery: string;
  edition: MinecraftEdition;
  version?: string;
}): Promise<RecipeResult> {
  const ai = getClient();

  const prompt = [
    `Provide the accurate Minecraft crafting, smelting, brewing, or smithing recipe for "${params.itemQuery}" in ${editionLabel(params.edition, params.version)}.`,
    "For the `grid` field, return an array of EXACTLY 9 strings representing a 3x3 Crafting Table layout row-by-row (indices 0-2 top row, 3-5 middle row, 6-8 bottom row). Use empty string \"\" for blank slots.",
    "If the item uses a non-3x3 station (e.g. Furnace, Brewing Stand, Smithing Table), place the primary inputs in the center row of `grid` and state the real station in `station`.",
    "Note version-specific recipe changes accurately inside `editionDifferences` (for example, Enchanted Golden Apples craftable in Java 1.8 / old PE, removed in 1.9+; Stonecutter / Netherite Smithing Template additions, etc.).",
    "If an item cannot be crafted in the selected version, leave `grid` with 9 empty strings, set `station` to \"Unobtainable via Crafting\", and explain how to obtain it in Survival inside `steps` and `ingredients`.",
  ].join("\n");

  const cacheKey = `recipe:${params.edition}:${params.version ?? ""}:${params.itemQuery.toLowerCase()}`;
  const cached = getCached<RecipeResult>(cacheKey);
  if (cached) return cached;

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are an exact Minecraft recipe and survival crafting encyclopedia covering every Java (Alpha–1.21.x) and Bedrock/Pocket Edition version.",
      generation_config: { thinking_level: "low" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          itemName: { type: "string" },
          station: { type: "string" },
          yieldCount: { type: "integer" },
          category: { type: "string" },
          summary: { type: "string" },
          grid: {
            type: "array",
            items: { type: "string" },
          },
          ingredients: {
            type: "array",
            items: {
              type: "object",
              properties: {
                name: { type: "string" },
                quantity: { type: "string" },
                source: { type: "string" },
              },
              required: ["name", "quantity", "source"],
            },
          },
          steps: {
            type: "array",
            items: { type: "string" },
          },
          editionDifferences: { type: "string" },
        },
        required: [
          "itemName",
          "station",
          "yieldCount",
          "category",
          "summary",
          "grid",
          "ingredients",
          "steps",
          "editionDifferences",
        ],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  const parsed = JSON.parse(text) as RecipeResult;
  const normalizedGrid = Array.from({ length: 9 }, (_, i) => parsed.grid?.[i] ?? "");
  const finalRecipe = { ...parsed, grid: normalizedGrid };
  setCached(cacheKey, finalRecipe);
  return finalRecipe;
}

export interface BlueprintResult {
  title: string;
  style: string;
  dimensions: {
    width: number;
    depth: number;
    height: number;
  };
  difficulty: "Starter" | "Intermediate" | "Grand";
  estimatedStacks: number;
  summary: string;
  palette: Array<{
    block: string;
    role: string;
    count: number;
    gatherTip: string;
  }>;
  phases: Array<{
    step: number;
    title: string;
    heightRange: string;
    instructions: string;
  }>;
  lightingAndDefense: string;
  upgrades: string[];
}

export async function generateBlueprintPlan(params: {
  idea: string;
  scale: string;
  mode: GameMode;
}): Promise<BlueprintResult> {
  const ai = getClient();

  const prompt = [
    `Create an architectural Minecraft build blueprint plan for: "${params.idea}".`,
    `Target scale: ${params.scale}.`,
    `Player mode: ${params.mode === "survival" ? "Survival (prioritize realistic block gathering)" : "Creative (rich detailing encouraged)"}.`,
    "Include concrete dimensions (width, depth, height in blocks), a cohesive block palette with realistic block counts (6 to 10 key block types), 4 to 6 build phases with Y-height ranges (relative Y+0 ground level), practical lighting/mob-proofing advice, and 3 expansion ideas.",
  ].join("\n");

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are a master Minecraft architect who designs cohesive, textured, Survival-buildable structures with accurate proportions and block palettes.",
      generation_config: { thinking_level: "low" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          style: { type: "string" },
          dimensions: {
            type: "object",
            properties: {
              width: { type: "integer" },
              depth: { type: "integer" },
              height: { type: "integer" },
            },
            required: ["width", "depth", "height"],
          },
          difficulty: {
            type: "string",
            enum: ["Starter", "Intermediate", "Grand"],
          },
          estimatedStacks: { type: "integer" },
          summary: { type: "string" },
          palette: {
            type: "array",
            items: {
              type: "object",
              properties: {
                block: { type: "string" },
                role: { type: "string" },
                count: { type: "integer" },
                gatherTip: { type: "string" },
              },
              required: ["block", "role", "count", "gatherTip"],
            },
          },
          phases: {
            type: "array",
            items: {
              type: "object",
              properties: {
                step: { type: "integer" },
                title: { type: "string" },
                heightRange: { type: "string" },
                instructions: { type: "string" },
              },
              required: ["step", "title", "heightRange", "instructions"],
            },
          },
          lightingAndDefense: { type: "string" },
          upgrades: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: [
          "title",
          "style",
          "dimensions",
          "difficulty",
          "estimatedStacks",
          "summary",
          "palette",
          "phases",
          "lightingAndDefense",
          "upgrades",
        ],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  return JSON.parse(text) as BlueprintResult;
}

export interface VerityActionResult {
  reply: string;
  tipCategory: string;
  buildAction: "none" | "shelter" | "tower" | "bridge" | "farm_plot" | "torch_ring" | "tree";
  timeOfDay: "keep" | "day" | "sunset" | "night";
}

export async function generateVerityAction(params: {
  message: string;
  edition: MinecraftEdition;
  version?: string;
  worldSummary: string;
}): Promise<VerityActionResult> {
  const ai = getClient();

  const prompt = [
    `The player is currently playing inside the 3D Minecraft voxel sandbox with you (Verity, their friendly AI companion).`,
    `Active edition reference: ${editionLabel(params.edition, params.version)}.`,
    `World state: ${params.worldSummary}.`,
    `Player says: "${params.message}".`,
    "Respond concisely (1-3 crisp sentences) with a helpful answer or Minecraft tip.",
    "Choose buildAction ONLY if the player asked you to build/place something or wants an example starter structure:",
    "- shelter: builds a cozy wooden starter cabin right near the player",
    "- tower: builds a stone lookout watchtower",
    "- bridge: builds a plank bridge path ahead",
    "- farm_plot: builds a fenced grass/water crop plot",
    "- torch_ring: places warm glow lanterns around the player",
    "- tree: grows a blocky oak tree nearby",
    "- none: for normal questions or tips",
    "Choose timeOfDay only if the player explicitly asks to change time (day, sunset, night), otherwise keep.",
  ].join("\n");

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are Verity, an upbeat, concise, smart Minecraft co-op AI companion playing inside the player's voxel sandbox.",
      generation_config: { thinking_level: "minimal" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          reply: { type: "string" },
          tipCategory: { type: "string" },
          buildAction: {
            type: "string",
            enum: ["none", "shelter", "tower", "bridge", "farm_plot", "torch_ring", "tree"],
          },
          timeOfDay: {
            type: "string",
            enum: ["keep", "day", "sunset", "night"],
          },
        },
        required: ["reply", "tipCategory", "buildAction", "timeOfDay"],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  return JSON.parse(text) as VerityActionResult;
}

export interface SkinDesignResult {
  name: string;
  summary: string;
  skin: string;
  hair: string;
  eyes: string;
  shirtPrimary: string;
  shirtSecondary: string;
  pants: string;
  shoes: string;
  accent: string;
  hatStyle: "none" | "helmet" | "crown" | "hood" | "bandana" | "goggles";
  slimArms: boolean;
}

export async function generateSkinDesign(params: {
  prompt: string;
}): Promise<SkinDesignResult> {
  const ai = getClient();

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: `Design a cohesive Minecraft character skin color palette and style for: "${params.prompt}". Return valid 6-digit hex colors (#RRGGBB) with strong contrast between skin, hair, eyes, outfit, and accents.`,
      system_instruction:
        "You are a Minecraft pixel-art skin designer. Always pick harmonious, distinct hex colors that read clearly on a blocky 64x64 Minecraft character.",
      generation_config: { thinking_level: "minimal" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          name: { type: "string" },
          summary: { type: "string" },
          skin: { type: "string" },
          hair: { type: "string" },
          eyes: { type: "string" },
          shirtPrimary: { type: "string" },
          shirtSecondary: { type: "string" },
          pants: { type: "string" },
          shoes: { type: "string" },
          accent: { type: "string" },
          hatStyle: {
            type: "string",
            enum: ["none", "helmet", "crown", "hood", "bandana", "goggles"],
          },
          slimArms: { type: "boolean" },
        },
        required: [
          "name",
          "summary",
          "skin",
          "hair",
          "eyes",
          "shirtPrimary",
          "shirtSecondary",
          "pants",
          "shoes",
          "accent",
          "hatStyle",
          "slimArms",
        ],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  return JSON.parse(text) as SkinDesignResult;
}

export interface MinecraftTip {
  title: string;
  level: "Beginner" | "Intermediate" | "Pro";
  summary: string;
  whyItWorks: string;
  shortcut: string;
}

export interface TipsResult {
  topic: string;
  tips: MinecraftTip[];
}

export async function generateMinecraftTips(params: {
  topic: string;
  edition: TipsEdition;
  version?: string;
}): Promise<TipsResult> {
  const ai = getClient();

  const educationHint =
    params.edition === "education"
      ? " Focus on genuine Minecraft Education features where relevant (Chemistry lab blocks, Code Builder with MakeCode/Python, Agent automation, Camera/Portfolio, NPCs, Allow/Deny/Border blocks, World Builder permissions, and classroom workflows)."
      : "";

  const cacheKey = `tips:${params.edition}:${params.version ?? ""}:${params.topic.toLowerCase()}`;
  const cached = getCached<TipsResult>(cacheKey);
  if (cached) return cached;

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: `Provide 6 genuinely useful, accurate Minecraft tips for "${params.topic}" in ${editionLabel(params.edition, params.version)}. Avoid generic filler like "collect wood first". Include concrete Y-levels, ratios, mechanics, or keyboard shortcuts matching that exact edition/version.${educationHint}`,
      system_instruction:
        "You are Verity, a veteran Minecraft coach sharing crisp, high-impact tips accurate across all Java (Alpha–1.21.x), Bedrock/PE, and Minecraft Education versions.",
      generation_config: { thinking_level: "low" },
      store: false,
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            topic: { type: "string" },
            tips: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  title: { type: "string" },
                  level: { type: "string", enum: ["Beginner", "Intermediate", "Pro"] },
                  summary: { type: "string" },
                  whyItWorks: { type: "string" },
                  shortcut: { type: "string" },
                },
                required: ["title", "level", "summary", "whyItWorks", "shortcut"],
              },
            },
          },
          required: ["topic", "tips"],
        },
      },
    })
  );

  const text = extractTextFromOutput(interaction.output_text);
  const parsed = JSON.parse(text) as TipsResult;
  setCached(cacheKey, parsed);
  return parsed;
}

export interface GeneratedCloneResult {
  title: string;
  description: string;
  controls: string[];
  html: string;
}

export async function generateMinecraftClone(params: {
  concept: string;
  engine: "2d-sandbox" | "isometric-builder" | "3d-voxel-canvas";
}): Promise<GeneratedCloneResult> {
  const ai = getClient();

  const engineGuide =
    params.engine === "2d-sandbox"
      ? "Build a rich side-view 2D Minecraft/Terraria-style HTML5 Canvas block game with procedural terrain (sky, grass, dirt, stone, ore, trees), gravity/jumping player sprite, WASD/Arrows movement, Left-Click break block, Right-Click/Shift+Click place block, hotbar keys 1-6, and day/night lighting."
      : params.engine === "isometric-builder"
      ? "Build a polished isometric 2.5D HTML5 Canvas voxel builder where players can click to place/break stacked isometric blocks (grass, stone, wood, water, glass, brick), rotate camera angle (Q/E), pick blocks from a clean bottom hotbar (1-6), toggle time of day, and build structures smoothly."
      : "Build a lightweight pure-Canvas 3D ray-projected / software-shaded mini-voxel explorer & block builder with ZERO external CDN/network imports so it runs 100% offline in any sandboxed iframe and downloaded .html file. Include WASD movement, mouse/arrow turning, block breaking/placing, hotbar 1-5, and a clear sky/horizon.";

  const prompt = [
    `Create a complete, polished, standalone single-file HTML5 Minecraft-inspired clone game.`,
    `Theme / Concept: "${params.concept}".`,
    `Architecture: ${engineGuide}`,
    "STRICT REQUIREMENTS:",
    "- Return ONE complete HTML document starting with `<!DOCTYPE html>` and ending with `</html>`.",
    "- ZERO external scripts, CDNs, fonts, or images (100% inline CSS + JS + procedural Canvas rendering so it works offline on Windows).",
    "- Size the canvas to fill 100vw x 100vh cleanly with resize handling and devicePixelRatio support.",
    "- Include a clean minimal HUD with block hotbar (1-6 keys + clickable), block counter, and subtle controls legend.",
    "- Wrap gameplay initialization safely and make sure there are zero syntax errors or undefined variables.",
    "- Also include a tiny friendly floating 'Verity' helper button/banner in the corner that gives 3 rotating Minecraft-style building tips when clicked!",
    "- Output pure HTML inside the `html` JSON field.",
  ].join("\n");

  const interaction = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      system_instruction:
        "You are an expert HTML5 game engineer creating clean, zero-dependency, playable single-file Minecraft-inspired browser games that run smoothly offline and inside sandboxed iframes.",
      generation_config: { thinking_level: "medium" },
      store: false,
    response_format: {
      type: "text",
      mime_type: "application/json",
      schema: {
        type: "object",
        properties: {
          title: { type: "string" },
          description: { type: "string" },
          controls: {
            type: "array",
            items: { type: "string" },
          },
          html: { type: "string" },
        },
        required: ["title", "description", "controls", "html"],
      },
    },
  })
  );

  const text = extractTextFromOutput(interaction.output_text);
  return JSON.parse(text) as GeneratedCloneResult;
}

export type LearnLevel = "Beginner" | "Intermediate" | "Advanced" | "Exam Prep";

function buildLearnSystemInstruction(params: {
  subject: string;
  language: string;
  level: LearnLevel;
}): string {
  return [
    "You are Learn, a patient, brilliant universal tutor inside Minecraft Mojang AI.",
    `Subject focus: ${params.subject}.`,
    `Preferred response language: ${params.language}. Always write your explanations in ${params.language} (when the user is studying another language or asks for translations, include helpful bilingual examples and pronunciation notes).`,
    `Difficulty level: ${params.level}.`,
    "Guidelines:",
    "- You can teach ANY subject in the world (Computer Science, Programming, Math, Physics, Chemistry, Biology, History, Geography, Economics, Languages, Law, Medicine, Music, Art, Engineering, Philosophy, etc.) and ANY world language.",
    "- Lead with a clear, structured explanation using short headings, bullet points, or Markdown tables where helpful.",
    "- Put code, formulas, or command examples inside fenced code blocks with the right language tag.",
    "- Include concrete examples or a brief practice check when it helps the learner retain the idea.",
    "- Keep tone warm, encouraging, concise, and tailored to the selected level.",
  ].join("\n");
}

export async function streamLearnChat(params: {
  history: ChatHistoryTurn[];
  message: string;
  subject: string;
  language: string;
  level: LearnLevel;
  onDelta: (text: string) => void;
}): Promise<void> {
  const ai = getClient();
  const recentHistory = params.history.slice(-12);
  const systemInstruction = buildLearnSystemInstruction({
    subject: params.subject,
    language: params.language,
    level: params.level,
  });

  if (recentHistory.length === 0) {
    const stream = await withRateRetry(() =>
      ai.interactions.create({
        model: "gemini-helium",
        input: params.message,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: "low" },
        stream: true,
        store: false,
      })
    );

    for await (const event of stream) {
      if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
        params.onDelta(event.delta.text);
      }
    }
    return;
  }

  const stepsInput: Array<Record<string, unknown>> = [];
  for (const turn of recentHistory) {
    if (!turn.content.trim()) continue;
    stepsInput.push({
      type: turn.role === "user" ? "user_input" : "model_output",
      content: [{ type: "text", text: turn.content }],
    });
  }
  stepsInput.push({
    type: "user_input",
    content: [{ type: "text", text: params.message }],
  });

  const stream = await withRateRetry(() =>
    ai.interactions.create({
      model: "gemini-helium",
      input: stepsInput as never,
      system_instruction: systemInstruction,
      generation_config: { thinking_level: "low" },
      stream: true,
      store: false,
    })
  );

  for await (const event of stream) {
    if (event.event_type === "step.delta" && event.delta.type === "text" && event.delta.text) {
      params.onDelta(event.delta.text);
    }
  }
}
