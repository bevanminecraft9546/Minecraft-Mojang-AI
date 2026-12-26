import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  generateBlueprintPlan,
  generateCommandSpec,
  generateMinecraftClone,
  generateMinecraftTips,
  generateSkinDesign,
  generateVerityAction,
  lookupCraftingRecipe,
  normalizeGeminiError,
  streamLearnChat,
  streamMinecraftChat,
  type ChatAttachment,
  type ChatHistoryTurn,
  type GameMode,
  type LearnLevel,
  type MinecraftEdition,
  type ThinkingPreset,
  type TipsEdition,
} from "./server/gemini.ts";
import {
  buildIosWebClipProfile,
  buildLinuxInstallerSh,
  buildMacInstallerCommand,
  buildWindowsSetupExe,
  resolveSafeOrigin,
} from "./server/installers.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});
app.use(express.json({ limit: "12mb" }));

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

function parseEdition(val: unknown): MinecraftEdition {
  return val === "bedrock" ? "bedrock" : "java";
}

function parseTipsEdition(val: unknown): TipsEdition {
  if (val === "bedrock") return "bedrock";
  if (val === "education") return "education";
  return "java";
}

function parseVersion(val: unknown): string {
  return typeof val === "string" && val.trim() ? val.trim().slice(0, 60) : "All Versions";
}

function parseGameMode(val: unknown): GameMode {
  return val === "creative" ? "creative" : "survival";
}

function parseThinking(val: unknown): ThinkingPreset {
  if (val === "minimal" || val === "low" || val === "medium" || val === "high") {
    return val;
  }
  return "low";
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/installer/:platform", (req, res) => {
  const rawOrigin = typeof req.query.origin === "string" ? req.query.origin : null;
  const forwardedHost =
    typeof req.headers["x-forwarded-host"] === "string"
      ? req.headers["x-forwarded-host"]
      : req.get("host") || null;
  const forwardedProto =
    typeof req.headers["x-forwarded-proto"] === "string"
      ? req.headers["x-forwarded-proto"].split(",")[0].trim()
      : req.protocol;

  const safeOrigin = resolveSafeOrigin(rawOrigin, forwardedHost, forwardedProto);
  const platform = String(req.params.platform || "").toLowerCase();

  res.setHeader("Cache-Control", "no-store");

  if (platform === "windows") {
    const exeBuffer = buildWindowsSetupExe(safeOrigin);
    res.setHeader("Content-Type", "application/vnd.microsoft.portable-executable");
    res.setHeader("Content-Disposition", 'attachment; filename="Minecraft-Mojang-AI-Setup.exe"');
    res.send(exeBuffer);
    return;
  }

  if (platform === "mac") {
    const body = buildMacInstallerCommand(safeOrigin);
    res.setHeader("Content-Type", "application/octet-stream");
    res.setHeader("Content-Disposition", 'attachment; filename="Minecraft-Mojang-AI-Installer.command"');
    res.send(Buffer.from(body, "utf8"));
    return;
  }

  if (platform === "linux") {
    const body = buildLinuxInstallerSh(safeOrigin);
    res.setHeader("Content-Type", "application/x-sh; charset=utf-8");
    res.setHeader("Content-Disposition", 'attachment; filename="minecraft-mojang-ai-installer.sh"');
    res.send(Buffer.from(body, "utf8"));
    return;
  }

  if (platform === "ios" || platform === "iphone") {
    const body = buildIosWebClipProfile(safeOrigin);
    res.setHeader("Content-Type", "application/x-apple-aspen-config");
    res.setHeader("Content-Disposition", 'attachment; filename="Minecraft-Mojang-AI.mobileconfig"');
    res.send(Buffer.from(body, "utf8"));
    return;
  }

  res.status(404).json({ error: "Installer not available for that platform." });
});

app.post("/api/chat", async (req, res) => {
  const { message, history, edition, version, mode, thinkingLevel, attachment } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Please enter a message before sending." });
    return;
  }

  const safeHistory: ChatHistoryTurn[] = Array.isArray(history)
    ? history
        .filter(
          (item): item is ChatHistoryTurn =>
            item &&
            typeof item === "object" &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string"
        )
        .slice(-16)
    : [];

  let safeAttachment: ChatAttachment | undefined;
  if (
    attachment &&
    typeof attachment === "object" &&
    typeof attachment.mimeType === "string" &&
    typeof attachment.data === "string" &&
    ALLOWED_IMAGE_MIME_TYPES.has(attachment.mimeType) &&
    attachment.data.length <= 12_000_000
  ) {
    safeAttachment = {
      mimeType: attachment.mimeType,
      data: attachment.data,
    };
  }

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  try {
    await streamMinecraftChat({
      history: safeHistory,
      message: message.trim().slice(0, 6000),
      attachment: safeAttachment,
      edition: parseEdition(edition),
      version: parseVersion(version),
      mode: parseGameMode(mode),
      thinkingLevel: parseThinking(thinkingLevel),
      onDelta: (text) => {
        res.write(`data: ${JSON.stringify({ type: "delta", text })}\n\n`);
      },
    });
    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    res.end();
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.write(`data: ${JSON.stringify({ type: "error", message: normalized.message, status: normalized.status })}\n\n`);
    res.end();
  }
});

