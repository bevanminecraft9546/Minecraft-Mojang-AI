import React, { useEffect, useRef, useState } from "react";

interface IntroSlideshowProps {
  onComplete: () => void;
}

const APP_LOGO = "/src/assets/images/java_edition_logo_1798211950337.jpg";

interface TrailerScene {
  src: string;
  headline: string;
  tagline: string;
  particleColor: string;
  particleDir: "up" | "drift" | "float";
  from: { scale: number; x: number; y: number };
  to: { scale: number; x: number; y: number };
}

const TRAILER_SCENES: TrailerScene[] = [
  {
    src: "/src/assets/images/mc_trailer_overworld_1798215031478.jpg",
    headline: "PLAY",
    tagline: "Step into sunlit worlds across Java & Bedrock",
    particleColor: "rgba(255, 244, 196, 0.72)",
    particleDir: "drift",
    from: { scale: 1.06, x: -2.0, y: 0.6 },
    to: { scale: 1.18, x: 2.2, y: -1.0 },
  },
  {
    src: "/src/assets/images/mc_trailer_caves_1798215033259.jpg",
    headline: "EXPLORE",
    tagline: "Lush caverns, glowing berries & sparkling ores",
    particleColor: "rgba(124, 246, 224, 0.68)",
    particleDir: "float",
    from: { scale: 1.16, x: 2.2, y: -1.2 },
    to: { scale: 1.06, x: -2.0, y: 0.8 },
  },
  {
    src: "/src/assets/images/minecraft_hero_diorama_1798196044083.jpg",
    headline: "CREATE",
    tagline: "Shape cozy villages, bridges & meadow bases",
    particleColor: "rgba(255, 248, 214, 0.68)",
    particleDir: "drift",
    from: { scale: 1.08, x: 1.8, y: 1.2 },
    to: { scale: 1.2, x: -1.8, y: -0.8 },
  },
  {
    src: "/src/assets/images/minecraft_castle_blueprint_1798196046361.jpg",
    headline: "BUILD",
    tagline: "Design towering castles, keeps & blueprints",
    particleColor: "rgba(220, 238, 255, 0.6)",
    particleDir: "drift",
    from: { scale: 1.18, x: -2.2, y: 0.8 },
    to: { scale: 1.08, x: 1.6, y: -1.2 },
  },
  {
    src: "/src/assets/images/minecraft_redstone_lab_1798196045325.jpg",
    headline: "INVENT",
    tagline: "Master redstone circuits, farms & automation",
    particleColor: "rgba(255, 110, 82, 0.72)",
    particleDir: "up",
    from: { scale: 1.06, x: -1.5, y: 1.0 },
    to: { scale: 1.19, x: 1.8, y: -1.0 },
  },
  {
    src: "/src/assets/images/mc_trailer_nether_1798215029269.jpg",
    headline: "SURVIVE",
    tagline: "Brave volcanic bridges above blazing lava seas",
    particleColor: "rgba(255, 162, 58, 0.85)",
    particleDir: "up",
    from: { scale: 1.14, x: -2.6, y: 0.4 },
    to: { scale: 1.22, x: 2.2, y: -0.8 },
  },
  {
    src: "/src/assets/images/mc_trailer_end_1798215031438.jpg",
    headline: "CONQUER",
    tagline: "Stand together beneath the End crystals",
    particleColor: "rgba(226, 154, 255, 0.78)",
    particleDir: "float",
    // Start slightly zoomed & shifted down so the thin top bar is fully cropped
    from: { scale: 1.2, x: 0.0, y: 2.6 },
    to: { scale: 1.3, x: -1.6, y: 1.2 },
  },
];

const TRAILER_MS = 54000; // 54s across 7 scenes (~7.71s each)
const TAGLINE_MS = 4000; // 4s extra 3D "CREATIVITY HAS NO LIMITS" dialog (54s–58s)
const MOJANG_MS = 6000; // Final 6s crimson MOJANG screen (58s–64s)
const TOTAL_MS = TRAILER_MS + TAGLINE_MS + MOJANG_MS; // 64s total
const SCENE_MS = TRAILER_MS / TRAILER_SCENES.length;
const CROSSFADE_MS = 1000;

