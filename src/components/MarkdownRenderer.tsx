import React, { useState } from "react";
import { Bookmark, Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  onSaveSnippet?: (snippet: string, lang: string) => void;
}

type Block =
  | { type: "code"; lang: string; code: string }
  | { type: "table"; headers: string[]; rows: string[][] }
  | { type: "heading"; level: number; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "paragraph"; text: string };

function parseBlocks(markdown: string): Block[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: Block[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith("```")) {
      const lang = line.trim().slice(3).trim() || "text";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push({ type: "code", lang, code: codeLines.join("\n") });
      continue;
    }

    // Blank line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Heading
    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      blocks.push({
        type: "heading",
        level: headingMatch[1].length,
        text: headingMatch[2].trim(),
      });
      i++;
      continue;
    }

    // Markdown table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/.test(lines[i + 1])
    ) {
      const splitRow = (row: string) =>
        row
          .trim()
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const headers = splitRow(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      blocks.push({ type: "table", headers, rows });
      continue;
    }

    // Unordered or ordered list
    if (/^\s*([-*+]|\d+\.)\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+]|\d+\.)\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*([-*+]|\d+\.)\s+/, "").trim());
        i++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }

    // Paragraph (gather consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith("```") &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*([-*+]|\d+\.)\s+/.test(lines[i])
    ) {
      paraLines.push(lines[i].trim());
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({ type: "paragraph", text: paraLines.join(" ") });
    }
  }

  return blocks;
}

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const regex = /(`[^`]+`|\*\*[^*]+\*\*|\*[^*]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith("`")) {
      parts.push(
        <code
          key={key++}
          className="px-1.5 py-0.5 rounded text-[0.86em] font-mono bg-[#E6EAE4] text-[#1D3B16] dark:bg-[#23292E] dark:text-[#9BE386]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith("**")) {
      parts.push(
        <strong key={key++} className="font-semibold text-[#111511] dark:text-[#F4F7F5]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*")) {
      parts.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

const CodeBlock: React.FC<{
  lang: string;
  code: string;
  onSaveSnippet?: (snippet: string, lang: string) => void;
}> = ({ lang, code, onSaveSnippet }) => {
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleSave = () => {
    if (!onSaveSnippet) return;
    onSaveSnippet(code, lang);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const looksLikeCommand =
    lang === "mcfunction" ||
    code.trim().startsWith("/") ||
    /^(give|summon|execute|fill|setblock|scoreboard|tp|teleport|effect|enchant)\b/m.test(code.trim());

  return (
    <div className="my-3 rounded-lg overflow-hidden border border-[#D8DDD6] dark:border-[#2B3137] bg-[#F8FAF7] dark:bg-[#101316]">
      <div className="flex items-center justify-between px-3.5 py-2 border-b border-[#D8DDD6] dark:border-[#23282D] bg-[#EEF1EC] dark:bg-[#171B1F]">
        <span className="text-xs font-mono text-[#525B53] dark:text-[#8E9893]">{lang}</span>
        <div className="flex items-center gap-1.5">
          {onSaveSnippet && looksLikeCommand && (
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-[#3B443C] dark:text-[#BAC4BE] hover:bg-[#DFE5DC] dark:hover:bg-[#252B31] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saved ? <Check className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" /> : <Bookmark className="w-3.5 h-3.5" />}
              {saved ? "Saved" : "Save"}
            </button>
          )}
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md text-[#3B443C] dark:text-[#BAC4BE] hover:bg-[#DFE5DC] dark:hover:bg-[#252B31] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
      <pre className="p-3.5 overflow-x-auto text-[13px] leading-relaxed font-mono text-[#1E251F] dark:text-[#E2EAE4]">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({ content, onSaveSnippet }) => {
  const blocks = parseBlocks(content);

  return (
    <div className="space-y-3 text-[15px] leading-[1.65] text-[#242A25] dark:text-[#DDE3DF]">
      {blocks.map((block, index) => {
        if (block.type === "code") {
          return <CodeBlock key={index} lang={block.lang} code={block.code} onSaveSnippet={onSaveSnippet} />;
        }

        if (block.type === "heading") {
          if (block.level <= 2) {
            return (
              <h3
                key={index}
                className="font-display text-lg font-semibold tracking-tight text-[#121612] dark:text-[#F4F7F5] pt-2"
              >
                {renderInline(block.text)}
              </h3>
            );
          }
          return (
            <h4
              key={index}
              className="font-display text-[15px] font-semibold text-[#181C18] dark:text-[#EDF1EE] pt-1"
            >
              {renderInline(block.text)}
            </h4>
          );
        }

        if (block.type === "table") {
          return (
            <div
              key={index}
              className="my-3 overflow-x-auto rounded-lg border border-[#D8DDD6] dark:border-[#2B3137]"
            >
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-[#EEF1EC] dark:bg-[#1B2025] border-b border-[#D8DDD6] dark:border-[#2B3137]">
                    {block.headers.map((header, hIdx) => (
                      <th key={hIdx} className="px-3.5 py-2 font-semibold text-[#1A1F1A] dark:text-[#EFF3F0] whitespace-nowrap">
                        {renderInline(header)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, rIdx) => (
                    <tr
                      key={rIdx}
                      className="border-b last:border-b-0 border-[#E5EAE3] dark:border-[#22282D]"
                    >
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3.5 py-2 text-[#2E362F] dark:text-[#CBD3CE] tabular-nums">
                          {renderInline(cell)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }

        if (block.type === "list") {
          const Tag = block.ordered ? "ol" : "ul";
          return (
            <Tag
              key={index}
              className={`space-y-1.5 pl-5 ${block.ordered ? "list-decimal" : "list-disc"} marker:text-[#3C8527] dark:marker:text-[#52A535]`}
            >
              {block.items.map((item, idx) => (
                <li key={idx} className="pl-1">
                  {renderInline(item)}
                </li>
              ))}
            </Tag>
          );
        }

        return (
          <p key={index} className="max-w-[72ch]">
            {renderInline(block.text)}
          </p>
        );
      })}
    </div>
  );
};
