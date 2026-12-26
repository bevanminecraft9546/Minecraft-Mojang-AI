import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUp,
  BookOpen,
  Globe,
  GraduationCap,
  Search,
  Square,
  Trash2,
} from "lucide-react";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { useLocalStorage } from "../hooks/useLocalStorage";
import type { LearnLevel, LearnMessage } from "../types";
import { isOfflineOrNetworkError, offlineLearnReply } from "../utils/offlineFallback";

interface SubjectGroup {
  category: string;
  items: string[];
}

const SUBJECT_GROUPS: SubjectGroup[] = [
  {
    category: "Computer Science & Tech",
    items: [
      "Computer Science",
      "Programming (Python)",
      "JavaScript & TypeScript",
      "C++ & Systems Programming",
      "Java & OOP",
      "Web Development",
      "Mobile App Development",
      "Data Structures & Algorithms",
      "Artificial Intelligence & ML",
      "Data Science & Analytics",
      "Cybersecurity",
      "Databases & SQL",
      "Cloud Computing & DevOps",
      "Computer Networks",
      "Game Development",
      "Robotics",
      "UI / UX Design",
      "Operating Systems",
    ],
  },
  {
    category: "Mathematics",
    items: [
      "Arithmetic & Basics",
      "Algebra",
      "Geometry",
      "Trigonometry",
      "Pre-Calculus",
      "Calculus",
      "Linear Algebra",
      "Statistics & Probability",
      "Discrete Mathematics",
      "Number Theory",
      "Logic & Proofs",
    ],
  },
  {
    category: "Science & Engineering",
    items: [
      "Physics",
      "Quantum Physics",
      "Chemistry",
      "Organic Chemistry",
      "Biochemistry",
      "Biology",
      "Genetics",
      "Neuroscience",
      "Astronomy & Space",
      "Earth Science & Geology",
      "Environmental Science",
      "Meteorology",
      "Electrical Engineering",
      "Mechanical Engineering",
      "Civil Engineering",
      "Aerospace Engineering",
      "Chemical Engineering",
      "Biomedical Engineering",
      "Materials Science",
    ],
  },
  {
    category: "Humanities & Social Sciences",
    items: [
      "World History",
      "Ancient History",
      "Modern History",
      "Geography",
      "Civics & Political Science",
      "International Relations",
      "Law & Legal Studies",
      "Economics",
      "Finance & Accounting",
      "Business & Entrepreneurship",
      "Marketing",
      "Psychology",
      "Sociology",
      "Anthropology",
      "Archaeology",
      "Philosophy",
      "Ethics",
      "World Religions",
      "Linguistics",
      "Education & Pedagogy",
    ],
  },
  {
    category: "Languages, Writing & Arts",
    items: [
      "Language Learning",
      "World Literature",
      "Creative Writing",
      "Grammar & Rhetoric",
      "Journalism & Media",
      "Music Theory",
      "Visual Arts & Drawing",
      "Art History",
      "Architecture",
      "Film & Cinema Studies",
      "Theater & Performing Arts",
      "Photography",
      "Public Speaking & Debate",
    ],
  },
  {
    category: "Health, Life & Practical Skills",
    items: [
      "Medicine & Anatomy",
      "Nursing & First Aid",
      "Nutrition & Health",
      "Sports Science",
      "Agriculture & Botany",
      "Culinary Arts",
      "Personal Finance",
      "Study Skills & Memory",
      "Sustainability",
    ],
  },
];

