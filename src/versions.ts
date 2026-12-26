import type { MinecraftEdition } from "./types";

export const JAVA_VERSIONS = [
  "All Versions",
  "1.21.x (Latest)",
  "1.20.5 – 1.20.6",
  "1.20 – 1.20.4",
  "1.19.x",
  "1.18.x",
  "1.17.x",
  "1.16.x",
  "1.15.x",
  "1.14.x",
  "1.13.x",
  "1.12.x",
  "1.11.x",
  "1.10.x",
  "1.9.x",
  "1.8.x (Legacy PvP)",
  "1.7.10 (Legacy Mods)",
  "1.0 – 1.6.4",
  "Beta & Alpha",
] as const;

export const BEDROCK_VERSIONS = [
  "All Versions",
  "1.21.x (Latest)",
  "1.20.x",
  "1.19.x",
  "1.18.x",
  "1.17.x",
  "1.16.x",
  "1.14.x",
  "1.11 – 1.13",
  "1.4 – 1.10",
  "1.2.x (Better Together)",
  "1.0 – 1.1 (Win 10)",
  "Pocket Edition (0.1–0.16)",
] as const;

export function getVersionsForEdition(edition: MinecraftEdition): readonly string[] {
  return edition === "java" ? JAVA_VERSIONS : BEDROCK_VERSIONS;
}

export function getDefaultVersion(edition: MinecraftEdition): string {
  return edition === "java" ? "All Versions" : "All Versions";
}

export function formatEditionBadge(edition: MinecraftEdition, version: string): string {
  const name = edition === "java" ? "Java" : "Bedrock";
  if (!version || version === "All Versions") {
    return `${name} · All Versions`;
  }
  return `${name} ${version}`;
}