interface Particle {
  x: number;
  y: number;
  size: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export const IntroSlideshow: React.FC<IntroSlideshowProps> = ({ onComplete }) => {
  const [elapsedMs, setElapsedMs] = useState(0);
  const [fadingOut, setFadingOut] = useState(false);
  const completedRef = useRef(false);
  const onCompleteRef = useRef(onComplete);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeSceneRef = useRef(0);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  // Preload all trailer images immediately so crossfades never flicker
  useEffect(() => {
    TRAILER_SCENES.forEach((scene) => {
      const img = new Image();
      img.src = scene.src;
    });
  }, []);

  const finishNow = () => {
    if (completedRef.current) return;
    completedRef.current = true;
    setFadingOut(true);
    window.setTimeout(() => {
      onCompleteRef.current();
    }, 400);
  };

  // Master 60-second wall-clock timeline
  useEffect(() => {
    const start = performance.now();
    let rafId = 0;

    const loop = () => {
      if (completedRef.current) return;
      const elapsed = performance.now() - start;
      if (elapsed >= TOTAL_MS) {
        setElapsedMs(TOTAL_MS);
        finishNow();
        return;
      }
      setElapsedMs(elapsed);
      activeSceneRef.current = Math.min(
        Math.floor(elapsed / SCENE_MS),
        TRAILER_SCENES.length - 1
      );
      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Lightweight atmospheric particle layer (embers, spores, stars)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: Particle[] = Array.from({ length: 38 }, (_, i) => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      size: 2 + (i % 4),
      vx: (Math.random() - 0.5) * 0.45,
      vy: 0.25 + Math.random() * 0.65,
      alpha: 0.35 + Math.random() * 0.55,
      phase: Math.random() * Math.PI * 2,
    }));

    let rafId = 0;
    const start = performance.now();

    const draw = () => {
      const t = (performance.now() - start) / 1000;
      const scene = TRAILER_SCENES[activeSceneRef.current] ?? TRAILER_SCENES[0];
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      for (const p of particles) {
        if (scene.particleDir === "up") {
          p.y -= p.vy * 1.45;
          p.x += Math.sin(t * 1.4 + p.phase) * 0.55;
          if (p.y < -12) {
            p.y = canvas.height + 10;
            p.x = Math.random() * canvas.width;
          }
        } else if (scene.particleDir === "drift") {
          p.x += p.vx * 1.2 + 0.25;
          p.y += Math.sin(t + p.phase) * 0.35;
          if (p.x > canvas.width + 12) p.x = -10;
          if (p.x < -12) p.x = canvas.width + 10;
        } else {
          p.y -= p.vy * 0.35;
          p.x += Math.sin(t * 0.8 + p.phase) * 0.35;
          if (p.y < -12) {
            p.y = canvas.height + 10;
            p.x = Math.random() * canvas.width;
          }
        }

        const twinkle = 0.6 + Math.sin(t * 2.2 + p.phase) * 0.4;
        ctx.globalAlpha = p.alpha * twinkle;
        ctx.fillStyle = scene.particleColor;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }

      ctx.globalAlpha = 1;
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, []);

  const isTaglineSlide = elapsedMs >= TRAILER_MS && elapsedMs < TRAILER_MS + TAGLINE_MS;
  const isMojangSlide = elapsedMs >= TRAILER_MS + TAGLINE_MS;
  const activeIndex = Math.min(
    Math.floor(elapsedMs / SCENE_MS),
    TRAILER_SCENES.length - 1
  );
  const sceneElapsed = elapsedMs - activeIndex * SCENE_MS;
  const sceneProgress = Math.max(0, Math.min(1, sceneElapsed / SCENE_MS));
  const currentScene = TRAILER_SCENES[activeIndex];
  const taglineElapsed = Math.max(0, Math.min(TAGLINE_MS, elapsedMs - TRAILER_MS));
  const taglineProgress = taglineElapsed / TAGLINE_MS;
  const taglineOpacity =
    taglineElapsed < 450
      ? taglineElapsed / 450
      : taglineElapsed > TAGLINE_MS - 450
      ? Math.max(0, (TAGLINE_MS - taglineElapsed) / 450)
      : 1;
  const taglineScale = 0.88 + taglineProgress * 0.2;
  const taglineRotX = 14 - taglineProgress * 12;
  const taglineRotY = -6 + taglineProgress * 12;

  const mojangProgress = Math.max(
    0,
    Math.min(1, (elapsedMs - (TRAILER_MS + TAGLINE_MS)) / MOJANG_MS)
  );

  // Smooth fade-in and fade-out for kinetic title text
  const textOpacity =
    sceneElapsed < 450
      ? sceneElapsed / 450
      : sceneElapsed > SCENE_MS - 650
      ? Math.max(0, (SCENE_MS - sceneElapsed) / 650)
      : 1;
  const textShiftY =
    sceneElapsed < 500 ? (1 - sceneElapsed / 500) * 14 : 0;

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden select-none transition-opacity duration-400 ${
        fadingOut ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{ backgroundColor: isMojangSlide ? "#EF323D" : isTaglineSlide ? "#08120B" : "#0D1014" }}
    >
      {/* Full-bleed Microsoft Store Launcher–style cinematic image montage */}
      {!isMojangSlide && !isTaglineSlide && (
        <>
          <div className="absolute inset-0 overflow-hidden bg-[#0D1014]">
            {TRAILER_SCENES.map((scene, idx) => {
              const isCurrent = idx === activeIndex;
              const isNext = idx === activeIndex + 1;
              const isPrev = idx === activeIndex - 1;

              // Only render active/neighbor frames for smooth zero-jank crossfades
              if (!isCurrent && !isNext && !isPrev) return null;

              let opacity = 0;
              let progress = 0;

              if (isCurrent) {
                opacity = 1;
                progress = sceneProgress;
              } else if (isNext && sceneElapsed > SCENE_MS - CROSSFADE_MS) {
                opacity = (sceneElapsed - (SCENE_MS - CROSSFADE_MS)) / CROSSFADE_MS;
                progress = 0;
              } else if (isPrev && sceneElapsed < CROSSFADE_MS) {
                opacity = 1 - sceneElapsed / CROSSFADE_MS;
                progress = 1;
              } else {
                return null;
              }

              const scale = scene.from.scale + (scene.to.scale - scene.from.scale) * progress;
              const tx = scene.from.x + (scene.to.x - scene.from.x) * progress;
              const ty = scene.from.y + (scene.to.y - scene.from.y) * progress;

              return (
                <img
                  key={scene.src}
                  src={scene.src}
                  alt={scene.headline}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover will-change-transform"
                  style={{
                    opacity,
                    transform: `scale(${scale.toFixed(4)}) translate3d(${tx.toFixed(2)}%, ${ty.toFixed(2)}%, 0)`,
                  }}
                />
              );
            })}
          </div>

          {/* Subtle ambient floating particles (embers, pollen, starlight) */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full pointer-events-none"
          />

          {/* Cinematic vignette & bottom gradient scrim for crisp legibility */}
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_48%,rgba(8,10,14,0.58)_100%)]" />
          <div className="absolute inset-x-0 bottom-0 h-[42%] pointer-events-none bg-gradient-to-t from-[#0A0D10]/88 via-[#0A0D10]/38 to-transparent" />
          <div className="absolute inset-x-0 top-0 h-24 pointer-events-none bg-gradient-to-b from-[#0A0D10]/55 to-transparent" />

          {/* Top-left subtle brand bar */}
          <div className="absolute top-5 left-6 z-20 flex items-center gap-3 pointer-events-none">
            <img
              src={APP_LOGO}
              alt=""
              className="w-8 h-8 rounded-md object-cover border border-white/25 shadow-sm"
            />
            <span
              className="bedrock-wordmark bedrock-wordmark-on-dark text-[16px] sm:text-[20px]"
              data-text="MINECRAFT MOJANG AI"
            >
              MINECRAFT MOJANG AI
            </span>
          </div>

          {/* Official Launcher trailer–style kinetic headline & subtitle */}
          <div
            className="absolute bottom-16 left-6 sm:left-10 right-28 z-20 pointer-events-none"
            style={{
              opacity: textOpacity,
              transform: `translate3d(0, ${textShiftY.toFixed(1)}px, 0)`,
            }}
          >
            <div className="w-10 h-[3px] bg-[#52A535] mb-3 rounded-full" />
            <h1 className="font-display text-4xl sm:text-6xl font-extrabold tracking-[0.14em] text-white leading-none drop-shadow-[0_4px_20px_rgba(0,0,0,0.65)]">
              {currentScene.headline}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base font-medium text-[#EBF1EC] max-w-xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
              {currentScene.tagline}
            </p>
          </div>

          {/* Segmented trailer progress bar along the bottom edge */}
          <div className="absolute bottom-5 left-6 sm:left-10 right-6 z-20">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-white/80 mb-2 pr-20">
              <span>
                {String(activeIndex + 1).padStart(2, "0")} / {String(TRAILER_SCENES.length).padStart(2, "0")}
              </span>
              <span>{Math.max(0, Math.ceil((TOTAL_MS - elapsedMs) / 1000))}s</span>
            </div>
            <div className="grid grid-cols-9 gap-1.5">
              {TRAILER_SCENES.map((_, seg) => {
                const start = seg * SCENE_MS;
                const pct = Math.max(0, Math.min(100, ((elapsedMs - start) / SCENE_MS) * 100));
                return (
                  <div key={seg} className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                    <div className="h-full bg-white" style={{ width: `${pct}%` }} />
                  </div>
                );
              })}
              <div className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                <div className="h-full bg-[#52A535]" style={{ width: `${taglineProgress * 100}%` }} />
              </div>
              <div className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                <div className="h-full bg-[#EF323D]" style={{ width: `${mojangProgress * 100}%` }} />
              </div>
            </div>
          </div>
        </>
      )}

      {/* 4-Second 3D Big Capital-Letter Dialog before MOJANG */}
      {isTaglineSlide && (
        <div
          className="absolute inset-0 flex flex-col items-center justify-center px-6 overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 50% 45%, #17381D 0%, #0B170E 48%, #060807 100%)",
          }}
        >
          {/* Subtle emerald atmospheric vignette */}
          <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,rgba(82,165,53,0.18)_0%,transparent_62%)]" />