app.post("/api/commands", async (req, res) => {
  const { description, edition, version, category } = req.body ?? {};
  if (typeof description !== "string" || !description.trim()) {
    res.status(400).json({ error: "Describe the command you want to generate." });
    return;
  }

  try {
    const result = await generateCommandSpec({
      description: description.trim().slice(0, 2000),
      edition: parseEdition(edition),
      version: parseVersion(version),
      category: typeof category === "string" ? category.slice(0, 60) : "General",
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/recipe", async (req, res) => {
  const { itemQuery, edition, version } = req.body ?? {};
  if (typeof itemQuery !== "string" || !itemQuery.trim()) {
    res.status(400).json({ error: "Enter a Minecraft item or block name to look up." });
    return;
  }

  try {
    const result = await lookupCraftingRecipe({
      itemQuery: itemQuery.trim().slice(0, 120),
      edition: parseEdition(edition),
      version: parseVersion(version),
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/blueprint", async (req, res) => {
  const { idea, scale, mode } = req.body ?? {};
  if (typeof idea !== "string" || !idea.trim()) {
    res.status(400).json({ error: "Describe the structure you want to build." });
    return;
  }

  try {
    const result = await generateBlueprintPlan({
      idea: idea.trim().slice(0, 1500),
      scale: typeof scale === "string" ? scale.slice(0, 60) : "Medium (15×15–25×25)",
      mode: parseGameMode(mode),
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/verity-action", async (req, res) => {
  const { message, edition, version, worldSummary } = req.body ?? {};
  if (typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Ask Verity something first." });
    return;
  }

  try {
    const result = await generateVerityAction({
      message: message.trim().slice(0, 600),
      edition: parseEdition(edition),
      version: parseVersion(version),
      worldSummary: typeof worldSummary === "string" ? worldSummary.slice(0, 500) : "Sunny grass world",
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/skin", async (req, res) => {
  const { prompt } = req.body ?? {};
  if (typeof prompt !== "string" || !prompt.trim()) {
    res.status(400).json({ error: "Describe the Minecraft character you want to design." });
    return;
  }

  try {
    const result = await generateSkinDesign({ prompt: prompt.trim().slice(0, 400) });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/tips", async (req, res) => {
  const { topic, edition, version } = req.body ?? {};
  if (typeof topic !== "string" || !topic.trim()) {
    res.status(400).json({ error: "Pick or enter a Minecraft topic for tips." });
    return;
  }

  try {
    const result = await generateMinecraftTips({
      topic: topic.trim().slice(0, 140),
      edition: parseTipsEdition(edition),
      version: parseVersion(version),
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/clone", async (req, res) => {
  const { concept, engine } = req.body ?? {};
  if (typeof concept !== "string" || !concept.trim()) {
    res.status(400).json({ error: "Describe the Minecraft clone you want to build." });
    return;
  }

  const safeEngine =
    engine === "isometric-builder" || engine === "3d-voxel-canvas" ? engine : "2d-sandbox";

  try {
    const result = await generateMinecraftClone({
      concept: concept.trim().slice(0, 500),
      engine: safeEngine,
    });
    res.json(result);
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.status(normalized.status).json({ error: normalized.message });
  }
});

app.post("/api/learn", async (req, res) => {
  const { message, history, subject, language, level } = req.body ?? {};
  if (typeof message !== "string" || !message.trim()) {
    res.status(400).json({ error: "Ask a question or pick a topic to learn." });
    return;
  }

  const safeHistory: ChatHistoryTurn[] = Array.isArray(history)
    ? history
        .filter(
          (item): item is ChatHistoryTurn =>
            item &&
            typeof item === "object" &&
            (item.role === "user" || item.role === "assistant") &&
            typeof item.content === "string"
        )
        .slice(-16)
    : [];

  const safeSubject =
    typeof subject === "string" && subject.trim()
      ? subject.trim().slice(0, 100)
      : "General Knowledge";
  const safeLanguage =
    typeof language === "string" && language.trim()
      ? language.trim().slice(0, 80)
      : "English";
  const safeLevel: LearnLevel =
    level === "Intermediate" || level === "Advanced" || level === "Exam Prep"
      ? level
      : "Beginner";

  res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.flushHeaders?.();

  try {
    await streamLearnChat({
      history: safeHistory,
      message: message.trim().slice(0, 6000),
      subject: safeSubject,
      language: safeLanguage,
      level: safeLevel,
      onDelta: (text) => {
        res.write(`data: ${JSON.stringify({ type: "delta", text })}\n\n`);
      },
    });
    res.write(`data: ${JSON.stringify({ type: "done" })}\n\n`);
    res.end();
  } catch (error) {
    const normalized = normalizeGeminiError(error);
    res.write(`data: ${JSON.stringify({ type: "error", message: normalized.message, status: normalized.status })}\n\n`);
    res.end();
  }
});

async function start() {
  if (!isProduction) {
    const { createServer } = await import("vite");
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (req, res) => {
        if (req.path.startsWith("/api/")) {
          res.status(404).json({ error: "API route not found" });
          return;
        }
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.use(
    (
      err: unknown,
      _req: express.Request,
      res: express.Response,
      _next: express.NextFunction
    ) => {
      const normalized = normalizeGeminiError(err);
      if (!res.headersSent) {
        res.status(normalized.status).json({ error: normalized.message });
      }
    }
  );

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Minecraft Mojang AI server running on http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