const WORLD_LANGUAGES = [
  "English",
  "Spanish (Español)",
  "French (Français)",
  "German (Deutsch)",
  "Hindi (हिन्दी)",
  "Mandarin Chinese (中文)",
  "Cantonese (粵語)",
  "Japanese (日本語)",
  "Korean (한국어)",
  "Arabic (العربية)",
  "Portuguese (Português)",
  "Russian (Русский)",
  "Italian (Italiano)",
  "Bengali (বাংলা)",
  "Urdu (اردو)",
  "Punjabi (ਪੰਜਾਬੀ)",
  "Tamil (தமிழ்)",
  "Telugu (తెలుగు)",
  "Marathi (मराठी)",
  "Gujarati (ગુજરાતી)",
  "Kannada (ಕನ್ನಡ)",
  "Malayalam (മലയാളം)",
  "Odia (ଓଡ଼ିଆ)",
  "Assamese (অসমীয়া)",
  "Swahili (Kiswahili)",
  "Dutch (Nederlands)",
  "Turkish (Türkçe)",
  "Polish (Polski)",
  "Ukrainian (Українська)",
  "Swedish (Svenska)",
  "Norwegian (Norsk)",
  "Danish (Dansk)",
  "Finnish (Suomi)",
  "Greek (Ελληνικά)",
  "Hebrew (עברית)",
  "Persian (فارسی)",
  "Thai (ไทย)",
  "Vietnamese (Tiếng Việt)",
  "Indonesian (Bahasa Indonesia)",
  "Malay (Bahasa Melayu)",
  "Filipino / Tagalog",
  "Czech (Čeština)",
  "Slovak (Slovenčina)",
  "Romanian (Română)",
  "Hungarian (Magyar)",
  "Bulgarian (Български)",
  "Croatian (Hrvatski)",
  "Serbian (Српски)",
  "Slovenian (Slovenščina)",
  "Lithuanian (Lietuvių)",
  "Latvian (Latviešu)",
  "Estonian (Eesti)",
  "Icelandic (Íslenska)",
  "Catalan (Català)",
  "Basque (Euskara)",
  "Galician (Galego)",
  "Welsh (Cymraeg)",
  "Irish (Gaeilge)",
  "Scottish Gaelic (Gàidhlig)",
  "Albanian (Shqip)",
  "Macedonian (Македонски)",
  "Georgian (ქართული)",
  "Armenian (Հայերեն)",
  "Azerbaijani (Azərbaycan)",
  "Kazakh (Қазақша)",
  "Uzbek (Oʻzbek)",
  "Mongolian (Монгол)",
  "Nepali (नेपाली)",
  "Sinhala (සිංහල)",
  "Burmese (မြန်မာ)",
  "Khmer (ខ្មែរ)",
  "Lao (ລາວ)",
  "Tibetan (བོད་སྐད)",
  "Pashto (پښتو)",
  "Kurdish (Kurdî)",
  "Amharic (አማርኛ)",
  "Somali (Soomaali)",
  "Yoruba",
  "Igbo",
  "Hausa",
  "Zulu (isiZulu)",
  "Xhosa (isiXhosa)",
  "Afrikaans",
  "Malagasy",
  "Maori (Te Reo Māori)",
  "Hawaiian (ʻŌlelo Hawaiʻi)",
  "Samoan (Gagana Sāmoa)",
  "Latin",
  "Ancient Greek",
  "Sanskrit (संस्कृतम्)",
  "Esperanto",
];

const LEVELS: LearnLevel[] = ["Beginner", "Intermediate", "Advanced", "Exam Prep"];

const ALL_SUBJECTS = SUBJECT_GROUPS.flatMap((g) => g.items);

