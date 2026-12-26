import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Download, Loader2, Palette, RotateCw } from "lucide-react";
import type { SkinPalette } from "../types";
import {
  isOfflineOrNetworkError,
  offlineSkinDesign,
  setCachedResult,
} from "../utils/offlineFallback";

interface CharacterMakerProps {
  onSkinReady?: (dataUrl: string) => void;
}

const PRESETS: SkinPalette[] = [
  {
    name: "Moss Explorer",
    skin: "#E3B994",
    hair: "#4A3122",
    eyes: "#3C8527",
    shirtPrimary: "#3D6B3B",
    shirtSecondary: "#2A4728",
    pants: "#3E4A59",
    shoes: "#2B221B",
    accent: "#52A535",
    hatStyle: "goggles",
    slimArms: false,
  },
  {
    name: "Redstone Engineer",
    skin: "#D69E76",
    hair: "#2A2524",
    eyes: "#C93B2B",
    shirtPrimary: "#434A52",
    shirtSecondary: "#8F2D24",
    pants: "#2C3138",
    shoes: "#1C1F22",
    accent: "#D9772B",
    hatStyle: "goggles",
    slimArms: true,
  },
  {
    name: "Golden Knight",
    skin: "#ECC8A6",
    hair: "#8C5828",
    eyes: "#2B6DA3",
    shirtPrimary: "#B6BEC6",
    shirtSecondary: "#828D97",
    pants: "#57606A",
    shoes: "#363D44",
    accent: "#E3B33B",
    hatStyle: "crown",
    slimArms: false,
  },
  {
    name: "Deep Dark Warden",
    skin: "#1B3B45",
    hair: "#12272E",
    eyes: "#4EE4DF",
    shirtPrimary: "#1D2A33",
    shirtSecondary: "#2B4A52",
    pants: "#162026",
    shoes: "#0F161A",
    accent: "#3AD1CC",
    hatStyle: "hood",
    slimArms: false,
  },
  {
    name: "Arctic Scout",
    skin: "#F0CBB0",
    hair: "#C7A37C",
    eyes: "#2A6B8F",
    shirtPrimary: "#D9E4EC",
    shirtSecondary: "#6E90A8",
    pants: "#394B59",
    shoes: "#4A3A2E",
    accent: "#49A8CC",
    hatStyle: "bandana",
    slimArms: true,
  },
];

function paintRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  shadeVariation = 0
) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);

  if (shadeVariation > 0) {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        const hash = Math.sin(px * 43.1 + py * 17.7) * 43758.5453;
        const n = hash - Math.floor(hash);
        if (n > 0.72) {
          ctx.fillStyle = `rgba(255,255,255,${shadeVariation})`;
          ctx.fillRect(px, py, 1, 1);
        } else if (n < 0.28) {
          ctx.fillStyle = `rgba(0,0,0,${shadeVariation})`;
          ctx.fillRect(px, py, 1, 1);
        }
      }
    }
  }
}

