import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import {
  ChevronDown,
  ChevronUp,
  Download,
  Hammer,
  Moon,
  Pickaxe,
  RotateCcw,
  Send,
  Sun,
  Sunrise,
} from "lucide-react";
import type { MinecraftEdition, VerityActionResult } from "../types";
import { isOfflineOrNetworkError, offlineVerityAction } from "../utils/offlineFallback";

interface PlaySandboxProps {
  edition: MinecraftEdition;
  version: string;
  onOpenDownloadStudio: () => void;
}

type BlockType =
  | "grass"
  | "dirt"
  | "stone"
  | "wood"
  | "planks"
  | "leaves"
  | "glass"
  | "lantern";

type TimeOfDay = "day" | "sunset" | "night";

const BLOCK_LIST: Array<{ id: BlockType; label: string; color: string }> = [
  { id: "grass", label: "Grass", color: "#52A535" },
  { id: "dirt", label: "Dirt", color: "#8B5E3C" },
  { id: "stone", label: "Stone", color: "#7E848A" },
  { id: "wood", label: "Oak Log", color: "#6B4F32" },
  { id: "planks", label: "Planks", color: "#BA8E56" },
  { id: "leaves", label: "Leaves", color: "#3D7A2E" },
  { id: "glass", label: "Glass", color: "#A8DCF0" },
  { id: "lantern", label: "Lantern", color: "#F6BE4F" },
];

const keyOf = (x: number, y: number, z: number) => `${x},${y},${z}`;

// Reusable module-scope math helpers (zero GC inside animation loop)
const _vec3 = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _pointer = new THREE.Vector2();

function createVoxelTexture(
  baseHex: string,
  accentHex: string,
  style: "noise" | "grass-top" | "grass-side" | "planks" | "log" | "glass" | "lantern" | "leaves"
): THREE.CanvasTexture {
  const size = 16;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);

  const hash = (x: number, y: number) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };

  if (style === "grass-side") {
    ctx.fillStyle = "#8B5E3C";
    ctx.fillRect(0, 4, size, size - 4);
    ctx.fillStyle = "#52A535";
    ctx.fillRect(0, 0, size, 4);
    for (let x = 0; x < size; x++) {
      const drip = Math.floor(hash(x, 2) * 3);
      ctx.fillStyle = x % 2 === 0 ? "#47932E" : "#5DB33F";
      ctx.fillRect(x, 3, 1, 1 + drip);
    }
    for (let y = 5; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = hash(x, y);
        if (v > 0.72) {
          ctx.fillStyle = "#764D2F";
          ctx.fillRect(x, y, 1, 1);
        } else if (v < 0.2) {
          ctx.fillStyle = "#9C6D49";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  } else if (style === "planks") {
    for (let y = 0; y < size; y++) {
      const seam = y % 4 === 0;
      ctx.fillStyle = seam ? "#8C6639" : y % 2 === 0 ? baseHex : accentHex;
      ctx.fillRect(0, y, size, 1);
    }
    ctx.fillStyle = "#8C6639";
    ctx.fillRect(7, 0, 1, 4);
    ctx.fillRect(13, 4, 1, 4);
    ctx.fillRect(4, 8, 1, 4);
    ctx.fillRect(11, 12, 1, 4);
  } else if (style === "log") {
    for (let x = 0; x < size; x++) {
      ctx.fillStyle = x % 3 === 0 ? accentHex : baseHex;
      ctx.fillRect(x, 0, 1, size);
      for (let y = 0; y < size; y++) {
        if (hash(x, y) > 0.8) {
          ctx.fillStyle = "#4D3721";
          ctx.fillRect(x, y, 1, 2);
        }
      }
    }
  } else if (style === "glass") {
    ctx.fillStyle = "#C9ECFA";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#73B8D4";
    ctx.fillRect(0, 0, size, 1);
    ctx.fillRect(0, size - 1, size, 1);
    ctx.fillRect(0, 0, 1, size);
    ctx.fillRect(size - 1, 0, 1, size);
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(2, 2, 4, 1);
    ctx.fillRect(2, 3, 1, 3);
    ctx.fillRect(11, 10, 2, 1);
  } else if (style === "lantern") {
    ctx.fillStyle = "#3E342A";
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = "#F6BE4F";
    ctx.fillRect(2, 2, size - 4, size - 4);
    ctx.fillStyle = "#FFE89A";
    ctx.fillRect(4, 4, size - 8, size - 8);
    ctx.fillStyle = "#5B4A37";
    ctx.fillRect(0, 7, size, 1);
    ctx.fillRect(7, 0, 1, size);
  } else if (style === "leaves") {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = hash(x, y);
        ctx.fillStyle = v > 0.65 ? accentHex : v < 0.25 ? "#2B5B20" : baseHex;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  } else {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const v = hash(x, y);
        if (v > 0.72) {
          ctx.fillStyle = accentHex;
          ctx.fillRect(x, y, 1, 1);
        } else if (v < 0.18) {
          ctx.fillStyle = "rgba(0,0,0,0.12)";
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
}

function buildVerityGroup(): THREE.Group {
  const group = new THREE.Group();

  // Primary silhouette: basalt rounded-feel voxel core
  const bodyGeo = new THREE.BoxGeometry(0.62, 0.62, 0.62);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x262d34,
    roughness: 0.45,
    metalness: 0.25,
  });
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.position.y = 0.55;
  body.castShadow = true;
  group.add(body);

  // Crown plate (grass-emerald top cap)
  const capGeo = new THREE.BoxGeometry(0.68, 0.14, 0.68);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x52a535,
    roughness: 0.35,
    metalness: 0.1,
    emissive: 0x1b4012,
    emissiveIntensity: 0.45,
  });
  const cap = new THREE.Mesh(capGeo, capMat);
  cap.position.y = 0.9;
  cap.castShadow = true;
  group.add(cap);

  // Visor band
  const visorGeo = new THREE.BoxGeometry(0.54, 0.18, 0.08);
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x101418,
    roughness: 0.18,
    metalness: 0.6,
  });
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.58, 0.31);
  group.add(visor);

  // Glowing emerald eyes
  const eyeGeo = new THREE.BoxGeometry(0.11, 0.09, 0.04);
  const eyeMat = new THREE.MeshStandardMaterial({
    color: 0x8ef56e,
    emissive: 0x52a535,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.13, 0.58, 0.355);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  rightEye.position.set(0.13, 0.58, 0.355);
  group.add(leftEye, rightEye);

  // Side wing fins
  const wingGeo = new THREE.BoxGeometry(0.12, 0.32, 0.42);
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0x455059,
    roughness: 0.65,
    metalness: 0.15,
  });
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.set(-0.42, 0.58, -0.05);
  leftWing.rotation.z = 0.22;
  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  rightWing.position.set(0.42, 0.58, -0.05);
  rightWing.rotation.z = -0.22;
  group.add(leftWing, rightWing);

  // Floating lantern thruster orb beneath
  const orbGeo = new THREE.BoxGeometry(0.28, 0.16, 0.28);
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xf6be4f,
    emissive: 0xe39d24,
    emissiveIntensity: 1.1,
    roughness: 0.25,
  });
  const orb = new THREE.Mesh(orbGeo, orbMat);
  orb.position.y = 0.14;
  group.add(orb);

  return group;
}

