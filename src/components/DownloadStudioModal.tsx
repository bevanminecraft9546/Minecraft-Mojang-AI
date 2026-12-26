import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  Folder,
  Laptop,
  Monitor,
  ShieldCheck,
  Smartphone,
  Terminal,
  User,
  X,
} from "lucide-react";

type PlatformId = "windows" | "mac" | "linux" | "chromebook" | "android" | "iphone";
type ModalStage = "select_device" | "bootstrap" | "wizard";
type WizardStep = 1 | 2 | 3 | 4 | 5;

interface DownloadStudioModalProps {
  open: boolean;
  onClose: () => void;
  canNativeInstall: boolean;
  isInstalled: boolean;
  isInIframe?: boolean;
  initialDevice?: string;
  directInstallReady?: boolean;
  onNativeInstall: () => Promise<boolean> | void;
  latestSkinDataUrl: string | null;
  latestCloneHtml: string | null;
  latestCloneTitle: string | null;
}

const JAVA_EDITION_ICON = "/src/assets/images/java_edition_logo_1798211950337.jpg";

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function parseDeviceParam(value?: string): PlatformId | null {
  if (
    value === "windows" ||
    value === "mac" ||
    value === "linux" ||
    value === "chromebook" ||
    value === "android" ||
    value === "iphone"
  ) {
    return value;
  }
  return null;
}

function detectInitialPlatform(): PlatformId {
  if (typeof navigator === "undefined") return "windows";
  const ua = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(ua)) return "iphone";
  if (/android/.test(ua)) return "android";
  if (/cros/.test(ua)) return "chromebook";
  if (/macintosh|mac os x/.test(ua)) return "mac";
  if (/linux/.test(ua)) return "linux";
  return "windows";
}

interface PlatformMeta {
  id: PlatformId;
  label: string;
  subtitle: string;
  defaultPath: string;
  altPath: string;
  packageName: string;
  icon: React.ReactNode;
  guideTitle: string;
  steps: string[];
  note?: string;
  downloadHref?: string;
  downloadFilename?: string;
  downloadLabel?: string;
}

const PLATFORMS: PlatformMeta[] = [
  {
    id: "windows",
    label: "Windows",
    subtitle: "Windows 10 / 11 PC",
    defaultPath: "C:\\Program Files\\Minecraft Mojang AI",
    altPath: "C:\\Users\\Player\\AppData\\Local\\Programs\\Minecraft Mojang AI",
    packageName: "Minecraft Mojang AI Installer (Windows)",
    icon: <Monitor className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete Windows Installation",
    steps: [
      "Run Minecraft-Mojang-AI-Setup.exe from your browser's Downloads bar (or Downloads folder).",
      "If Windows Defender SmartScreen appears, click More info → Run anyway.",
      "Follow the 5-step Windows Setup Wizard outside the browser to install Desktop & Start Menu shortcuts with the Java Edition icon.",
    ],
  },
  {
    id: "mac",
    label: "Mac",
    subtitle: "macOS Desktop & Dock",
    defaultPath: "/Applications/Minecraft Mojang AI.app",
    altPath: "~/Applications/Minecraft Mojang AI.app",
    packageName: "Minecraft Mojang AI Installer (Mac)",
    icon: <Laptop className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete Mac Installation",
    steps: [
      "In Chrome or Edge: click Install App Now (or Open Installable Tab → Install icon in the address bar).",
      "In Safari: choose File → Add to Dock.",
      "Launch from your Mac Dock, Spotlight, or Applications folder.",
    ],
    downloadHref: "/pwa-512x512.png",
    downloadFilename: "minecraft-mojang-ai-mac.png",
    downloadLabel: "Java Icon (.png)",
  },
  {
    id: "linux",
    label: "Linux",
    subtitle: "Ubuntu / Debian / Arch",
    defaultPath: "/opt/minecraft-mojang-ai",
    altPath: "~/.local/share/applications/minecraft-mojang-ai",
    packageName: "Minecraft Mojang AI Installer (Linux)",
    icon: <Terminal className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete Linux Installation",
    steps: [
      "In Chrome, Chromium, Brave, or Edge: click Install App Now (or Open Installable Tab → Menu → Install Minecraft Mojang AI).",
      "Creates a desktop launcher entry with the Java Edition icon.",
      "You can also download the `.ico` icon file below for custom desktop shortcuts.",
    ],
    downloadHref: "/app.ico",
    downloadFilename: "minecraft-mojang-ai.ico",
    downloadLabel: "Download .ico Icon",
  },
  {
    id: "chromebook",
    label: "Chromebook",
    subtitle: "ChromeOS Shelf & Launcher",
    defaultPath: "/home/chronos/user/Applications/Minecraft Mojang AI",
    altPath: "/opt/minecraft-mojang-ai",
    packageName: "Minecraft Mojang AI Installer (ChromeOS)",
    icon: <Monitor className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete Chromebook Installation",
    steps: [
      "Click Install App Now (or Open Installable Tab → Install icon in the Chrome address bar).",
      "Or open ⋮ → Cast, save, and share → Install page as app.",
      "Pins directly to your Chromebook Shelf and Launcher.",
    ],
    downloadHref: "/pwa-512x512.png",
    downloadFilename: "minecraft-mojang-ai-chromeos.png",
    downloadLabel: "Java Icon (.png)",
  },
  {
    id: "android",
    label: "Android",
    subtitle: "Android Phone & Tablet",
    defaultPath: "/data/app/com.mojangai.studio",
    altPath: "/storage/emulated/0/Download/MinecraftMojangAI",
    packageName: "Minecraft Mojang AI Installer (Android)",
    icon: <Smartphone className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete Android Installation",
    steps: [
      "Open in Chrome on Android and tap Install App Now (or tap ⋮ → Install app / Add to Home screen).",
      "Adds Minecraft Mojang AI directly to your Android home screen and app drawer.",
    ],
    note: "Signed .apk packages require an Android SDK build (Bubblewrap/Capacitor); Chrome installs the app shortcut directly.",
    downloadHref: "/pwa-512x512.png",
    downloadFilename: "minecraft-mojang-ai-android.png",
    downloadLabel: "Java Icon (.png)",
  },
  {
    id: "iphone",
    label: "iPhone",
    subtitle: "iOS Safari Home Screen",
    defaultPath: "/var/mobile/Applications/Minecraft Mojang AI",
    altPath: "Home Screen Web App",
    packageName: "Minecraft Mojang AI Installer (iPhone)",
    icon: <Smartphone className="w-5 h-5 shrink-0" />,
    guideTitle: "Complete iPhone / iPad Installation",
    steps: [
      "Open this page in Safari on your iPhone (or tap Open Installable Tab and open in Safari).",
      "Tap the Share button at the bottom of Safari.",
      "Scroll down and tap Add to Home Screen → Add.",
    ],
    downloadHref: "/apple-touch-icon.png",
    downloadFilename: "minecraft-mojang-ai-iphone.png",
    downloadLabel: "Java Icon (.png)",
  },
];