export const LearnStudio: React.FC = () => {
  const [subject, setSubject] = useLocalStorage<string>("mma-learn-subject", "Computer Science");
  const [language, setLanguage] = useLocalStorage<string>("mma-learn-language", "English");
  const [level, setLevel] = useLocalStorage<LearnLevel>("mma-learn-level", "Beginner");
  const [messages, setMessages] = useLocalStorage<LearnMessage[]>("mma-learn-messages", []);

  const [subjectQuery, setSubjectQuery] = useState("");
  const [languageQuery, setLanguageQuery] = useState("");
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isStreaming]);

  const filteredSubjectGroups = useMemo(() => {
    const q = subjectQuery.trim().toLowerCase();
    if (!q) return SUBJECT_GROUPS;
    return SUBJECT_GROUPS.map((group) => ({
      category: group.category,
      items: group.items.filter(
        (item) =>
          item.toLowerCase().includes(q) || group.category.toLowerCase().includes(q)
      ),
    })).filter((g) => g.items.length > 0);
  }, [subjectQuery]);

  const filteredLanguages = useMemo(() => {
    const q = languageQuery.trim().toLowerCase();
    if (!q) return WORLD_LANGUAGES;
    return WORLD_LANGUAGES.filter((l) => l.toLowerCase().includes(q));
  }, [languageQuery]);

  const starterPrompts = [
    {
      label: "Core concepts",
      prompt: `Teach me the essential core concepts of ${subject} with simple, real-world examples.`,
    },
    {
      label: "Step-by-step roadmap",
      prompt: `Create a clear step-by-step learning roadmap for ${subject} at the ${level} level.`,
    },
    {
      label: "5-question quiz",
      prompt: `Quiz me with 5 practical questions on ${subject} (${level} level) and include an answer key at the end.`,
    },
    {
      label: "Key terms & vocabulary",
      prompt: `Explain the 10 most important terms in ${subject} clearly in ${language}.`,
    },
  ];

  const handleStop = () => {
    abortRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSend = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || isStreaming) return;

    const historyBeforeTurn = messages
      .filter((m) => !m.isError && m.content.trim())
      .map((m) => ({ role: m.role, content: m.content }));

    const userMsg: LearnMessage = {
      id: `learn-u-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: Date.now(),
      subject,
      language,
    };
    const assistantId = `learn-a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const placeholderMsg: LearnMessage = {
      id: assistantId,
      role: "assistant",
      content: "",
      createdAt: Date.now(),
      subject,
      language,
    };

    setInput("");
    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offlineText = offlineLearnReply(text, subject, language, level);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: offlineText, isError: false } : m
          )
        );
        return;
      }

      const res = await fetch("/api/learn", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          message: text,
          history: historyBeforeTurn,
          subject,
          language,
          level,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || `Server error (${res.status})`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const rawLine of lines) {
          const line = rawLine.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;

          try {
            const event = JSON.parse(payloadStr) as
              | { type: "delta"; text: string }
              | { type: "done" }
              | { type: "error"; message: string };

            if (event.type === "delta" && event.text) {
              accumulated += event.text;
              setMessages((prev) =>
                prev.map((m) => (m.id === assistantId ? { ...m, content: accumulated } : m))
              );
            } else if (event.type === "error") {
              throw new Error(event.message || "Learn tutor returned an error.");
            }
          } catch (parseErr) {
            if (parseErr instanceof Error && !parseErr.message.startsWith("Unexpected token")) {
              throw parseErr;
            }
          }
        }
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") {
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantId || m.content.trim().length > 0)
        );
      } else if (isOfflineOrNetworkError(err)) {
        const offlineText = offlineLearnReply(text, subject, language, level);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: offlineText, isError: false } : m
          )
        );
      } else {
        const errMsg = err instanceof Error ? err.message : "Could not reach Learn tutor.";
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: errMsg, isError: true } : m
          )
        );
      }
    } finally {
      setIsStreaming(false);
      abortRef.current = null;
    }
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col lg:flex-row bg-[#F4F5F3] dark:bg-[#141619]">
      {/* Compact Subject & Language Selector Rail */}
      <div className="lg:w-[290px] shrink-0 border-b lg:border-b-0 lg:border-r border-[#DCE1DA] dark:border-[#23282E] bg-white dark:bg-[#171A1E] flex flex-col max-h-[260px] lg:max-h-none overflow-hidden">
        <div className="p-4 space-y-3 border-b border-[#E3E7E1] dark:border-[#23282E]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <GraduationCap className="w-4 h-4 text-[#3C8527] dark:text-[#52A535] shrink-0" />
              <h2 className="font-display text-sm font-bold text-[#141814] dark:text-[#F4F7F5] truncate">
                Learn Studio
              </h2>
            </div>
            <span className="text-[11px] font-medium text-[#5B655C] dark:text-[#8E9B94] shrink-0">
              {ALL_SUBJECTS.length}+ subjects
            </span>
          </div>

          <div className="space-y-1.5">
            <label className="text-[11px] font-medium text-[#5B655C] dark:text-[#8E9B94]">
              Level
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EDF0EB] dark:bg-[#111417]">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer ${
                    level === lvl
                      ? "bg-[#3C8527] text-white"
                      : "text-[#515B52] dark:text-[#96A29B] hover:text-[#141814] dark:hover:text-[#F0F4F1]"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Subject Picker */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
              <BookOpen className="w-3.5 h-3.5" />
              Subject
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#748076] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={subjectQuery}
                onChange={(e) => setSubjectQuery(e.target.value)}
                placeholder="Search or enter any subject..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[#CFD5CD] dark:border-[#2C333A] bg-[#F8FAF7] dark:bg-[#121518] text-[#141814] dark:text-[#EEF3EF] placeholder:text-[#7A847C] focus:border-[#3C8527] focus:outline-none"
              />
            </div>

            {subjectQuery.trim() &&
              !ALL_SUBJECTS.some(
                (s) => s.toLowerCase() === subjectQuery.trim().toLowerCase()
              ) && (
                <button
                  type="button"
                  onClick={() => {
                    setSubject(subjectQuery.trim());
                    setSubjectQuery("");
                  }}
                  className="w-full text-left px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#3C8527]/50 bg-[#EBF5E7] dark:bg-[#19281A] text-[#285E19] dark:text-[#8CEE71] cursor-pointer"
                >
                  Use custom subject: “{subjectQuery.trim()}”
                </button>
              )}

            <div className="space-y-2.5 max-h-48 lg:max-h-60 overflow-y-auto pr-0.5">
              {filteredSubjectGroups.map((group) => (
                <div key={group.category} className="space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-[#727D73] dark:text-[#7E8C84]">
                    {group.category}
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {group.items.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setSubject(item)}
                        className={`px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer text-left ${
                          subject === item
                            ? "bg-[#3C8527] border-[#3C8527] text-white font-semibold"
                            : "border-[#DCE1DA] dark:border-[#282F36] bg-[#FAFBF9] dark:bg-[#191D21] text-[#353F36] dark:text-[#C5CFC8] hover:border-[#3C8527]/60"
                        }`}
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Language Picker */}
          <div className="space-y-2 pt-3 border-t border-[#E3E7E1] dark:border-[#23282E]">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#5B655C] dark:text-[#8E9B94]">
                <Globe className="w-3.5 h-3.5" />
                Language
              </span>
              <span className="text-[10px] text-[#727D73] dark:text-[#7E8C84]">
                {WORLD_LANGUAGES.length}+
              </span>
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#748076] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={languageQuery}
                onChange={(e) => setLanguageQuery(e.target.value)}
                placeholder="Search or enter any language..."
                className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-lg border border-[#CFD5CD] dark:border-[#2C333A] bg-[#F8FAF7] dark:bg-[#121518] text-[#141814] dark:text-[#EEF3EF] placeholder:text-[#7A847C] focus:border-[#3C8527] focus:outline-none"
              />
            </div>

            {languageQuery.trim() &&
              !WORLD_LANGUAGES.some(
                (l) => l.toLowerCase() === languageQuery.trim().toLowerCase()
              ) && (
                <button
                  type="button"
                  onClick={() => {
                    setLanguage(languageQuery.trim());
                    setLanguageQuery("");
                  }}
                  className="w-full text-left px-2.5 py-1.5 text-xs font-medium rounded-lg border border-[#3C8527]/50 bg-[#EBF5E7] dark:bg-[#19281A] text-[#285E19] dark:text-[#8CEE71] cursor-pointer"
                >
                  Use custom language: “{languageQuery.trim()}”
                </button>
              )}

            <div className="flex flex-wrap gap-1 max-h-40 lg:max-h-52 overflow-y-auto pr-0.5">
              {filteredLanguages.map((lang) => (
                <button
                  key={lang}
                  type="button"
                  onClick={() => setLanguage(lang)}
                  className={`px-2 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
                    language === lang
                      ? "bg-[#3C8527] border-[#3C8527] text-white font-semibold"
                      : "border-[#DCE1DA] dark:border-[#282F36] bg-[#FAFBF9] dark:bg-[#191D21] text-[#353F36] dark:text-[#C5CFC8] hover:border-[#3C8527]/60"
                  }`}
                >
                  {lang}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Main Learn Conversation Area (styled like Verity) */}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Active Learning Context Strip */}
        <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-2.5 border-b border-[#DCE1DA] dark:border-[#23282E] bg-[#FAFBF9] dark:bg-[#171A1E]">
          <div className="flex items-center gap-2 min-w-0 text-xs">
            <span className="font-semibold text-[#141814] dark:text-[#F4F7F5] truncate">
              {subject}
            </span>
            <span className="text-[#94A096]">·</span>
            <span className="text-[#3C8527] dark:text-[#68C84A] font-medium truncate">
              {language}
            </span>
            <span className="hidden sm:inline text-[#94A096]">·</span>
            <span className="hidden sm:inline text-[#5B655C] dark:text-[#8E9B94]">
              {level}
            </span>
          </div>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => {
                handleStop();
                setMessages([]);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md text-[#5B655C] dark:text-[#96A29B] hover:text-[#141814] dark:hover:text-[#F2F5F3] hover:bg-[#E7ECE5] dark:hover:bg-[#23282E] shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear
            </button>
          )}
        </div>

        {/* Scrollable Transcript / Welcome State */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
          <div className="max-w-3xl mx-auto">
            {messages.length === 0 ? (
              <div className="py-8 sm:py-12 space-y-6">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#3C8527] dark:text-[#68C84A]">
                    Learn · Universal Tutor
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F4F7F5]">
                    What do you want to learn today?
                  </h1>
                  <p className="text-sm text-[#535D54] dark:text-[#98A49D] max-w-xl leading-relaxed">
                    Master <strong>{subject}</strong> — or any subject and language in the world — answered in <strong>{language}</strong> at your chosen <strong>{level}</strong> level.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {starterPrompts.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      onClick={() => void handleSend(item.prompt)}
                      className="rounded-xl border border-[#D6DCD4] dark:border-[#282F36] bg-white dark:bg-[#191D21] hover:border-[#3C8527] dark:hover:border-[#52A535] p-4 text-left transition-colors cursor-pointer"
                    >
                      <p className="text-xs font-semibold text-[#141814] dark:text-[#F0F4F1]">
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs text-[#5B655C] dark:text-[#8E9B94] line-clamp-2">
                        {item.prompt}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-5">
                {messages.map((msg) =>
                  msg.role === "user" ? (
                    <div key={msg.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#3C8527] text-white px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap shadow-xs">
                        {msg.content}
                      </div>
                    </div>
                  ) : (
                    <div key={msg.id} className="space-y-1.5">
                      <div className="flex items-center gap-2 text-xs text-[#5B655C] dark:text-[#8E9B94]">
                        <GraduationCap className="w-3.5 h-3.5 text-[#3C8527] dark:text-[#52A535]" />
                        <span className="font-semibold text-[#171B17] dark:text-[#EAF0EC]">
                          Learn
                        </span>
                        {msg.subject && <span>· {msg.subject}</span>}
                        {msg.language && <span>· {msg.language}</span>}
                      </div>
                      <div
                        className={`rounded-2xl border px-5 py-4 ${
                          msg.isError
                            ? "border-[#E5B8B8] dark:border-[#5C2B2B] bg-[#FDF2F2] dark:bg-[#261616] text-[#8F2020] dark:text-[#F4A6A6] text-sm"
                            : "border-[#DCE1DA] dark:border-[#262C33] bg-white dark:bg-[#191D21]"
                        }`}
                      >
                        {msg.content ? (
                          msg.isError ? (
                            msg.content
                          ) : (
                            <MarkdownRenderer content={msg.content} />
                          )
                        ) : (
                          <p className="text-xs text-[#6B766C] dark:text-[#8C9991] animate-pulse">
                            Preparing your lesson in {msg.language || language}...
                          </p>
                        )}
                      </div>
                    </div>
                  )
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="shrink-0 border-t border-[#DCE1DA] dark:border-[#23282E] bg-white dark:bg-[#171A1E] px-4 sm:px-6 lg:px-10 py-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSend();
            }}
            className="max-w-3xl mx-auto flex items-end gap-2"
          >
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              rows={1}
              placeholder={`Ask about ${subject} in ${language}...`}
              className="flex-1 resize-none rounded-xl border border-[#CFD5CD] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-4 py-2.5 text-sm text-[#141814] dark:text-[#F0F4F1] placeholder:text-[#747E75] focus:border-[#3C8527] focus:outline-none max-h-32"
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Stop response"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#272E35] hover:bg-[#323A42] text-white shrink-0 cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send question"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#3C8527] hover:bg-[#327120] disabled:opacity-40 text-white shrink-0 cursor-pointer"
              >
                <ArrowUp className="w-4 h-4" />
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
};