export const PlaySandbox: React.FC<PlaySandboxProps> = ({
  edition,
  version,
  onOpenDownloadStudio,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [selectedBlock, setSelectedBlock] = useState<BlockType>("planks");
  const [actionMode, setActionMode] = useState<"place" | "break">("place");
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("day");
  const [dockOpen, setDockOpen] = useState(true);
  const [blockCount, setBlockCount] = useState(0);

  const [verityInput, setVerityInput] = useState("");
  const [verityReply, setVerityReply] = useState<string>(
    "Hi! I'm Verity. Walk with WASD, drag to look, click to place or break blocks, or ask me to build a shelter, tower, bridge, or farm right here!"
  );
  const [verityLoading, setVerityLoading] = useState(false);

  // Mutable refs for WebGL loop so React state changes never rebuild the canvas
  const selectedBlockRef = useRef<BlockType>(selectedBlock);
  const actionModeRef = useRef<"place" | "break">(actionMode);
  const timeOfDayRef = useRef<TimeOfDay>(timeOfDay);
  const versionRef = useRef<string>(version);
  const worldApiRef = useRef<{
    applyBuild: (action: VerityActionResult["buildAction"]) => void;
    resetWorld: () => void;
    exportWorld: () => void;
    setTime: (t: TimeOfDay) => void;
  } | null>(null);

  useEffect(() => {
    selectedBlockRef.current = selectedBlock;
  }, [selectedBlock]);

  useEffect(() => {
    actionModeRef.current = actionMode;
  }, [actionMode]);

  useEffect(() => {
    timeOfDayRef.current = timeOfDay;
    worldApiRef.current?.setTime(timeOfDay);
  }, [timeOfDay]);

  useEffect(() => {
    versionRef.current = version;
  }, [version]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") {
        return;
      }
      const num = parseInt(e.key, 10);
      if (num >= 1 && num <= BLOCK_LIST.length) {
        setSelectedBlock(BLOCK_LIST[num - 1].id);
      } else if (e.key.toLowerCase() === "b") {
        setActionMode((m) => (m === "place" ? "break" : "place"));
      } else if (e.key.toLowerCase() === "h") {
        setDockOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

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
    scene.background = new THREE.Color(0x9ac8eb);
    scene.fog = new THREE.Fog(0x9ac8eb, 18, 52);

    const camera = new THREE.PerspectiveCamera(
      68,
      Math.max(container.clientWidth, 1) / Math.max(container.clientHeight, 1),
      0.1,
      100
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: "high-performance",
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;
    pmremGenerator.dispose();

    // Lighting rig (warm sun key + cool sky/ground hemisphere fill)
    const hemiLight = new THREE.HemisphereLight(0xcfe9ff, 0x5c6e46, 0.9);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.85);
    sunLight.position.set(16, 26, 12);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.left = -22;
    sunLight.shadow.camera.right = 22;
    sunLight.shadow.camera.top = 22;
    sunLight.shadow.camera.bottom = -22;
    sunLight.shadow.bias = -0.0005;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    // Procedural voxel textures & materials
    const texGrassTop = createVoxelTexture("#52A535", "#47932E", "grass-top");
    const texGrassSide = createVoxelTexture("#8B5E3C", "#52A535", "grass-side");
    const texDirt = createVoxelTexture("#8B5E3C", "#744D2F", "noise");
    const texStone = createVoxelTexture("#7F858B", "#666C72", "noise");
    const texWood = createVoxelTexture("#6B4F32", "#513A22", "log");
    const texPlanks = createVoxelTexture("#BA8E56", "#AA7F4A", "planks");
    const texLeaves = createVoxelTexture("#3D7A2E", "#4E963B", "leaves");
    const texGlass = createVoxelTexture("#B8E3F5", "#8AC9E3", "glass");
    const texLantern = createVoxelTexture("#F6BE4F", "#FFE58D", "lantern");

    const allTextures = [
      texGrassTop,
      texGrassSide,
      texDirt,
      texStone,
      texWood,
      texPlanks,
      texLeaves,
      texGlass,
      texLantern,
    ];

    const materials: Record<BlockType, THREE.Material | THREE.Material[]> = {
      grass: [
        new THREE.MeshStandardMaterial({ map: texGrassSide, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ map: texGrassSide, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ map: texGrassTop, roughness: 0.85 }),
        new THREE.MeshStandardMaterial({ map: texDirt, roughness: 0.95 }),
        new THREE.MeshStandardMaterial({ map: texGrassSide, roughness: 0.9 }),
        new THREE.MeshStandardMaterial({ map: texGrassSide, roughness: 0.9 }),
      ],
      dirt: new THREE.MeshStandardMaterial({ map: texDirt, roughness: 0.95 }),
      stone: new THREE.MeshStandardMaterial({ map: texStone, roughness: 0.82 }),
      wood: new THREE.MeshStandardMaterial({ map: texWood, roughness: 0.88 }),
      planks: new THREE.MeshStandardMaterial({ map: texPlanks, roughness: 0.78 }),
      leaves: new THREE.MeshStandardMaterial({ map: texLeaves, roughness: 0.86 }),
      glass: new THREE.MeshStandardMaterial({
        map: texGlass,
        transparent: true,
        opacity: 0.62,
        roughness: 0.12,
        metalness: 0.1,
        depthWrite: false,
      }),
      lantern: new THREE.MeshStandardMaterial({
        map: texLantern,
        emissive: 0xffb338,
        emissiveIntensity: 0.95,
        roughness: 0.35,
      }),
    };

    const blockGeo = new THREE.BoxGeometry(1, 1, 1);

    // Distant terrain apron so outdoor horizon never terminates in empty void
    const apronGeo = new THREE.PlaneGeometry(160, 160);
    const apronMat = new THREE.MeshStandardMaterial({ color: 0x456b38, roughness: 0.98 });
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.rotation.x = -Math.PI / 2;
    apron.position.y = -0.51;
    apron.receiveShadow = true;
    scene.add(apron);

    // Voxel storage
    const voxels = new Map<string, { type: BlockType; mesh: THREE.Mesh }>();
    const voxelMeshes: THREE.Mesh[] = [];
    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    const syncCount = () => setBlockCount(voxels.size);

    const addVoxel = (x: number, y: number, z: number, type: BlockType) => {
      const k = keyOf(x, y, z);
      if (voxels.has(k)) {
        removeVoxel(x, y, z);
      }
      const mesh = new THREE.Mesh(blockGeo, materials[type]);
      mesh.position.set(x, y, z);
      mesh.castShadow = type !== "glass";
      mesh.receiveShadow = true;
      mesh.userData = { vx: x, vy: y, vz: z };
      worldGroup.add(mesh);
      voxels.set(k, { type, mesh });
      voxelMeshes.push(mesh);
    };

    const removeVoxel = (x: number, y: number, z: number) => {
      const k = keyOf(x, y, z);
      const entry = voxels.get(k);
      if (!entry) return;
      worldGroup.remove(entry.mesh);
      const idx = voxelMeshes.indexOf(entry.mesh);
      if (idx !== -1) voxelMeshes.splice(idx, 1);
      voxels.delete(k);
    };

    const buildTreeAt = (tx: number, ty: number, tz: number) => {
      for (let i = 0; i < 4; i++) addVoxel(tx, ty + i, tz, "wood");
      for (let dx = -2; dx <= 2; dx++) {
        for (let dz = -2; dz <= 2; dz++) {
          for (let dy = 3; dy <= 4; dy++) {
            if (Math.abs(dx) === 2 && Math.abs(dz) === 2 && dy === 4) continue;
            if (dx === 0 && dz === 0 && dy === 3) continue;
            addVoxel(tx + dx, ty + dy, tz + dz, "leaves");
          }
        }
      }
      addVoxel(tx, ty + 5, tz, "leaves");
      addVoxel(tx + 1, ty + 5, tz, "leaves");
      addVoxel(tx - 1, ty + 5, tz, "leaves");
      addVoxel(tx, ty + 5, tz + 1, "leaves");
      addVoxel(tx, ty + 5, tz - 1, "leaves");
    };

    const populateInitialWorld = () => {
      for (const [, entry] of voxels) {
        worldGroup.remove(entry.mesh);
      }
      voxels.clear();
      voxelMeshes.length = 0;

      const radius = 9;
      for (let x = -radius; x <= radius; x++) {
        for (let z = -radius; z <= radius; z++) {
          addVoxel(x, 0, z, "grass");
          // Gentle hillside corner
          if (x >= 5 && z <= -4) addVoxel(x, 1, z, "grass");
          if (x >= 7 && z <= -6) addVoxel(x, 2, z, "grass");
          if (x <= -6 && z <= -5) addVoxel(x, 1, z, "stone");
        }
      }

      // Starter stone & lantern path
      for (let z = 3; z <= 6; z++) addVoxel(0, 0, z, "stone");
      addVoxel(-2, 1, 2, "lantern");
      addVoxel(2, 1, 2, "lantern");

      // Cozy starter oak trees
      buildTreeAt(-5, 1, -2);
      buildTreeAt(6, 2, -6);
      buildTreeAt(4, 1, 5);

      syncCount();
    };

    populateInitialWorld();

    // Verity 3D AI companion
    const verity = buildVerityGroup();
    const verityPos = new THREE.Vector3(2.2, 2.3, -1.5);
    const verityTarget = new THREE.Vector3(2.2, 2.3, -1.5);
    verity.position.copy(verityPos);
    scene.add(verity);

    // Block target wireframe highlight
    const highlightGeo = new THREE.BoxGeometry(1.03, 1.03, 1.03);
    const highlightEdges = new THREE.EdgesGeometry(highlightGeo);
    const highlightMat = new THREE.LineBasicMaterial({ color: 0x111511 });
    const highlightBox = new THREE.LineSegments(highlightEdges, highlightMat);
    highlightBox.visible = false;
    scene.add(highlightBox);

    // Player camera state
    const playerPos = new THREE.Vector3(0, 2.8, 7.5);
    let yaw = 0;
    let pitch = -0.18;
    let velY = 0;
    let onGround = true;

    camera.rotation.order = "YXZ";
    camera.position.copy(playerPos);
    camera.rotation.set(pitch, yaw, 0);

    const setTime = (t: TimeOfDay) => {
      if (t === "day") {
        scene.background = new THREE.Color(0x9ac8eb);
        (scene.fog as THREE.Fog).color.set(0x9ac8eb);
        sunLight.color.set(0xfff1d6);
        sunLight.intensity = 1.85;
        sunLight.position.set(16, 26, 12);
        hemiLight.color.set(0xcfe9ff);
        hemiLight.groundColor.set(0x5c6e46);
        hemiLight.intensity = 0.9;
      } else if (t === "sunset") {
        scene.background = new THREE.Color(0xe69a6a);
        (scene.fog as THREE.Fog).color.set(0xe69a6a);
        sunLight.color.set(0xffaa63);
        sunLight.intensity = 1.45;
        sunLight.position.set(-22, 9, -8);
        hemiLight.color.set(0xffcfa3);
        hemiLight.groundColor.set(0x4c3d35);
        hemiLight.intensity = 0.72;
      } else {
        scene.background = new THREE.Color(0x161d2e);
        (scene.fog as THREE.Fog).color.set(0x161d2e);
        sunLight.color.set(0x88a8e8);
        sunLight.intensity = 0.52;
        sunLight.position.set(-10, 22, -12);
        hemiLight.color.set(0x3a4d70);
        hemiLight.groundColor.set(0x1b221c);
        hemiLight.intensity = 0.45;
      }
    };

    setTime(timeOfDayRef.current);

    // Expose Verity build API to React
    const applyBuild = (action: VerityActionResult["buildAction"]) => {
      const bx = Math.round(playerPos.x - Math.sin(yaw) * 4.5);
      const bz = Math.round(playerPos.z - Math.cos(yaw) * 4.5);
      const clampedX = THREE.MathUtils.clamp(bx, -6, 6);
      const clampedZ = THREE.MathUtils.clamp(bz, -6, 6);

      verityTarget.set(clampedX, 3.8, clampedZ);

      if (action === "shelter") {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            addVoxel(clampedX + dx, 0, clampedZ + dz, "stone");
            const isEdge = Math.abs(dx) === 2 || Math.abs(dz) === 2;
            const isDoor = dx === 0 && dz === 2;
            const isCorner = Math.abs(dx) === 2 && Math.abs(dz) === 2;
            if (isEdge && !isDoor) {
              addVoxel(clampedX + dx, 1, clampedZ + dz, isCorner ? "wood" : "planks");
              addVoxel(
                clampedX + dx,
                2,
                clampedZ + dz,
                isCorner ? "wood" : dx === 0 || dz === 0 ? "glass" : "planks"
              );
              addVoxel(clampedX + dx, 3, clampedZ + dz, "wood");
            }
            addVoxel(clampedX + dx, 4, clampedZ + dz, "planks");
          }
        }
        addVoxel(clampedX, 1, clampedZ, "lantern");
      } else if (action === "tower") {
        for (let y = 1; y <= 6; y++) {
          for (let dx = -1; dx <= 1; dx++) {
            for (let dz = -1; dz <= 1; dz++) {
              if (dx === 0 && dz === 0 && y < 6) continue;
              if (y === 1 && dx === 0 && dz === 1) continue;
              addVoxel(clampedX + dx, y, clampedZ + dz, y === 6 ? "planks" : "stone");
            }
          }
        }
        addVoxel(clampedX, 7, clampedZ, "lantern");
      } else if (action === "bridge") {
        for (let i = -3; i <= 3; i++) {
          addVoxel(clampedX + i, 1, clampedZ, "planks");
          addVoxel(clampedX + i, 1, clampedZ + 1, "planks");
          if (i % 3 === 0) {
            addVoxel(clampedX + i, 2, clampedZ - 1, "lantern");
          }
        }
      } else if (action === "farm_plot") {
        for (let dx = -2; dx <= 2; dx++) {
          for (let dz = -2; dz <= 2; dz++) {
            if (dx === 0 && dz === 0) {
              addVoxel(clampedX, 0, clampedZ, "glass");
            } else {
              addVoxel(clampedX + dx, 0, clampedZ + dz, "dirt");
            }
            if (Math.abs(dx) === 2 || Math.abs(dz) === 2) {
              if (!(dx === 0 && dz === 2)) addVoxel(clampedX + dx, 1, clampedZ + dz, "planks");
            }
          }
        }
        addVoxel(clampedX - 2, 2, clampedZ - 2, "lantern");
        addVoxel(clampedX + 2, 2, clampedZ - 2, "lantern");
      } else if (action === "torch_ring") {
        const ring = [
          [-2, 0],
          [2, 0],
          [0, -2],
          [0, 2],
        ];
        for (const [rx, rz] of ring) {
          addVoxel(clampedX + rx, 1, clampedZ + rz, "lantern");
        }
      } else if (action === "tree") {
        buildTreeAt(clampedX, 1, clampedZ);
      }

      syncCount();
    };

    const exportWorld = () => {
      const blocks = Array.from(voxels.entries()).map(([k, v]) => {
        const [x, y, z] = k.split(",").map(Number);
        return { x, y, z, type: v.type };
      });
      const blob = new Blob(
        [JSON.stringify({ app: "Minecraft Mojang AI", edition, version: versionRef.current, blocks }, null, 2)],
        {
          type: "application/json",
        }
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mojang-ai-voxel-world.json";
      a.click();
      URL.revokeObjectURL(url);
    };

    worldApiRef.current = {
      applyBuild,
      resetWorld: populateInitialWorld,
      exportWorld,
      setTime,
    };

    // Input handling
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "TEXTAREA") return;
      keys.add(e.code);
      if (e.code === "Space" && onGround) {
        velY = 7.4;
        onGround = false;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    const raycaster = new THREE.Raycaster();
    raycaster.far = 14;

    let isDragging = false;
    let didDrag = false;
    let lastX = 0;
    let lastY = 0;

    const updatePointer = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      _pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      isDragging = true;
      didDrag = false;
      lastX = e.clientX;
      lastY = e.clientY;
    };

    const onPointerMove = (e: PointerEvent) => {
      updatePointer(e);
      if (isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        if (Math.abs(dx) + Math.abs(dy) > 2) didDrag = true;
        lastX = e.clientX;
        lastY = e.clientY;
        yaw -= dx * 0.0055;
        pitch = THREE.MathUtils.clamp(pitch - dy * 0.0055, -1.25, 1.25);
        camera.rotation.set(pitch, yaw, 0);
      }

      // Highlight hovered block face
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(voxelMeshes, false);
      if (hits.length > 0) {
        const hit = hits[0];
        highlightBox.visible = true;
        highlightBox.position.copy(hit.object.position);
      } else {
        highlightBox.visible = false;
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      isDragging = false;
      if (didDrag) return;

      updatePointer(e);
      raycaster.setFromCamera(_pointer, camera);
      const hits = raycaster.intersectObjects(voxelMeshes, false);
      if (hits.length === 0) return;
      const hit = hits[0];
      const { vx, vy, vz } = hit.object.userData as { vx: number; vy: number; vz: number };
      const shouldBreak = e.button === 2 || e.shiftKey || actionModeRef.current === "break";

      if (shouldBreak) {
        if (vy >= 0) {
          removeVoxel(vx, vy, vz);
          syncCount();
        }
      } else if (hit.face) {
        const nx = vx + Math.round(hit.face.normal.x);
        const ny = vy + Math.round(hit.face.normal.y);
        const nz = vz + Math.round(hit.face.normal.z);
        if (ny >= 0 && ny <= 14) {
          addVoxel(nx, ny, nz, selectedBlockRef.current);
          syncCount();
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => e.preventDefault();

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    renderer.domElement.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    renderer.domElement.addEventListener("contextmenu", onContextMenu);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(container.clientWidth, 1);
      const h = Math.max(container.clientHeight, 1);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    // Continuous game loop (software-WebGL paced via afterDraw)
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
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
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.elapsedTime;

      // Movement along camera XZ plane
      _forward.set(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
      _right.crossVectors(_forward, _up).normalize();

      const speed = 6.2;
      _vec3.set(0, 0, 0);
      if (keys.has("KeyW") || keys.has("ArrowUp")) _vec3.add(_forward);
      if (keys.has("KeyS") || keys.has("ArrowDown")) _vec3.sub(_forward);
      if (keys.has("KeyD") || keys.has("ArrowRight")) _vec3.add(_right);
      if (keys.has("KeyA") || keys.has("ArrowLeft")) _vec3.sub(_right);

      if (_vec3.lengthSq() > 0) {
        _vec3.normalize().multiplyScalar(speed * dt);
        playerPos.x = THREE.MathUtils.clamp(playerPos.x + _vec3.x, -12, 12);
        playerPos.z = THREE.MathUtils.clamp(playerPos.z + _vec3.z, -12, 12);
      }

      // Gravity and simple ground floor check
      velY -= 20 * dt;
      playerPos.y += velY * dt;
      const floorY = 2.6;
      if (playerPos.y <= floorY) {
        playerPos.y = floorY;
        velY = 0;
        onGround = true;
      }

      camera.position.copy(playerPos);

      // Verity gently follows player or hovers over recent build target
      const followDist = 3.2;
      if (verityPos.distanceTo(playerPos) > 8) {
        verityTarget.set(
          playerPos.x - Math.sin(yaw) * followDist + 1.4,
          playerPos.y + 0.5,
          playerPos.z - Math.cos(yaw) * followDist
        );
      }
      verityPos.x = THREE.MathUtils.damp(verityPos.x, verityTarget.x, 3.0, dt);
      verityPos.y = THREE.MathUtils.damp(verityPos.y, verityTarget.y + Math.sin(elapsed * 2.2) * 0.18, 4.0, dt);
      verityPos.z = THREE.MathUtils.damp(verityPos.z, verityTarget.z, 3.0, dt);
      verity.position.copy(verityPos);
      verity.lookAt(playerPos.x, verityPos.y, playerPos.z);

      renderer.render(scene, camera);
      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", onResize);
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      renderer.domElement.removeEventListener("pointermove", onPointerMove);
      renderer.domElement.removeEventListener("contextmenu", onContextMenu);
      blockGeo.dispose();
      apronGeo.dispose();
      apronMat.dispose();
      highlightGeo.dispose();
      highlightEdges.dispose();
      highlightMat.dispose();
      allTextures.forEach((t) => t.dispose());
      Object.values(materials).forEach((m) => {
        if (Array.isArray(m)) m.forEach((mat) => mat.dispose());
        else m.dispose();
      });
      envTexture.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      worldApiRef.current = null;
    };
  }, [edition]);

  const handleAskVerity = async (e?: React.FormEvent, customText?: string) => {
    e?.preventDefault();
    const message = (customText ?? verityInput).trim();
    if (!message || verityLoading) return;
    setVerityInput("");
    setVerityLoading(true);

    try {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        const offline = offlineVerityAction(message, edition);
        setVerityReply(offline.reply);
        if (offline.buildAction !== "none") {
          worldApiRef.current?.applyBuild(offline.buildAction);
        }
        if (offline.timeOfDay !== "keep") {
          setTimeOfDay(offline.timeOfDay);
        }
        return;
      }

      const res = await fetch("/api/verity-action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message,
          edition,
          version,
          worldSummary: `${blockCount} blocks in world, time is ${timeOfDay}, player holding ${selectedBlock}`,
        }),
      });
      const data = (await res.json()) as VerityActionResult & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || "Verity could not respond right now.");
      }

      setVerityReply(data.reply);
      if (data.buildAction && data.buildAction !== "none") {
        worldApiRef.current?.applyBuild(data.buildAction);
      }
      if (data.timeOfDay && data.timeOfDay !== "keep") {
        setTimeOfDay(data.timeOfDay);
      }
    } catch (err) {
      if (isOfflineOrNetworkError(err)) {
        const offline = offlineVerityAction(message, edition);
        setVerityReply(offline.reply);
        if (offline.buildAction !== "none") {
          worldApiRef.current?.applyBuild(offline.buildAction);
        }
        if (offline.timeOfDay !== "keep") {
          setTimeOfDay(offline.timeOfDay);
        }
      } else {
        setVerityReply(err instanceof Error ? err.message : "Could not reach Verity right now.");
      }
    } finally {
      setVerityLoading(false);
    }
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#161D2E]">
      {/* Isolated WebGL mount container */}
      <div ref={mountRef} className="w-full h-full cursor-crosshair" />

      {/* Minimal top-left title & block count (solid translucent surface, no backdrop-blur over WebGL) */}
      <div className="pointer-events-none fixed lg:absolute top-3 left-3 z-10 rounded-lg bg-[#14181B]/85 border border-white/10 px-3.5 py-2 text-[#EEF3EE]">
        <p className="font-display text-sm font-semibold leading-tight">Playable Voxel Sandbox</p>
        <p className="text-[11px] text-[#B8C4BC] tabular-nums mt-0.5">
          {blockCount} blocks · WASD move · Drag look · Click {actionMode}
        </p>
      </div>

      {/* Verity quick reply bubble tucked neatly top-right */}
      <div className="fixed lg:absolute top-3 right-3 z-10 max-w-xs rounded-xl bg-[#14181B]/90 border border-[#52A535]/40 p-3 text-xs text-[#E8F0E9] shadow-lg">
        <div className="flex items-center justify-between gap-3 mb-1">
          <span className="font-display font-semibold text-[#85E068]">Verity</span>
          <button
            type="button"
            onClick={onOpenDownloadStudio}
            className="inline-flex items-center gap-1 text-[11px] text-[#C8D4CA] hover:text-white cursor-pointer"
          >
            <Download className="w-3 h-3" />
            Installer
          </button>
        </div>
        <p className="leading-relaxed text-[12px] text-[#DFE7E0]">
          {verityLoading ? "Thinking and preparing blocks..." : verityReply}
        </p>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Viewport Occlusion) */}
      <div className="fixed lg:absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center max-w-[min(940px,95vw)] w-full px-2">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg rounded-b-sm bg-[#14181B]/90 border border-white/15 text-[11px] font-medium text-[#D8E1D9] hover:text-white cursor-pointer"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? "Hide Controls" : "Show Controls"}
        </button>

        {dockOpen && (
          <div className="w-full rounded-xl bg-[#14181B]/92 border border-white/12 p-3 space-y-2.5 shadow-2xl">
            {/* Row 1: Hotbar + action mode + time + reset */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 overflow-x-auto">
                {BLOCK_LIST.map((blk, i) => {
                  const active = selectedBlock === blk.id;
                  return (
                    <button
                      key={blk.id}
                      type="button"
                      onClick={() => {
                        setSelectedBlock(blk.id);
                        setActionMode("place");
                      }}
                      title={`${i + 1}: ${blk.label}`}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "bg-[#3C8527] text-white"
                          : "bg-[#22282E] text-[#CBD4CC] hover:bg-[#2C333B]"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-xs border border-black/30 shrink-0"
                        style={{ backgroundColor: blk.color }}
                      />
                      <span className="hidden sm:inline">{blk.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setActionMode((m) => (m === "place" ? "break" : "place"))}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#22282E] hover:bg-[#2C333B] text-xs font-medium text-[#EEF3EE] cursor-pointer"
                >
                  {actionMode === "place" ? <Hammer className="w-3.5 h-3.5" /> : <Pickaxe className="w-3.5 h-3.5" />}
                  {actionMode === "place" ? "Place" : "Break"}
                </button>

                <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-[#22282E]">
                  <button
                    type="button"
                    aria-label="Daytime"
                    onClick={() => setTimeOfDay("day")}
                    className={`p-1.5 rounded-md cursor-pointer ${timeOfDay === "day" ? "bg-[#3C8527] text-white" : "text-[#A7B3AB]"}`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Sunset"
                    onClick={() => setTimeOfDay("sunset")}
                    className={`p-1.5 rounded-md cursor-pointer ${timeOfDay === "sunset" ? "bg-[#3C8527] text-white" : "text-[#A7B3AB]"}`}
                  >
                    <Sunrise className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    aria-label="Nighttime"
                    onClick={() => setTimeOfDay("night")}
                    className={`p-1.5 rounded-md cursor-pointer ${timeOfDay === "night" ? "bg-[#3C8527] text-white" : "text-[#A7B3AB]"}`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => worldApiRef.current?.resetWorld()}
                  aria-label="Reset sandbox world"
                  title="Reset world"
                  className="p-1.5 rounded-lg bg-[#22282E] hover:bg-[#2C333B] text-[#CBD4CC] cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => worldApiRef.current?.exportWorld()}
                  aria-label="Export world JSON"
                  title="Export world"
                  className="p-1.5 rounded-lg bg-[#22282E] hover:bg-[#2C333B] text-[#CBD4CC] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Row 2: Ask Verity in-game command / tip bar */}
            <form onSubmit={handleAskVerity} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
              <div className="flex items-center gap-1 overflow-x-auto sm:overflow-visible shrink-0">
                {[
                  { label: "Build Shelter", cmd: "Build me a cozy wooden shelter nearby" },
                  { label: "Build Tower", cmd: "Build a stone lookout tower" },
                  { label: "Tree", cmd: "Grow an oak tree nearby" },
                ].map((q) => (
                  <button
                    key={q.label}
                    type="button"
                    disabled={verityLoading}
                    onClick={() => void handleAskVerity(undefined, q.cmd)}
                    className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#1F2721] border border-[#3C8527]/40 text-[#9CE384] hover:bg-[#2A382C] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {q.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={verityInput}
                onChange={(e) => setVerityInput(e.target.value)}
                placeholder="Ask Verity for a tip or tell her what to build..."
                className="flex-1 min-w-[180px] rounded-lg bg-[#0F1215] border border-white/15 px-3 py-1.5 text-xs text-[#F0F4F1] placeholder:text-[#7D8A82] focus:border-[#52A535] focus:outline-none"
              />
              <button
                type="submit"
                disabled={verityLoading || !verityInput.trim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#3C8527] text-white text-xs font-medium hover:bg-[#327120] disabled:opacity-45 shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Ask
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