const WIZARD_STEPS: Array<{ step: WizardStep; title: string }> = [
  { step: 1, title: "Welcome" },
  { step: 2, title: "Components" },
  { step: 3, title: "Install Location" },
  { step: 4, title: "Installing" },
  { step: 5, title: "Complete" },
];

const BOOTSTRAP_MESSAGES = [
  "Connecting to installer package...",
  "Downloading Minecraft Mojang AI Installer...",
  "Verifying Java Edition grass block assets...",
  "Launching Setup Wizard...",
];

const INSTALL_LOG_LINES = [
  "Initializing Minecraft Mojang AI Setup v1.0.0...",
  "Loading Java Edition grass block icon (app.ico / pwa-512x512.png)...",
  "Extracting Verity, Learn Studio & Edition catalogs...",
  "Extracting Play Sandbox, Character Maker & Clone Studio...",
  "Registering offline service worker & local cache...",
  "Writing Desktop & Start Menu launcher entries...",
  "Triggering device installation...",
];

export const DownloadStudioModal: React.FC<DownloadStudioModalProps> = ({
  open,
  onClose,
  canNativeInstall,
  isInstalled,
  isInIframe = false,
  initialDevice,
  directInstallReady = false,
  onNativeInstall,
  latestSkinDataUrl,
  latestCloneHtml,
  latestCloneTitle,
}) => {
  const resolvedDefaultDevice = parseDeviceParam(initialDevice) ?? detectInitialPlatform();

  const [stage, setStage] = useState<ModalStage>("select_device");
  const [selectedPlatform, setSelectedPlatform] = useState<PlatformId>(resolvedDefaultDevice);
  const activeMeta = PLATFORMS.find((p) => p.id === selectedPlatform) ?? PLATFORMS[0];

  const [bootstrapPct, setBootstrapPct] = useState(0);
  const [bootstrapMsgIndex, setBootstrapMsgIndex] = useState(0);

  const [step, setStep] = useState<WizardStep>(1);
  const [installPath, setInstallPath] = useState(activeMeta.defaultPath);
  const [acceptedLicense, setAcceptedLicense] = useState(true);
  const [compCore] = useState(true);
  const [compVerityLearn, setCompVerityLearn] = useState(true);
  const [compSandboxSkins, setCompSandboxSkins] = useState(true);
  const [desktopShortcut, setDesktopShortcut] = useState(true);
  const [startMenuPin, setStartMenuPin] = useState(true);
  const [launchOnFinish, setLaunchOnFinish] = useState(true);

  const [progressPct, setProgressPct] = useState(0);
  const [logCount, setLogCount] = useState(0);
  const [showDetails, setShowDetails] = useState(true);
  const [nativeInstalledNow, setNativeInstalledNow] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const installTabUrl = useMemo(() => {
    if (typeof window === "undefined") return "/";
    return `${window.location.origin}/?install=1&device=${selectedPlatform}`;
  }, [selectedPlatform]);

  const externalInstallerMeta = useMemo(() => {
    const originParam =
      typeof window !== "undefined" ? encodeURIComponent(window.location.origin) : "";
    if (selectedPlatform === "windows") {
      return {
        url: `/api/installer/windows?origin=${originParam}`,
        filename: "Minecraft-Mojang-AI-Setup.exe",
        buttonLabel: "Download Windows Installer (.exe)",
        extLabel: "Minecraft-Mojang-AI-Setup.exe",
        steps: [
          "Open Minecraft-Mojang-AI-Setup.exe from your browser's Downloads bar (or Downloads folder).",
          "If Windows Defender SmartScreen appears, click More info → Run anyway.",
          "Complete the Windows Setup Wizard outside the website to install Desktop & Start Menu shortcuts with the Java Edition icon.",
        ],
      };
    }
    if (selectedPlatform === "mac") {
      return {
        url: `/api/installer/mac?origin=${originParam}`,
        filename: "Minecraft-Mojang-AI-Installer.command",
        buttonLabel: "Download Mac Installer",
        extLabel: "Minecraft-Mojang-AI-Installer.command",
        steps: [
          "Open Minecraft-Mojang-AI-Installer.command from your browser's Downloads.",
          "If macOS asks for permission, Control-click the file → Open (or run chmod +x in Terminal).",
          "Follow the Mac Setup Wizard dialogs outside the website to install Minecraft Mojang AI.app in Applications.",
        ],
      };
    }
    if (selectedPlatform === "linux") {
      return {
        url: `/api/installer/linux?origin=${originParam}`,
        filename: "minecraft-mojang-ai-installer.sh",
        buttonLabel: "Download Linux Installer",
        extLabel: "minecraft-mojang-ai-installer.sh",
        runCmd:
          "chmod +x ~/Downloads/minecraft-mojang-ai-installer.sh && ~/Downloads/minecraft-mojang-ai-installer.sh",
        steps: [
          "Save minecraft-mojang-ai-installer.sh to your Downloads folder.",
          "Right-click → Run as Program, or run the command below in Terminal.",
          "Complete the Linux Setup Wizard outside the browser to add Desktop & App Menu launchers.",
        ],
      };
    }
    if (selectedPlatform === "iphone") {
      return {
        url: `/api/installer/ios?origin=${originParam}`,
        filename: "Minecraft-Mojang-AI.mobileconfig",
        buttonLabel: "Download iPhone Profile Installer",
        extLabel: "Minecraft-Mojang-AI.mobileconfig",
        steps: [
          "Allow the profile download in Safari when prompted.",
          "Open iPhone Settings → Profile Downloaded → Install.",
          "Minecraft Mojang AI is added to your Home Screen with the Java Edition icon (opens in Safari).",
        ],
      };
    }
    return null;
  }, [selectedPlatform]);

  useEffect(() => {
    setInstallPath(activeMeta.defaultPath);
  }, [activeMeta.defaultPath]);

  useEffect(() => {
    if (open) {
      setSelectedPlatform(resolvedDefaultDevice);
      setStage("select_device");
      setStep(1);
      setBootstrapPct(0);
      setBootstrapMsgIndex(0);
      setProgressPct(0);
      setLogCount(0);
      setNativeInstalledNow(false);
    }
  }, [open, resolvedDefaultDevice]);

  if (!open) return null;

  const triggerExternalInstallerDownload = (meta: { url: string; filename: string }) => {
    const a = document.createElement("a");
    a.href = meta.url;
    a.download = meta.filename;
    a.style.display = "none";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const startInstallerBootstrap = async (platformId: PlatformId) => {
    setSelectedPlatform(platformId);
    setStage("bootstrap");
    setBootstrapPct(15);
    setBootstrapMsgIndex(0);

    for (let i = 1; i < BOOTSTRAP_MESSAGES.length; i++) {
      await new Promise((r) => setTimeout(r, 340));
      setBootstrapMsgIndex(i);
      setBootstrapPct(Math.round(((i + 1) / BOOTSTRAP_MESSAGES.length) * 100));
    }

    await new Promise((r) => setTimeout(r, 240));
    setStep(1);
    setStage("wizard");
  };

  const startInstallSequence = async () => {
    setStep(4);
    setProgressPct(10);
    setLogCount(1);

    for (let i = 1; i < INSTALL_LOG_LINES.length; i++) {
      await new Promise((r) => setTimeout(r, 150));
      setLogCount(i + 1);
      setProgressPct(Math.min(96, Math.round(((i + 1) / INSTALL_LOG_LINES.length) * 95)));
    }

    if (canNativeInstall) {
      try {
        const accepted = await onNativeInstall();
        if (accepted) {
          setNativeInstalledNow(true);
        }
      } catch {
        // User activation expired or dismissed; manual Install button shown in Step 5
      }
    }

    setProgressPct(100);
    await new Promise((r) => setTimeout(r, 180));
    setStep(5);
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(installTabUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  /* ──────────────────────────────────────────────────────────
   * STAGE 1: Ask which device the user wants to install on
   * ────────────────────────────────────────────────────────── */
  if (stage === "select_device") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[3px] p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="select-device-title"
        onClick={onClose}
      >
        <div
          className="w-full max-w-[540px] rounded-2xl border border-[#2F3731] bg-[#16191D] text-[#EEF3EE] shadow-2xl overflow-hidden max-h-[92vh] flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between px-5 py-4 bg-[#101316] border-b border-[#252C27]">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src={JAVA_EDITION_ICON}
                alt="Minecraft Mojang AI"
                className="w-9 h-9 rounded-lg object-cover border border-[#469B2E]/60 shrink-0"
              />
              <div className="min-w-0">
                <h2
                  id="select-device-title"
                  className="text-sm font-bold text-[#F3F7F4] truncate"
                >
                  Which device do you want to install on?
                </h2>
                <p className="text-[11px] text-[#92A397] truncate">
                  Choose your device to download &amp; launch the Minecraft Mojang AI installer
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close download modal"
              className="p-1.5 rounded-lg text-[#8E9B92] hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {PLATFORMS.map((p) => {
                const active = selectedPlatform === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlatform(p.id)}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      active
                        ? "border-[#52A535] bg-[#19281B] shadow-md shadow-[#3C8527]/15"
                        : "border-[#2A322D] bg-[#1B1F24] hover:border-[#3C8527]/60"
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? "bg-[#3C8527] text-white"
                          : "bg-[#121518] text-[#9DB0A2]"
                      }`}
                    >
                      {p.icon}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-[#F1F6F2]">
                        {p.label}
                      </span>
                      <span className="block text-[11px] text-[#8E9E93] truncate">
                        {p.subtitle}
                      </span>
                    </span>
                    {active && <Check className="w-4 h-4 text-[#7DF264] shrink-0" />}
                  </button>
                );
              })}
            </div>

            {isInIframe ? (
              <div className="space-y-2">
                <a
                  href={installTabUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={onClose}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3C8527] hover:bg-[#469B2E] text-white font-semibold text-sm py-3 px-4 transition-colors shadow-lg shadow-[#3C8527]/20"
                >
                  <ExternalLink className="w-4 h-4" />
                  Open Website &amp; Install ({activeMeta.label})
                  <ArrowRight className="w-4 h-4" />
                </a>
                <p className="text-[11px] text-center text-[#8FA095]">
                  Opens the Minecraft Mojang AI website outside this preview so the installer runs in your browser.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    if (externalInstallerMeta) {
                      triggerExternalInstallerDownload(externalInstallerMeta);
                    }
                    void startInstallerBootstrap(selectedPlatform);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#3C8527] hover:bg-[#469B2E] text-white font-semibold text-sm py-3 px-4 transition-colors shadow-lg shadow-[#3C8527]/20 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  Install Installer ({activeMeta.label})
                  <ArrowRight className="w-4 h-4" />
                </button>
                {externalInstallerMeta && (
                  <p className="text-[11px] text-center text-[#8FA095]">
                    Downloads <span className="font-mono text-[#CFE0D2]">{externalInstallerMeta.extLabel}</span> and launches the Setup Wizard.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────
   * STAGE 2: Installing / Launching the Installer
   * ────────────────────────────────────────────────────────── */
  if (stage === "bootstrap") {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[3px] p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Downloading installer"
      >
        <div className="w-full max-w-[440px] rounded-2xl border border-[#2F3731] bg-[#16191D] text-[#EEF3EE] shadow-2xl p-6 space-y-5">
          <div className="flex items-center gap-4">
            <img
              src={JAVA_EDITION_ICON}
              alt="Minecraft Mojang AI"
              className="w-14 h-14 rounded-xl object-cover border border-[#469B2E]/60 shadow-lg shrink-0"
            />
            <div className="min-w-0">
              <p
                className="bedrock-wordmark bedrock-wordmark-on-dark text-[14px]"
                data-text="MINECRAFT MOJANG AI"
              >
                MINECRAFT MOJANG AI
              </p>
              <p className="mt-1 text-xs font-medium text-[#CFE0D2]">
                Installing {activeMeta.packageName}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A8EFA0] font-medium truncate">
                {BOOTSTRAP_MESSAGES[bootstrapMsgIndex]}
              </span>
              <span className="font-mono text-[#7DF264] tabular-nums">{bootstrapPct}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#0E1114] border border-[#263129] overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#3C8527] to-[#65CC48] transition-all duration-300"
                style={{ width: `${bootstrapPct}%` }}
              />
            </div>
          </div>

          <p className="text-[11px] text-[#8A998E] text-center">
            Preparing your {activeMeta.label} Setup Wizard...
          </p>
        </div>
      </div>
    );
  }

  /* ──────────────────────────────────────────────────────────
   * STAGE 3: Android Studio / FastClient / Minecraft Launcher Setup Wizard
   * ────────────────────────────────────────────────────────── */
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-[3px] p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="download-studio-title"
      onClick={() => {
        if (step !== 4) onClose();
      }}
    >
      <div
        className="w-full max-w-[700px] rounded-xl border border-[#2F3731] bg-[#16191D] text-[#EEF3EE] shadow-2xl overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Classic Desktop Installer Title Bar */}
        <div className="flex items-center justify-between px-4 py-2.5 bg-[#101316] border-b border-[#252C27] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={JAVA_EDITION_ICON}
              alt="Minecraft Mojang AI"
              className="w-5 h-5 rounded-sm object-cover shrink-0"
            />
            <span className="text-xs font-semibold text-[#E5ECE6] truncate">
              Minecraft Mojang AI Setup ({activeMeta.label}) — v1.0.0
            </span>
          </div>
          <button
            type="button"
            disabled={step === 4}
            onClick={onClose}
            aria-label="Close setup wizard"
            className="p-1 rounded-md text-[#8E9B92] hover:bg-[#C93636] hover:text-white disabled:opacity-35 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Main Split Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-y-auto md:overflow-hidden">
          {/* Left Branding & Step Sidebar */}
          <aside className="md:w-[205px] shrink-0 bg-gradient-to-b from-[#1A281C] via-[#141A15] to-[#111417] border-b md:border-b-0 md:border-r border-[#252D27] p-5 flex flex-row md:flex-col items-center md:items-stretch justify-between gap-4">
            <div className="flex items-center md:flex-col md:items-start gap-3">
              <img
                src={JAVA_EDITION_ICON}
                alt="Minecraft Java Edition Icon"
                className="w-12 h-12 md:w-16 md:h-16 rounded-xl object-cover border-2 border-[#469B2E]/60 shadow-lg shrink-0"
              />
              <div>
                <h2
                  id="download-studio-title"
                  className="bedrock-wordmark bedrock-wordmark-on-dark text-[13px] md:text-[14px]"
                  data-text="MINECRAFT MOJANG AI"
                >
                  MINECRAFT MOJANG AI
                </h2>
                <p className="mt-1 text-[11px] text-[#8EA293]">
                  {activeMeta.label} Setup Wizard
                </p>
              </div>
            </div>

            {/* Step Tracker */}
            <nav className="hidden md:flex flex-col gap-2 my-4">
              {WIZARD_STEPS.map((item) => {
                const done = step > item.step || (step === 5 && item.step === 5);
                const active = step === item.step && item.step !== 5;
                return (
                  <div
                    key={item.step}
                    className={`flex items-center gap-2.5 text-xs ${
                      active
                        ? "text-white font-semibold"
                        : done
                        ? "text-[#8CEB72]"
                        : "text-[#7A877D]"
                    }`}
                  >
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold border shrink-0 ${
                        done
                          ? "bg-[#3C8527] border-[#52A535] text-white"
                          : active
                          ? "border-[#5CE04A] bg-[#213523] text-[#8CEB72]"
                          : "border-[#2F3932] bg-[#14181A] text-[#7A877D]"
                      }`}
                    >
                      {done ? <Check className="w-3 h-3" /> : item.step}
                    </span>
                    <span>{item.title}</span>
                  </div>
                );
              })}
            </nav>

            <div className="hidden md:flex items-center gap-1.5 text-[10px] text-[#7E9084] pt-2 border-t border-[#242D26]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#52A535] shrink-0" />
              <span>Java Icon · {activeMeta.label}</span>
            </div>
          </aside>

          {/* Right Stage */}
          <div className="flex-1 min-w-0 p-5 sm:p-6 overflow-y-auto space-y-5 bg-[#16191D]">
            {/* Step 1: Welcome */}
            {step === 1 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-lg font-bold text-[#F3F7F4]">
                    Welcome to Minecraft Mojang AI Setup
                  </h3>
                  <p className="mt-1 text-xs text-[#9AA99E] leading-relaxed">
                    Setup will guide you through installing <strong>Minecraft Mojang AI</strong> on your <strong>{activeMeta.label}</strong> device with the Minecraft Java Edition icon.
                  </p>
                </div>

                {isInstalled && (
                  <div className="rounded-lg border border-[#3C8527]/60 bg-[#18281A] px-3.5 py-2.5 text-xs font-medium text-[#8CEB72]">
                    Minecraft Mojang AI is already installed on this device.
                  </div>
                )}

                <div className="rounded-lg border border-[#272F2A] bg-[#121518] p-4 space-y-2 text-xs text-[#9BA99F]">
                  <div className="flex justify-between">
                    <span>Selected Device</span>
                    <span className="font-semibold text-[#8BEF72]">{activeMeta.label}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Installer Package</span>
                    <span className="font-mono text-[#DCE6DE]">{activeMeta.packageName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>App Icon</span>
                    <span className="font-mono text-[#DCE6DE]">Minecraft Java Edition</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Required Space</span>
                    <span className="font-mono text-[#DCE6DE]">48.2 MB</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setStage("select_device")}
                  className="text-xs font-medium text-[#8CEB72] hover:underline cursor-pointer"
                >
                  Change device...
                </button>
              </div>
            )}

            {/* Step 2: Choose Components & License */}
            {step === 2 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#F3F7F4]">Choose Components</h3>
                  <p className="mt-1 text-xs text-[#9AA99E]">
                    Select the features and shortcuts to install on {activeMeta.label}.
                  </p>
                </div>

                <div className="rounded-lg border border-[#2A322D] bg-[#121518] p-2.5 space-y-1.5">
                  {[
                    {
                      label: "Minecraft Mojang AI Core (Required)",
                      size: "24.0 MB",
                      checked: compCore,
                      disabled: true,
                      toggle: () => {},
                    },
                    {
                      label: "Verity Companion & Learn Studio",
                      size: "11.4 MB",
                      checked: compVerityLearn,
                      disabled: false,
                      toggle: () => setCompVerityLearn((v) => !v),
                    },
                    {
                      label: "Play 3D Sandbox, Skins & Clone Studio",
                      size: "12.8 MB",
                      checked: compSandboxSkins,
                      disabled: false,
                      toggle: () => setCompSandboxSkins((v) => !v),
                    },
                    {
                      label: "Create Desktop Shortcut (Java Edition Icon)",
                      size: "0.1 MB",
                      checked: desktopShortcut,
                      disabled: false,
                      toggle: () => setDesktopShortcut((v) => !v),
                    },
                    {
                      label: "Add Start Menu / App Launcher Entry",
                      size: "0.1 MB",
                      checked: startMenuPin,
                      disabled: false,
                      toggle: () => setStartMenuPin((v) => !v),
                    },
                  ].map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      disabled={item.disabled}
                      onClick={item.toggle}
                      className="w-full flex items-center justify-between gap-2 rounded-md px-2.5 py-2 hover:bg-[#1A1E23] text-left transition-colors cursor-pointer disabled:opacity-80 disabled:cursor-default"
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-4 h-4 rounded-sm flex items-center justify-center border shrink-0 ${
                            item.checked
                              ? "bg-[#3C8527] border-[#52A535] text-white"
                              : "bg-[#0F1215] border-[#3B463F]"
                          }`}
                        >
                          {item.checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="text-xs text-[#E2EAE4] truncate">{item.label}</span>
                      </span>
                      <span className="text-[11px] font-mono text-[#7F8E84] shrink-0">
                        {item.size}
                      </span>
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setAcceptedLicense((v) => !v)}
                  className="flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-sm flex items-center justify-center border shrink-0 ${
                      acceptedLicense
                        ? "bg-[#3C8527] border-[#52A535] text-white"
                        : "bg-[#0F1215] border-[#3B463F]"
                    }`}
                  >
                    {acceptedLicense && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-xs text-[#C6D2CA]">
                    I accept the Minecraft Mojang AI installation terms and offline cache setup.
                  </span>
                </button>
              </div>
            )}

            {/* Step 3: Install Location */}
            {step === 3 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#F3F7F4]">
                    Choose Install Location
                  </h3>
                  <p className="mt-1 text-xs text-[#9AA99E]">
                    Choose the folder where Setup will install Minecraft Mojang AI on {activeMeta.label}.
                  </p>
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="wizard-install-dir"
                    className="text-[11px] font-semibold uppercase tracking-wider text-[#8FA095]"
                  >
                    Destination Folder
                  </label>
                  <div className="flex items-center gap-2">
                    <div className="flex-1 flex items-center gap-2 rounded-lg border border-[#2C3530] bg-[#0F1215] px-3 py-2">
                      <Folder className="w-4 h-4 text-[#52A535] shrink-0" />
                      <input
                        id="wizard-install-dir"
                        type="text"
                        value={installPath}
                        onChange={(e) => setInstallPath(e.target.value)}
                        className="w-full bg-transparent text-xs font-mono text-[#DAE5DC] focus:outline-none"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setInstallPath((prev) =>
                          prev === activeMeta.defaultPath
                            ? activeMeta.altPath
                            : activeMeta.defaultPath
                        )
                      }
                      className="px-3 py-2 rounded-lg border border-[#2C3530] bg-[#1C2126] hover:border-[#3C8527] text-xs font-medium text-[#E0EAE2] whitespace-nowrap cursor-pointer"
                    >
                      Browse...
                    </button>
                  </div>
                </div>

                <div className="rounded-lg border border-[#272F2A] bg-[#121518] p-3.5 space-y-1 text-[11px] text-[#9BA99F]">
                  <p className="font-semibold text-[#DCE6DE]">Ready to Install</p>
                  <p>
                    Device: <span className="font-mono text-[#8BEF72]">{activeMeta.label}</span>
                  </p>
                  <p>
                    Shortcuts:{" "}
                    {[desktopShortcut && "Desktop", startMenuPin && "Start Menu / Launcher"]
                      .filter(Boolean)
                      .join(", ") || "None"}
                  </p>
                </div>
              </div>
            )}

            {/* Step 4: Installing */}
            {step === 4 && (
              <div className="space-y-4">
                <div>
                  <h3 className="text-base font-bold text-[#F3F7F4]">Installing</h3>
                  <p className="mt-1 text-xs text-[#9AA99E]">
                    Please wait while Minecraft Mojang AI is being installed on {activeMeta.label}...
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#B8EFA9] font-medium truncate">
                      {INSTALL_LOG_LINES[Math.max(0, logCount - 1)]}
                    </span>
                    <span className="font-mono text-[#8BEF72] tabular-nums">{progressPct}%</span>
                  </div>
                  <div className="h-3 w-full rounded-md border border-[#27322A] bg-[#0D1013] overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[#3C8527] to-[#63C747] transition-all duration-200"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => setShowDetails((v) => !v)}
                    className="text-[11px] font-medium text-[#8FA095] hover:text-[#E2EAE4] cursor-pointer"
                  >
                    {showDetails ? "▾ Hide details" : "▸ Show details"}
                  </button>
                  {showDetails && (
                    <div className="rounded-lg border border-[#252D28] bg-[#0C0F12] p-3 h-36 overflow-y-auto font-mono text-[11px] text-[#98B49E] space-y-1">
                      {INSTALL_LOG_LINES.slice(0, logCount).map((line, i) => (
                        <div key={i}>{line}</div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Step 5: Complete & Direct Install */}
            {step === 5 && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-7 h-7 text-[#71ED57] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-base font-bold text-[#F3F7F4]">
                      {isInstalled || nativeInstalledNow
                        ? "Minecraft Mojang AI Installed!"
                        : "Confirm App Installation"}
                    </h3>
                    <p className="mt-1 text-xs text-[#9AA99E] leading-relaxed">
                      {isInstalled || nativeInstalledNow
                        ? "Installed with the Minecraft Java Edition icon. The top-right Download button is now removed inside the app."
                        : canNativeInstall
                        ? `Click Install App Now below to finish adding Minecraft Mojang AI to your ${activeMeta.label} device.`
                        : `Click Open Installable Tab below (or follow the quick ${activeMeta.label} step) to finish installing Minecraft Mojang AI.`}
                    </p>
                  </div>
                </div>

                {!isInstalled && !nativeInstalledNow && (
                  <div className="rounded-xl border border-[#2C3A2E] bg-[#131A15] p-4 space-y-3">
                    <div className="flex flex-wrap gap-2">
                      {canNativeInstall ? (
                        <button
                          type="button"
                          onClick={async () => {
                            const accepted = await onNativeInstall();
                            if (accepted) setNativeInstalledNow(true);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3C8527] hover:bg-[#469B2E] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#3C8527]/25 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Install in Browser Now
                        </button>
                      ) : (
                        <a
                          href={installTabUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#3C8527] hover:bg-[#469B2E] px-4 py-2 text-xs font-semibold text-white shadow-md shadow-[#3C8527]/25"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Install in Browser Tab
                        </a>
                      )}

                      {externalInstallerMeta && (
                        <a
                          href={externalInstallerMeta.url}
                          download={externalInstallerMeta.filename}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E3831] bg-[#1B2025] hover:border-[#52A535] px-3 py-2 text-xs font-medium text-[#E5ECE6]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {externalInstallerMeta.buttonLabel}
                        </a>
                      )}

                      {activeMeta.downloadHref && (
                        <a
                          href={activeMeta.downloadHref}
                          download={activeMeta.downloadFilename}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E3831] bg-[#1B2025] hover:border-[#52A535] px-3 py-2 text-xs font-medium text-[#E5ECE6]"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {activeMeta.downloadLabel}
                        </a>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleCopyLink()}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E3831] bg-[#1B2025] hover:border-[#52A535] px-3 py-2 text-xs font-medium text-[#E5ECE6] cursor-pointer"
                      >
                        {copiedUrl ? (
                          <Check className="w-3.5 h-3.5 text-[#8BEF72]" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        {copiedUrl ? "Link Copied" : "Copy Link"}
                      </button>
                    </div>

                    <div className="space-y-1 pt-1 border-t border-[#232D25]">
                      <p className="text-xs font-semibold text-[#E2EAE4]">
                        {activeMeta.guideTitle}
                      </p>
                      <ol className="list-decimal list-inside space-y-1 text-[11px] text-[#A4B3A8] leading-relaxed">
                        {activeMeta.steps.map((s, idx) => (
                          <li key={idx}>{s}</li>
                        ))}
                      </ol>
                      {activeMeta.note && (
                        <p className="text-[11px] text-[#7F9085] pt-1">{activeMeta.note}</p>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setLaunchOnFinish((v) => !v)}
                  className="flex items-center gap-2.5 text-left cursor-pointer"
                >
                  <span
                    className={`w-4 h-4 rounded-sm flex items-center justify-center border shrink-0 ${
                      launchOnFinish
                        ? "bg-[#3C8527] border-[#52A535] text-white"
                        : "bg-[#0F1215] border-[#3B463F]"
                    }`}
                  >
                    {launchOnFinish && <Check className="w-3 h-3" />}
                  </span>
                  <span className="text-xs text-[#DCE6DE]">
                    Run Minecraft Mojang AI now
                  </span>
                </button>

                {(latestSkinDataUrl || latestCloneHtml) && (
                  <div className="pt-3 border-t border-[#252D27] space-y-2">
                    <p className="text-[11px] font-medium text-[#8FA095]">Your Created Exports</p>
                    <div className="flex flex-wrap gap-2">
                      {latestSkinDataUrl && (
                        <a
                          href={latestSkinDataUrl}
                          download="minecraft-character-skin.png"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#20262B] text-[#E5ECE7] hover:bg-[#2A3238]"
                        >
                          <User className="w-3.5 h-3.5" />
                          Latest Skin (.png)
                        </a>
                      )}
                      {latestCloneHtml && (
                        <button
                          type="button"
                          onClick={() =>
                            triggerDownload(
                              `${(latestCloneTitle || "minecraft-clone").toLowerCase().replace(/[^a-z0-9]+/g, "-")}.html`,
                              latestCloneHtml,
                              "text/html;charset=utf-8"
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#20262B] text-[#E5ECE7] hover:bg-[#2A3238] cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          Latest Clone (.html)
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Classic Bottom Wizard Button Bar */}
        <div className="flex items-center justify-between gap-2 px-5 py-3 bg-[#101316] border-t border-[#252C27] shrink-0">
          <div>
            {step === 1 && !isInstalled && (
              <button
                type="button"
                onClick={() => void startInstallSequence()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#3C8527]/60 bg-[#1A2B1C] hover:bg-[#233926] text-xs font-semibold text-[#9DF282] cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Quick Install
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step > 1 && step < 4 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s > 1 ? ((s - 1) as WizardStep) : s))}
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg border border-[#2C3530] bg-[#1A1E23] hover:bg-[#22282E] text-xs font-medium text-[#DCE5DE] cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Back
              </button>
            )}

            {step < 3 && (
              <button
                type="button"
                disabled={step === 2 && !acceptedLicense}
                onClick={() => setStep((s) => ((s + 1) as WizardStep))}
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg bg-[#3C8527] hover:bg-[#469B2E] disabled:opacity-45 text-xs font-semibold text-white cursor-pointer"
              >
                Next
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}

            {step === 3 && (
              <button
                type="button"
                onClick={() => void startInstallSequence()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#3C8527] hover:bg-[#469B2E] text-xs font-semibold text-white cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Install
              </button>
            )}

            {step === 5 && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 px-5 py-1.5 rounded-lg bg-[#3C8527] hover:bg-[#469B2E] text-xs font-semibold text-white cursor-pointer"
              >
                Finish
              </button>
            )}

            {step !== 5 && (
              <button
                type="button"
                disabled={step === 4}
                onClick={onClose}
                className="px-3.5 py-1.5 rounded-lg border border-[#2C3530] bg-[#1A1E23] hover:bg-[#22282E] disabled:opacity-40 text-xs font-medium text-[#A9B5AC] cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