function drawStandardSkinCanvas(palette: SkinPalette, canvas: HTMLCanvasElement) {
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  ctx.clearRect(0, 0, 64, 64);

  // HEAD base (8x8x8)
  paintRect(ctx, 8, 0, 8, 8, palette.hair, 0.08); // top
  paintRect(ctx, 16, 0, 8, 8, palette.skin, 0.04); // bottom
  paintRect(ctx, 0, 8, 8, 8, palette.hair, 0.08); // right
  paintRect(ctx, 8, 8, 8, 8, palette.skin, 0.04); // front
  paintRect(ctx, 16, 8, 8, 8, palette.hair, 0.08); // left
  paintRect(ctx, 24, 8, 8, 8, palette.hair, 0.08); // back

  // Fringe hair on front face
  paintRect(ctx, 8, 8, 8, 2, palette.hair, 0.06);
  paintRect(ctx, 8, 10, 1, 2, palette.hair);
  paintRect(ctx, 15, 10, 1, 2, palette.hair);

  // Eyes (white sclera + colored iris)
  ctx.fillStyle = "#F5F7F5";
  ctx.fillRect(9, 12, 2, 1);
  ctx.fillRect(13, 12, 2, 1);
  ctx.fillStyle = palette.eyes;
  ctx.fillRect(10, 12, 1, 1);
  ctx.fillRect(13, 12, 1, 1);

  // Subtle mouth
  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.fillRect(11, 14, 2, 1);

  // HAT OVERLAY (40,0)
  if (palette.hatStyle === "helmet") {
    paintRect(ctx, 40, 0, 8, 8, palette.accent, 0.08);
    paintRect(ctx, 32, 8, 8, 4, palette.accent, 0.08);
    paintRect(ctx, 40, 8, 8, 3, palette.accent, 0.08);
    paintRect(ctx, 48, 8, 8, 4, palette.accent, 0.08);
    paintRect(ctx, 56, 8, 8, 5, palette.accent, 0.08);
  } else if (palette.hatStyle === "crown") {
    paintRect(ctx, 40, 8, 8, 1, palette.accent);
    ctx.fillStyle = palette.accent;
    ctx.fillRect(40, 7, 1, 1);
    ctx.fillRect(43, 6, 2, 2);
    ctx.fillRect(47, 7, 1, 1);
    paintRect(ctx, 32, 8, 8, 1, palette.accent);
    paintRect(ctx, 48, 8, 8, 1, palette.accent);
    paintRect(ctx, 56, 8, 8, 1, palette.accent);
  } else if (palette.hatStyle === "hood") {
    paintRect(ctx, 40, 0, 8, 8, palette.shirtSecondary, 0.08);
    paintRect(ctx, 32, 8, 8, 8, palette.shirtSecondary, 0.08);
    paintRect(ctx, 48, 8, 8, 8, palette.shirtSecondary, 0.08);
    paintRect(ctx, 56, 8, 8, 8, palette.shirtSecondary, 0.08);
    paintRect(ctx, 40, 8, 8, 1, palette.shirtSecondary);
  } else if (palette.hatStyle === "bandana") {
    paintRect(ctx, 32, 10, 8, 2, palette.accent, 0.05);
    paintRect(ctx, 40, 10, 8, 2, palette.accent, 0.05);
    paintRect(ctx, 48, 10, 8, 2, palette.accent, 0.05);
    paintRect(ctx, 56, 10, 8, 2, palette.accent, 0.05);
  } else if (palette.hatStyle === "goggles") {
    paintRect(ctx, 32, 9, 8, 1, "#2A2E33");
    paintRect(ctx, 40, 9, 8, 2, "#2A2E33");
    paintRect(ctx, 48, 9, 8, 1, "#2A2E33");
    paintRect(ctx, 56, 9, 8, 1, "#2A2E33");
    ctx.fillStyle = palette.accent;
    ctx.fillRect(41, 9, 2, 2);
    ctx.fillRect(45, 9, 2, 2);
  }

  // TORSO (8x12x4)
  paintRect(ctx, 20, 16, 8, 4, palette.shirtSecondary, 0.05);
  paintRect(ctx, 28, 16, 8, 4, palette.shirtSecondary, 0.05);
  paintRect(ctx, 16, 20, 4, 12, palette.shirtSecondary, 0.06);
  paintRect(ctx, 20, 20, 8, 12, palette.shirtPrimary, 0.07);
  paintRect(ctx, 28, 20, 4, 12, palette.shirtSecondary, 0.06);
  paintRect(ctx, 32, 20, 8, 12, palette.shirtPrimary, 0.07);

  // Trim / belt / emblem accent on torso
  paintRect(ctx, 20, 29, 8, 2, palette.shirtSecondary);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(23, 29, 2, 2);
  ctx.fillRect(23, 23, 2, 2);
  ctx.fillRect(22, 22, 4, 1);

  // ARMS (Right: 40,16; Left: 32,48)
  const armW = palette.slimArms ? 3 : 4;
  const paintArm = (ox: number, oy: number) => {
    paintRect(ctx, ox + 4, oy, armW, 4, palette.shirtPrimary, 0.06); // top
    paintRect(ctx, ox + 4 + armW, oy, armW, 4, palette.skin, 0.04); // hand bottom
    paintRect(ctx, ox, oy + 4, 4, 8, palette.shirtPrimary, 0.07);
    paintRect(ctx, ox, oy + 12, 4, 4, palette.skin, 0.04);
    paintRect(ctx, ox + 4, oy + 4, armW, 8, palette.shirtPrimary, 0.07);
    paintRect(ctx, ox + 4, oy + 12, armW, 4, palette.skin, 0.04);
    paintRect(ctx, ox + 4 + armW, oy + 4, 4, 8, palette.shirtSecondary, 0.06);
    paintRect(ctx, ox + 4 + armW, oy + 12, 4, 4, palette.skin, 0.04);
    paintRect(ctx, ox + 8 + armW, oy + 4, armW, 8, palette.shirtPrimary, 0.07);
    paintRect(ctx, ox + 8 + armW, oy + 12, armW, 4, palette.skin, 0.04);
    // Wrist accent cuff
    ctx.fillStyle = palette.accent;
    ctx.fillRect(ox, oy + 11, 12 + armW, 1);
  };
  paintArm(40, 16);
  paintArm(32, 48);

  // LEGS (Right: 0,16; Left: 16,48)
  const paintLeg = (ox: number, oy: number) => {
    paintRect(ctx, ox + 4, oy, 4, 4, palette.pants, 0.05);
    paintRect(ctx, ox + 8, oy, 4, 4, palette.shoes, 0.05);
    paintRect(ctx, ox, oy + 4, 16, 9, palette.pants, 0.07);
    paintRect(ctx, ox, oy + 13, 16, 3, palette.shoes, 0.06);
  };
  paintLeg(0, 16);
  paintLeg(16, 48);
}

