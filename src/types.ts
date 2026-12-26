export type WorkspaceTab = "assistant" | "play" | "character" | "clones" | "learn" | "tools";
export type ToolSubTab = "tips" | "commands" | "crafting" | "blueprints";
export type MinecraftEdition = "java" | "bedrock";
export type GameMode = "survival" | "creative";
export type ThinkingPreset = "minimal" | "low" | "medium" | "high";
export type LearnLevel = "Beginner" | "Intermediate" | "Advanced" | "Exam Prep";

export interface LearnMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  subject?: string;
  language?: string;
  isError?: boolean;
}

export interface SkinPalette {
  name: string;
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

export interface VerityActionResult {
  reply: string;
  tipCategory: string;
  buildAction: "none" | "shelter" | "tower" | "bridge" | "farm_plot" | "torch_ring" | "tree";
  timeOfDay: "keep" | "day" | "sunset" | "night";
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

export interface GeneratedCloneResult {
  id: string;
  createdAt: number;
  engine: "2d-sandbox" | "isometric-builder" | "3d-voxel-canvas";
  title: string;
  description: string;
  controls: string[];
  html: string;
}

export interface MessageAttachmentPreview {
  mimeType: string;
  data: string; // base64 without prefix
  previewUrl: string;
  name: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  attachmentName?: string;
  attachmentPreviewUrl?: string;
  isError?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: number;
  edition: MinecraftEdition;
  messages: ChatMessage[];
}

export interface CommandArgument {
  token: string;
  meaning: string;
  example: string;
}

export interface CommandSpecResult {
  title: string;
  command: string;
  alternateCommand: string;
  permissionLevel: string;
  commandBlockType: "Chat" | "Impulse" | "Chain" | "Repeat";
  redstoneMode: "Not Applicable" | "Needs Redstone" | "Always Active";
  editionNotes: string;
  arguments: CommandArgument[];
  tips: string[];
}

export interface SavedCommand {
  id: string;
  title: string;
  command: string;
  edition: MinecraftEdition;
  category: string;
  savedAt: number;
  spec?: CommandSpecResult;
}

export interface RecipeIngredient {
  name: string;
  quantity: string;
  source: string;
}

export interface RecipeResult {
  itemName: string;
  station: string;
  yieldCount: number;
  category: string;
  summary: string;
  grid: string[];
  ingredients: RecipeIngredient[];
  steps: string[];
  editionDifferences: string;
}

export interface BlueprintPaletteItem {
  block: string;
  role: string;
  count: number;
  gatherTip: string;
}

export interface BlueprintPhase {
  step: number;
  title: string;
  heightRange: string;
  instructions: string;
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
  palette: BlueprintPaletteItem[];
  phases: BlueprintPhase[];
  lightingAndDefense: string;
  upgrades: string[];
}

export interface SavedBlueprint {
  id: string;
  savedAt: number;
  plan: BlueprintResult;
  checkedBlocks: string[];
}