          {/* 3D Perspective Stage */}
          <div
            className="relative z-10 text-center px-4"
            style={{
              perspective: "920px",
              opacity: taglineOpacity,
            }}
          >
            <div
              className="will-change-transform"
              style={{
                transform: `scale(${taglineScale.toFixed(4)}) rotateX(${taglineRotX.toFixed(2)}deg) rotateY(${taglineRotY.toFixed(2)}deg)`,
                transformStyle: "preserve-3d",
              }}
            >
              <div
                className="uppercase font-extrabold tracking-[0.06em] leading-[1.12] text-white"
                style={{
                  fontFamily: '"Silkscreen", "Bricolage Grotesque", sans-serif',
                  fontSize: "clamp(1.9rem, 5.8vw, 4.9rem)",
                  textShadow: [
                    "0 1px 0 #d0d9d2",
                    "0 2px 0 #a3b2a6",
                    "0 3px 0 #708274",
                    "0 4px 0 #3f5b42",
                    "0 5px 0 #2e4a31",
                    "0 6px 0 #213723",
                    "0 7px 0 #162618",
                    "0 8px 0 #0d190f",
                    "0 14px 28px rgba(0, 0, 0, 0.72)",
                    "0 0 38px rgba(82, 165, 53, 0.45)",
                  ].join(", "),
                }}
              >
                <div>CREATIVITY</div>
                <div className="mt-2 sm:mt-3">HAS NO LIMITS</div>
              </div>
              <div className="mx-auto mt-6 h-1 w-28 rounded-full bg-[#52A535] shadow-[0_0_20px_rgba(82,165,53,0.8)]" />
            </div>
          </div>