// Helper to map exact box face UV coordinates from a 64x64 Minecraft skin texture
function applyBoxUVs(
  geo: THREE.BoxGeometry,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number
) {
  const uv = geo.attributes.uv;
  const setFace = (faceIndex: number, fx: number, fy: number, fw: number, fh: number) => {
    const x0 = fx / 64;
    const x1 = (fx + fw) / 64;
    const y0 = 1 - (fy + fh) / 64;
    const y1 = 1 - fy / 64;
    const base = faceIndex * 4;
    uv.setXY(base + 0, x0, y1);
    uv.setXY(base + 1, x1, y1);
    uv.setXY(base + 2, x0, y0);
    uv.setXY(base + 3, x1, y0);
  };

  // Three.js BoxGeometry face order: +x (right), -x (left), +y (top), -y (bottom), +z (front), -z (back)
  setFace(0, u, v + d, d, h); // right
  setFace(1, u + d + w, v + d, d, h); // left
  setFace(2, u + d, v, w, d); // top
  setFace(3, u + d + w, v, w, d); // bottom
  setFace(4, u + d, v + d, w, h); // front
  setFace(5, u + d + w + d, v + d, w, h); // back
  uv.needsUpdate = true;
}

export const CharacterMaker: React.FC<CharacterMakerProps> = ({ onSkinReady }) => {
  const [palette, setPalette] = useState<SkinPalette>(PRESETS[0]);
  const [aiPrompt, setAiPrompt] = useState("");
  const [aiLoading, setAiLoading] = useState(false);
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [autoSpin, setAutoSpin] = useState(true);

  const skinCanvasRef = useRef<HTMLCanvasElement>(null);
  const previewMountRef = useRef<HTMLDivElement>(null);
  const textureRef = useRef<THREE.CanvasTexture | null>(null);
  const characterRef = useRef<THREE.Group | null>(null);
  const autoSpinRef = useRef(autoSpin);

  useEffect(() => {
    autoSpinRef.current = autoSpin;
  }, [autoSpin]);

  // Repaint the 64x64 Minecraft skin canvas whenever palette changes
  useEffect(() => {
    const canvas = skinCanvasRef.current;
    if (!canvas) return;
    drawStandardSkinCanvas(palette, canvas);
    if (textureRef.current) {
      textureRef.current.needsUpdate = true;
    }
    onSkinReady?.(canvas.toDataURL("image/png"));
  }, [palette, onSkinReady]);

  // Mount Three.js live 3D Minecraft character preview once
  useEffect(() => {
    const container = previewMountRef.current;
    const skinCanvas = skinCanvasRef.current;
    if (!container || !skinCanvas) return;

    drawStandardSkinCanvas(palette, skinCanvas);

    const isSoftwareGl = (() => {
      try {
        const gl = document.createElement("canvas").getContext("webgl2");
        if (!gl) return true;
        const ext = gl.getExtension("WEBGL_debug_renderer_info");
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension("WEBGL_lose_context")?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x161a1e);

    const camera = new THREE.PerspectiveCamera(
      40,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      50
    );
    camera.position.set(0, 1.3, 4.4);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: !isSoftwareGl });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xeef6ff, 0x3b443c, 1.25);
    const key = new THREE.DirectionalLight(0xfff5e6, 1.5);
    key.position.set(4, 6, 5);
    const rim = new THREE.DirectionalLight(0x8ee271, 0.55);
    rim.position.set(-4, 3, -4);
    scene.add(hemi, key, rim);

    const tex = new THREE.CanvasTexture(skinCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    textureRef.current = tex;

    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.78,
      metalness: 0.04,
      transparent: true,
      alphaTest: 0.1,
    });

    const scale = 1 / 16;
    const character = new THREE.Group();
    characterRef.current = character;

    // Head
    const headGeo = new THREE.BoxGeometry(8 * scale, 8 * scale, 8 * scale);
    applyBoxUVs(headGeo, 0, 0, 8, 8, 8);
    const head = new THREE.Mesh(headGeo, mat);
    head.position.y = 28 * scale;
    character.add(head);

    // Hat overlay
    const hatGeo = new THREE.BoxGeometry(8.9 * scale, 8.9 * scale, 8.9 * scale);
    applyBoxUVs(hatGeo, 32, 0, 8, 8, 8);
    const hat = new THREE.Mesh(hatGeo, mat);
    hat.position.y = 28 * scale;
    character.add(hat);

    // Torso
    const bodyGeo = new THREE.BoxGeometry(8 * scale, 12 * scale, 4 * scale);
    applyBoxUVs(bodyGeo, 16, 16, 8, 12, 4);
    const body = new THREE.Mesh(bodyGeo, mat);
    body.position.y = 18 * scale;
    character.add(body);

    // Right Arm
    const rArmGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    applyBoxUVs(rArmGeo, 40, 16, 4, 12, 4);
    const rArm = new THREE.Mesh(rArmGeo, mat);
    rArm.position.set(-6 * scale, 18 * scale, 0);
    character.add(rArm);

    // Left Arm
    const lArmGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    applyBoxUVs(lArmGeo, 32, 48, 4, 12, 4);
    const lArm = new THREE.Mesh(lArmGeo, mat);
    lArm.position.set(6 * scale, 18 * scale, 0);
    character.add(lArm);

    // Right Leg
    const rLegGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    applyBoxUVs(rLegGeo, 0, 16, 4, 12, 4);
    const rLeg = new THREE.Mesh(rLegGeo, mat);
    rLeg.position.set(-2 * scale, 6 * scale, 0);
    character.add(rLeg);

    // Left Leg
    const lLegGeo = new THREE.BoxGeometry(4 * scale, 12 * scale, 4 * scale);
    applyBoxUVs(lLegGeo, 16, 48, 4, 12, 4);
    const lLeg = new THREE.Mesh(lLegGeo, mat);
    lLeg.position.set(2 * scale, 6 * scale, 0);
    character.add(lLeg);

    // Subtle ground pedestal
    const pedGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.08, 24);
    const pedMat = new THREE.MeshStandardMaterial({ color: 0x262c32, roughness: 0.7 });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.y = -0.04;
    scene.add(pedestal);
    scene.add(character);

    // Drag to spin character
    let dragging = false;
    let lastX = 0;
    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      character.rotation.y += (e.clientX - lastX) * 0.015;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };
    renderer.domElement.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);

    const onResize = () => {
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) frameId = window.setTimeout(poll, 5);
        else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;
      if (autoSpinRef.current && !dragging) {
        character.rotation.y += dt * 0.65;
      }
      rArm.rotation.x = Math.sin(t * 2.2) * 0.14;
      lArm.rotation.x = -Math.sin(t * 2.2) * 0.14;
      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onDown);
      [headGeo, hatGeo, bodyGeo, rArmGeo, lArmGeo, rLegGeo, lLegGeo, pedGeo].forEach((g) => g.dispose());
      mat.dispose();
      pedMat.dispose();
      tex.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleGenerateWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    const prompt = aiPrompt.trim();
    if (!prompt || aiLoading) return;

    setAiLoading(true);
    setError(null);
    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offline = offlineSkinDesign(prompt);
        setPalette({
          name: offline.name,
          skin: offline.skin,
          hair: offline.hair,
          eyes: offline.eyes,
          shirtPrimary: offline.shirtPrimary,
          shirtSecondary: offline.shirtSecondary,
          pants: offline.pants,
          shoes: offline.shoes,
          accent: offline.accent,
          hatStyle: offline.hatStyle,
          slimArms: offline.slimArms,
        });
        setAiSummary(offline.summary);
        return;
      }

      const res = await fetch("/api/skin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not design character skin.");

      const nextPalette: SkinPalette = {
        name: data.name,
        skin: data.skin,
        hair: data.hair,
        eyes: data.eyes,
        shirtPrimary: data.shirtPrimary,
        shirtSecondary: data.shirtSecondary,
        pants: data.pants,
        shoes: data.shoes,
        accent: data.accent,
        hatStyle: data.hatStyle,
        slimArms: Boolean(data.slimArms),
      };
      setCachedResult("skin", prompt, { ...nextPalette, summary: data.summary });
      setPalette(nextPalette);
      setAiSummary(data.summary);
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        const offline = offlineSkinDesign(prompt);
        setPalette({
          name: offline.name,
          skin: offline.skin,
          hair: offline.hair,
          eyes: offline.eyes,
          shirtPrimary: offline.shirtPrimary,
          shirtSecondary: offline.shirtSecondary,
          pants: offline.pants,
          shoes: offline.shoes,
          accent: offline.accent,
          hatStyle: offline.hatStyle,
          slimArms: offline.slimArms,
        });
        setAiSummary(offline.summary);
      } else {
        setError(err instanceof Error ? err.message : "Failed to generate skin design.");
      }
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadPng = () => {
    const canvas = skinCanvasRef.current;
    if (!canvas) return;
    const link = document.createElement("a");
    const slug = palette.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "character";
    link.download = `minecraft-skin-${slug}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };

  const colorFields: Array<{ key: keyof SkinPalette; label: string }> = [
    { key: "skin", label: "Skin Tone" },
    { key: "hair", label: "Hair" },
    { key: "eyes", label: "Eyes" },
    { key: "shirtPrimary", label: "Jacket / Top" },
    { key: "shirtSecondary", label: "Trim / Shade" },
    { key: "pants", label: "Legs" },
    { key: "shoes", label: "Boots" },
    { key: "accent", label: "Accessory / Glow" },
  ];

  return (
    <div className="h-full overflow-y-auto px-4 sm:px-6 lg:px-10 py-6">
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#5B655C] dark:text-[#8E9B94]">
              Standard 64×64 Java &amp; Bedrock UV format
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#141814] dark:text-[#F2F5F3]">
              Character Maker
            </h1>
            <p className="mt-1.5 text-sm text-[#535D54] dark:text-[#96A29B] max-w-2xl">
              Design a custom Minecraft character with Verity, preview it live in 3D, tweak every color, and export a ready-to-upload 64×64 PNG skin.
            </p>
          </div>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Skin (.png)
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Live 3D Character Preview */}
          <div className="lg:col-span-5 flex flex-col rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-[#161A1E] overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 text-xs text-[#CFD8D0]">
              <span className="font-display font-semibold text-white">{palette.name}</span>
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                className="inline-flex items-center gap-1.5 hover:text-white cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5" />
                {autoSpin ? "Pause Spin" : "Auto Spin"}
              </button>
            </div>
            <div ref={previewMountRef} className="flex-1 min-h-[360px] w-full cursor-grab active:cursor-grabbing" />
            <div className="px-4 py-3 border-t border-white/10 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <canvas
                  ref={skinCanvasRef}
                  width={64}
                  height={64}
                  className="w-12 h-12 rounded border border-white/15 bg-black/30 [image-rendering:pixelated]"
                />
                <div className="text-[11px] text-[#B4C0B7]">
                  <p className="font-medium text-white">64×64 Skin Texture</p>
                  <p>{palette.slimArms ? "Slim (3px arms)" : "Classic (4px arms)"}</p>
                </div>
              </div>
              <span className="text-[11px] text-[#8E9B94]">Drag to rotate</span>
            </div>
          </div>

          {/* Controls & AI Designer */}
          <div className="lg:col-span-7 space-y-5">
            <form
              onSubmit={handleGenerateWithAI}
              className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-3"
            >
              <label
                htmlFor="skin-prompt"
                className="block text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9]"
              >
                Ask Verity to design a skin
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="skin-prompt"
                  type="text"
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  placeholder="e.g. Emerald dragon knight with glowing eyes and gold crown..."
                  className="flex-1 rounded-lg border border-[#CED4CC] dark:border-[#2E353D] bg-[#F8FAF7] dark:bg-[#121518] px-3.5 py-2 text-sm text-[#171C17] dark:text-[#F0F4F1] placeholder:text-[#747E75] focus:border-[#3C8527] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={aiLoading || !aiPrompt.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-[#3C8527] text-white hover:bg-[#327120] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {aiLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Palette className="w-4 h-4" />}
                  Design
                </button>
              </div>
              {aiSummary && (
                <p className="text-xs text-[#4F5950] dark:text-[#A4B2A8]">{aiSummary}</p>
              )}
              {error && (
                <p className="text-xs text-[#B93030] dark:text-[#F49A9A]">{error}</p>
              )}
            </form>

            {/* Quick Presets */}
            <div className="rounded-xl border border-[#D4DAD2] dark:border-[#282F36] bg-white dark:bg-[#191D21] p-5 space-y-4">
              <div>
                <p className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2">
                  Quick Presets
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setPalette(preset);
                        setAiSummary(null);
                      }}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        palette.name === preset.name
                          ? "bg-[#3C8527] text-white"
                          : "bg-[#EFF2ED] dark:bg-[#23282E] text-[#353E36] dark:text-[#BCC6BF] hover:bg-[#E1E6DE] dark:hover:bg-[#2C333B]"
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Headgear & Arm Model */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2">
                    Headgear Overlay
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {(["none", "helmet", "crown", "hood", "bandana", "goggles"] as const).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setPalette((p) => ({ ...p, hatStyle: h }))}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize cursor-pointer ${
                          palette.hatStyle === h
                            ? "bg-[#3C8527] text-white"
                            : "bg-[#EFF2ED] dark:bg-[#23282E] text-[#353E36] dark:text-[#BCC6BF]"
                        }`}
                      >
                        {h}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <p className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2">
                    Arm Width
                  </p>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#EFF2ED] dark:bg-[#131619]">
                    <button
                      type="button"
                      onClick={() => setPalette((p) => ({ ...p, slimArms: false }))}
                      className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        !palette.slimArms
                          ? "bg-white dark:bg-[#242A30] text-[#141814] dark:text-[#F2F5F3]"
                          : "text-[#5C665D] dark:text-[#8E9A93]"
                      }`}
                    >
                      Classic (4px)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPalette((p) => ({ ...p, slimArms: true }))}
                      className={`py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                        palette.slimArms
                          ? "bg-white dark:bg-[#242A30] text-[#141814] dark:text-[#F2F5F3]"
                          : "text-[#5C665D] dark:text-[#8E9A93]"
                      }`}
                    >
                      Slim (3px)
                    </button>
                  </div>
                </div>
              </div>

              {/* Color Swatches */}
              <div>
                <p className="text-xs font-semibold text-[#4F5950] dark:text-[#A5B1A9] mb-2.5">
                  Customize Colors
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {colorFields.map((field) => (
                    <label
                      key={field.key}
                      className="flex items-center gap-2.5 p-2 rounded-lg border border-[#DCE1DA] dark:border-[#272E35] bg-[#F8FAF7] dark:bg-[#131619] cursor-pointer"
                    >
                      <input
                        type="color"
                        value={palette[field.key] as string}
                        onChange={(e) =>
                          setPalette((p) => ({ ...p, [field.key]: e.target.value }))
                        }
                        className="w-7 h-7 rounded border-0 bg-transparent cursor-pointer shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-[#1D221D] dark:text-[#E5EBE7] truncate">
                          {field.label}
                        </p>
                        <p className="text-[10px] font-mono text-[#646E65] dark:text-[#8B9790] uppercase">
                          {palette[field.key] as string}
                        </p>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