          {/* Segmented progress bar continues cleanly through the 4s tagline */}
          <div className="absolute bottom-5 left-6 sm:left-10 right-6 z-20">
            <div className="flex items-center justify-end text-[11px] font-mono tabular-nums text-white/80 mb-2 pr-20">
              <span>{Math.max(0, Math.ceil((TOTAL_MS - elapsedMs) / 1000))}s</span>
            </div>
            <div className="grid grid-cols-9 gap-1.5">
              {TRAILER_SCENES.map((_, seg) => (
                <div key={seg} className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                  <div className="h-full bg-white" style={{ width: "100%" }} />
                </div>
              ))}
              <div className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                <div className="h-full bg-[#52A535]" style={{ width: `${taglineProgress * 100}%` }} />
              </div>
              <div className="h-[3px] rounded-full bg-white/25 overflow-hidden">
                <div className="h-full bg-[#EF323D]" style={{ width: "0%" }} />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Authentic Java Edition–style Red MOJANG Splash Screen (final 6 seconds) */}
      {isMojangSlide && (
        <div className="absolute inset-0 bg-[#EF323D] flex flex-col items-center justify-center px-6">
          <div className="flex flex-col items-center">
            <svg
              width="78"
              height="78"
              viewBox="0 0 80 80"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="mb-6"
            >
              <rect x="5" y="5" width="70" height="70" rx="14" stroke="#FFFFFF" strokeWidth="6" />
              <path
                d="M22 52V28H31L40 42L49 28H58V52H49V41L40 53L31 41V52H22Z"
                fill="#FFFFFF"
              />
            </svg>

            <h1 className="font-display text-5xl sm:text-7xl font-extrabold tracking-[0.22em] text-white leading-none pl-[0.22em]">
              MOJANG
            </h1>
          </div>

          <div className="absolute bottom-[16%] w-[min(460px,78vw)]">
            <div className="h-[10px] w-full border-2 border-white p-[2px]">
              <div
                className="h-full bg-white"
                style={{ width: `${Math.round(mojangProgress * 100)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Single Skip button pinned strictly at the bottom-right corner */}
      <button
        type="button"
        onClick={finishNow}
        className={`fixed bottom-11 right-6 z-30 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer ${
          isMojangSlide
            ? "bg-black/20 hover:bg-black/32 border border-white/30"
            : "bg-[#0D1014]/75 hover:bg-[#1C232A] border border-white/25"
        }`}
      >
        Skip
      </button>
    </div>
  );
};
