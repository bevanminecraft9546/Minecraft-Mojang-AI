import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { buildWindowsExe } from "./peBuilder.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = fs.existsSync(path.join(__dirname, "public"))
  ? __dirname
  : path.resolve(__dirname, "..");
const PUBLIC_DIR = path.join(ROOT_DIR, "public");

export const DEFAULT_APP_URL =
  "https://ais-pre-yjufutpr5auqhluxdicqhp-1046694243909.asia-northeast1.run.app";

const SAFE_ORIGIN_REGEX = /^https?:\/\/[a-zA-Z0-9.-]+(?::\d{1,5})?$/;
const LOCAL_HOST_REGEX = /^(localhost|127\.0\.0\.1)(:\d{1,5})?$/i;

function extractAllowedHosts(fallbackHost?: string | null): Set<string> {
  const allowed = new Set<string>();
  try {
    allowed.add(new URL(DEFAULT_APP_URL).host.toLowerCase());
  } catch {
    // Ignore
  }
  if (fallbackHost) {
    const cleanHost = fallbackHost.split(",")[0].trim().toLowerCase();
    if (/^[a-z0-9.-]+(?::\d{1,5})?$/i.test(cleanHost)) {
      allowed.add(cleanHost);
      if (LOCAL_HOST_REGEX.test(cleanHost)) {
        allowed.add("localhost:3000");
        allowed.add("127.0.0.1:3000");
      }
    }
  }
  return allowed;
}

export function resolveSafeOrigin(
  candidate?: string | null,
  fallbackHost?: string | null,
  proto?: string | null
): string {
  const allowedHosts = extractAllowedHosts(fallbackHost);

  if (candidate && SAFE_ORIGIN_REGEX.test(candidate.trim())) {
    try {
      const parsed = new URL(candidate.trim());
      if (
        (parsed.protocol === "https:" || (parsed.protocol === "http:" && LOCAL_HOST_REGEX.test(parsed.host))) &&
        allowedHosts.has(parsed.host.toLowerCase())
      ) {
        return parsed.origin;
      }
    } catch {
      // Fall through to host-derived origin
    }
  }

  if (fallbackHost) {
    const cleanHost = fallbackHost.split(",")[0].trim();
    const scheme = proto === "http" && LOCAL_HOST_REGEX.test(cleanHost) ? "http" : "https";
    const built = `${scheme}://${cleanHost}`;
    if (SAFE_ORIGIN_REGEX.test(built)) {
      return built;
    }
  }
  return DEFAULT_APP_URL;
}

let cachedIcoBase64: string | null = null;
let cachedPngBase64: string | null = null;
let cachedApplePngBase64: string | null = null;

function getIcoBase64(): string {
  if (!cachedIcoBase64) {
    const icoPath = path.join(PUBLIC_DIR, "app.ico");
    cachedIcoBase64 = fs.readFileSync(icoPath).toString("base64");
  }
  return cachedIcoBase64;
}

function getPngBase64(): string {
  if (!cachedPngBase64) {
    const pngPath = path.join(PUBLIC_DIR, "pwa-512x512.png");
    cachedPngBase64 = fs.readFileSync(pngPath).toString("base64");
  }
  return cachedPngBase64;
}

function getApplePngBase64(): string {
  if (!cachedApplePngBase64) {
    const pngPath = path.join(PUBLIC_DIR, "apple-touch-icon.png");
    cachedApplePngBase64 = fs.readFileSync(pngPath).toString("base64");
  }
  return cachedApplePngBase64;
}

function wrapBase64(b64: string, width = 100): string {
  const chunks: string[] = [];
  for (let i = 0; i < b64.length; i += width) {
    chunks.push(b64.slice(i, i + width));
  }
  return chunks.join("\n");
}

/**
 * Generates a self-contained native Windows Setup Wizard (.exe)
 * that runs completely outside the website/browser with the Minecraft Java Edition .ico icon.
 */
export function buildWindowsSetupExe(appOrigin: string): Buffer {
  const launchUrl = `${appOrigin}/?installed=1`;
  const icoBase64Wrapped = wrapBase64(getIcoBase64(), 120);

  const psScript = [
    "$ErrorActionPreference = 'Stop'",
    "Add-Type -AssemblyName System.Windows.Forms",
    "Add-Type -AssemblyName System.Drawing",
    "[System.Windows.Forms.Application]::EnableVisualStyles()",
    "",
    `$AppUrl = '${launchUrl}'`,
    "$AppName = 'Minecraft Mojang AI'",
    "$AppVersion = '1.0.0'",
    "$DefaultInstallDir = Join-Path $env:LOCALAPPDATA 'Programs\\Minecraft Mojang AI'",
    "",
    "$IcoBase64 = @'",
    icoBase64Wrapped,
    "'@",
    "",
    "$icoBytes = [Convert]::FromBase64String(($IcoBase64 -replace '\\s+', ''))",
    "$icoStream = New-Object System.IO.MemoryStream(, $icoBytes)",
    "$appIcon = $null",
    "$appBitmap = $null",
    "try {",
    "  $appIcon = New-Object System.Drawing.Icon($icoStream)",
    "  $appBitmap = $appIcon.ToBitmap()",
    "} catch {",
    "  $appIcon = [System.Drawing.SystemIcons]::Application",
    "}",
    "",
    "# Colors matching Android Studio / FastClient / Minecraft Launcher Installer",
    "$BgDark      = [System.Drawing.Color]::FromArgb(22, 25, 29)",
    "$BgHeader    = [System.Drawing.Color]::FromArgb(16, 19, 22)",
    "$BgSidebar   = [System.Drawing.Color]::FromArgb(22, 34, 24)",
    "$BgCard      = [System.Drawing.Color]::FromArgb(18, 21, 24)",
    "$BorderGreen = [System.Drawing.Color]::FromArgb(70, 155, 46)",
    "$AccentGreen = [System.Drawing.Color]::FromArgb(60, 133, 39)",
    "$BrightGreen = [System.Drawing.Color]::FromArgb(140, 235, 114)",
    "$TextPrimary = [System.Drawing.Color]::FromArgb(240, 245, 240)",
    "$TextMuted   = [System.Drawing.Color]::FromArgb(152, 168, 156)",
    "$TextDim     = [System.Drawing.Color]::FromArgb(110, 124, 114)",
    "",
    "$FontTitle = New-Object System.Drawing.Font('Segoe UI', 14, [System.Drawing.FontStyle]::Bold)",
    "$FontSub   = New-Object System.Drawing.Font('Segoe UI', 9.5)",
    "$FontBold  = New-Object System.Drawing.Font('Segoe UI', 9.5, [System.Drawing.FontStyle]::Bold)",
    "$FontMono  = New-Object System.Drawing.Font('Consolas', 8.5)",
    "",
    "$form = New-Object System.Windows.Forms.Form",
    "$form.Text = 'Minecraft Mojang AI Setup — v1.0.0'",
    "$form.ClientSize = New-Object System.Drawing.Size(704, 467)",
    "$form.StartPosition = [System.Windows.Forms.FormStartPosition]::CenterScreen",
    "$form.FormBorderStyle = [System.Windows.Forms.FormBorderStyle]::FixedDialog",
    "$form.MaximizeBox = $false",
    "$form.BackColor = $BgDark",
    "$form.ForeColor = $TextPrimary",
    "if ($appIcon) { $form.Icon = $appIcon }",
    "",
    "# Left Branding Sidebar",
    "$sidebar = New-Object System.Windows.Forms.Panel",
    "$sidebar.Location = New-Object System.Drawing.Point(0, 0)",
    "$sidebar.Size = New-Object System.Drawing.Size(210, 415)",
    "$sidebar.BackColor = $BgSidebar",
    "$form.Controls.Add($sidebar)",
    "",
    "$picLogo = New-Object System.Windows.Forms.PictureBox",
    "$picLogo.Location = New-Object System.Drawing.Point(24, 24)",
    "$picLogo.Size = New-Object System.Drawing.Size(64, 64)",
    "$picLogo.SizeMode = [System.Windows.Forms.PictureBoxSizeMode]::Zoom",
    "if ($appBitmap) { $picLogo.Image = $appBitmap }",
    "$sidebar.Controls.Add($picLogo)",
    "",
    "$lblBrand = New-Object System.Windows.Forms.Label",
    "$lblBrand.Text = 'MINECRAFT MOJANG AI'",
    "$lblBrand.Location = New-Object System.Drawing.Point(22, 98)",
    "$lblBrand.Size = New-Object System.Drawing.Size(172, 24)",
    "$lblBrand.Font = $FontBold",
    "$lblBrand.ForeColor = $BrightGreen",
    "$sidebar.Controls.Add($lblBrand)",
    "",
    "$lblWizardSub = New-Object System.Windows.Forms.Label",
    "$lblWizardSub.Text = 'Windows Setup Wizard'",
    "$lblWizardSub.Location = New-Object System.Drawing.Point(22, 122)",
    "$lblWizardSub.Size = New-Object System.Drawing.Size(172, 20)",
    "$lblWizardSub.Font = $FontSub",
    "$lblWizardSub.ForeColor = $TextMuted",
    "$sidebar.Controls.Add($lblWizardSub)",
    "",
    "$stepNames = @('1. Welcome', '2. Components', '3. Install Location', '4. Installing', '5. Complete')",
    "$stepLabels = @()",
    "for ($i = 0; $i -lt $stepNames.Count; $i++) {",
    "  $sl = New-Object System.Windows.Forms.Label",
    "  $sl.Text = $stepNames[$i]",
    "  $sl.Location = New-Object System.Drawing.Point(24, (170 + ($i * 30)))",
    "  $sl.Size = New-Object System.Drawing.Size(166, 22)",
    "  $sl.Font = $FontSub",
    "  $sl.ForeColor = $TextDim",
    "  $sidebar.Controls.Add($sl)",
    "  $stepLabels += $sl",
    "}",
    "",
    "$lblEditionNote = New-Object System.Windows.Forms.Label",
    '$lblEditionNote.Text = "Java Edition Icon`r`nBrowser Launcher Mode"',
    "$lblEditionNote.Location = New-Object System.Drawing.Point(22, 355)",
    "$lblEditionNote.Size = New-Object System.Drawing.Size(170, 40)",
    "$lblEditionNote.Font = New-Object System.Drawing.Font('Segoe UI', 8.5)",
    "$lblEditionNote.ForeColor = $TextDim",
    "$sidebar.Controls.Add($lblEditionNote)",
    "",
    "# Main Content Area",
    "$contentPanel = New-Object System.Windows.Forms.Panel",
    "$contentPanel.Location = New-Object System.Drawing.Point(210, 0)",
    "$contentPanel.Size = New-Object System.Drawing.Size(494, 415)",
    "$contentPanel.BackColor = $BgDark",
    "$form.Controls.Add($contentPanel)",
    "",
    "# Bottom Button Bar",
    "$footer = New-Object System.Windows.Forms.Panel",
    "$footer.Location = New-Object System.Drawing.Point(0, 415)",
    "$footer.Size = New-Object System.Drawing.Size(704, 52)",
    "$footer.BackColor = $BgHeader",
    "$form.Controls.Add($footer)",
    "",
    "function Make-Button([string]$text, [int]$x, [int]$y, [int]$w, [bool]$primary) {",
    "  $btn = New-Object System.Windows.Forms.Button",
    "  $btn.Text = $text",
    "  $btn.Location = New-Object System.Drawing.Point($x, $y)",
    "  $btn.Size = New-Object System.Drawing.Size($w, 30)",
    "  $btn.FlatStyle = [System.Windows.Forms.FlatStyle]::Flat",
    "  $btn.Font = $FontBold",
    "  if ($primary) {",
    "    $btn.BackColor = $AccentGreen",
    "    $btn.ForeColor = [System.Drawing.Color]::White",
    "    $btn.FlatAppearance.BorderColor = $BorderGreen",
    "  } else {",
    "    $btn.BackColor = [System.Drawing.Color]::FromArgb(30, 35, 40)",
    "    $btn.ForeColor = $TextPrimary",
    "    $btn.FlatAppearance.BorderColor = [System.Drawing.Color]::FromArgb(52, 62, 55)",
    "  }",
    "  return $btn",
    "}",
    "",
    "$btnQuick  = Make-Button 'Quick Install' 18 11 116 $false",
    "$btnBack   = Make-Button '< Back' 326 11 86 $false",
    "$btnNext   = Make-Button 'Next >' 420 11 96 $true",
    "$btnCancel = Make-Button 'Cancel' 524 11 86 $false",
    "$btnFinish = Make-Button 'Finish' 616 11 76 $true",
    "$btnFinish.Visible = $false",
    "",
    "$footer.Controls.AddRange(@($btnQuick, $btnBack, $btnNext, $btnCancel, $btnFinish))",
    "",
    "# ── Step 1 Panel: Welcome ──",
    "$p1 = New-Object System.Windows.Forms.Panel",
    "$p1.Dock = [System.Windows.Forms.DockStyle]::Fill",
    "$p1.Padding = New-Object System.Windows.Forms.Padding(26)",
    "",
    "$p1Title = New-Object System.Windows.Forms.Label",
    "$p1Title.Text = 'Welcome to Minecraft Mojang AI Setup'",
    "$p1Title.Location = New-Object System.Drawing.Point(26, 26)",
    "$p1Title.Size = New-Object System.Drawing.Size(442, 30)",
    "$p1Title.Font = $FontTitle",
    "$p1.Controls.Add($p1Title)",
    "",
    "$p1Desc = New-Object System.Windows.Forms.Label",
    '$p1Desc.Text = "This wizard will install Minecraft Mojang AI onto your Windows computer with the Minecraft Java Edition icon, Desktop shortcut, and Start Menu launcher.`r`n`r`nClick Next to customize components and install folder, or Quick Install to install immediately."',
    "$p1Desc.Location = New-Object System.Drawing.Point(26, 68)",
    "$p1Desc.Size = New-Object System.Drawing.Size(442, 90)",
    "$p1Desc.Font = $FontSub",
    "$p1Desc.ForeColor = $TextMuted",
    "$p1.Controls.Add($p1Desc)",
    "",
    "$p1Box = New-Object System.Windows.Forms.Panel",
    "$p1Box.Location = New-Object System.Drawing.Point(26, 174)",
    "$p1Box.Size = New-Object System.Drawing.Size(442, 130)",
    "$p1Box.BackColor = $BgCard",
    "$p1Box.BorderStyle = [System.Windows.Forms.BorderStyle]::FixedSingle",
    "$p1.Controls.Add($p1Box)",
    "",
    "$p1BoxLbl = New-Object System.Windows.Forms.Label",
    '$p1BoxLbl.Text = "Included in Installation:`r`n`r`n- Minecraft Mojang AI Launcher (Browser Window Mode)`r`n- Verity Assistant, Learn Studio & Play Sandbox`r`n- Minecraft Java Edition Grass Block Desktop & Start Menu Icon`r`n- Windows Installed Apps Uninstaller Entry"',
    "$p1BoxLbl.Location = New-Object System.Drawing.Point(14, 14)",
    "$p1BoxLbl.Size = New-Object System.Drawing.Size(414, 102)",
    "$p1BoxLbl.Font = $FontSub",
    "$p1BoxLbl.ForeColor = $TextPrimary",
    "$p1Box.Controls.Add($p1BoxLbl)",
    "",
    "# ── Step 2 Panel: Components ──",
    "$p2 = New-Object System.Windows.Forms.Panel",
    "$p2.Dock = [System.Windows.Forms.DockStyle]::Fill",
    "$p2.Visible = $false",
    "",
    "$p2Title = New-Object System.Windows.Forms.Label",
    "$p2Title.Text = 'Choose Components'",
    "$p2Title.Location = New-Object System.Drawing.Point(26, 26)",
    "$p2Title.Size = New-Object System.Drawing.Size(442, 30)",
    "$p2Title.Font = $FontTitle",
    "$p2.Controls.Add($p2Title)",
    "",
    "$p2Sub = New-Object System.Windows.Forms.Label",
    "$p2Sub.Text = 'Select the features and shortcuts to install on your Windows PC:'",
    "$p2Sub.Location = New-Object System.Drawing.Point(26, 62)",
    "$p2Sub.Size = New-Object System.Drawing.Size(442, 24)",
    "$p2Sub.Font = $FontSub",
    "$p2Sub.ForeColor = $TextMuted",
    "$p2.Controls.Add($p2Sub)",
    "",
    "$chkCore = New-Object System.Windows.Forms.CheckBox",
    "$chkCore.Text = 'Minecraft Mojang AI Core Launcher & Java Icon (Required)'",
    "$chkCore.Checked = $true",
    "$chkCore.Enabled = $false",
    "$chkCore.Location = New-Object System.Drawing.Point(28, 105)",
    "$chkCore.Size = New-Object System.Drawing.Size(435, 26)",
    "$chkCore.Font = $FontSub",
    "$chkCore.ForeColor = $TextPrimary",
    "$p2.Controls.Add($chkCore)",
    "",
    "$chkDesktop = New-Object System.Windows.Forms.CheckBox",
    "$chkDesktop.Text = 'Create Desktop Shortcut (Minecraft Mojang AI)'",
    "$chkDesktop.Checked = $true",
    "$chkDesktop.Location = New-Object System.Drawing.Point(28, 140)",
    "$chkDesktop.Size = New-Object System.Drawing.Size(435, 26)",
    "$chkDesktop.Font = $FontSub",
    "$chkDesktop.ForeColor = $TextPrimary",
    "$p2.Controls.Add($chkDesktop)",
    "",
    "$chkStartMenu = New-Object System.Windows.Forms.CheckBox",
    "$chkStartMenu.Text = 'Add to Windows Start Menu Programs'",
    "$chkStartMenu.Checked = $true",
    "$chkStartMenu.Location = New-Object System.Drawing.Point(28, 175)",
    "$chkStartMenu.Size = New-Object System.Drawing.Size(435, 26)",
    "$chkStartMenu.Font = $FontSub",
    "$chkStartMenu.ForeColor = $TextPrimary",
    "$p2.Controls.Add($chkStartMenu)",
    "",
    "$chkLicense = New-Object System.Windows.Forms.CheckBox",
    "$chkLicense.Text = 'I accept the installation settings and browser launcher terms'",
    "$chkLicense.Checked = $true",
    "$chkLicense.Location = New-Object System.Drawing.Point(28, 325)",
    "$chkLicense.Size = New-Object System.Drawing.Size(435, 26)",
    "$chkLicense.Font = $FontSub",
    "$chkLicense.ForeColor = $BrightGreen",
    "$p2.Controls.Add($chkLicense)",
    "",
    "# ── Step 3 Panel: Install Location ──",
    "$p3 = New-Object System.Windows.Forms.Panel",
    "$p3.Dock = [System.Windows.Forms.DockStyle]::Fill",
    "$p3.Visible = $false",
    "",
    "$p3Title = New-Object System.Windows.Forms.Label",
    "$p3Title.Text = 'Choose Install Location'",
    "$p3Title.Location = New-Object System.Drawing.Point(26, 26)",
    "$p3Title.Size = New-Object System.Drawing.Size(442, 30)",
    "$p3Title.Font = $FontTitle",
    "$p3.Controls.Add($p3Title)",
    "",
    "$p3Sub = New-Object System.Windows.Forms.Label",
    "$p3Sub.Text = 'Setup will install Minecraft Mojang AI launcher files and icon in the folder below:'",
    "$p3Sub.Location = New-Object System.Drawing.Point(26, 64)",
    "$p3Sub.Size = New-Object System.Drawing.Size(442, 36)",
    "$p3Sub.Font = $FontSub",
    "$p3Sub.ForeColor = $TextMuted",
    "$p3.Controls.Add($p3Sub)",
    "",
    "$txtPath = New-Object System.Windows.Forms.TextBox",
    "$txtPath.Text = $DefaultInstallDir",
    "$txtPath.Location = New-Object System.Drawing.Point(26, 118)",
    "$txtPath.Size = New-Object System.Drawing.Size(346, 28)",
    "$txtPath.BackColor = $BgCard",
    "$txtPath.ForeColor = $TextPrimary",
    "$txtPath.Font = $FontSub",
    "$p3.Controls.Add($txtPath)",
    "",
    "$btnBrowse = Make-Button 'Browse...' 380 116 88 $false",
    "$p3.Controls.Add($btnBrowse)",
    "",
    "$btnBrowse.Add_Click({",
    "  $dlg = New-Object System.Windows.Forms.FolderBrowserDialog",
    "  $dlg.Description = 'Select install folder for Minecraft Mojang AI'",
    "  $dlg.SelectedPath = $txtPath.Text",
    "  if ($dlg.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) {",
    "    $txtPath.Text = Join-Path $dlg.SelectedPath 'Minecraft Mojang AI'",
    "  }",
    "})",
    "",
    "$p3Info = New-Object System.Windows.Forms.Label",
    '$p3Info.Text = "Space required: ~1.2 MB (Icon, launcher scripts & uninstaller)`r`nLaunches in your default browser (standard window, not standalone app)."',
    "$p3Info.Location = New-Object System.Drawing.Point(26, 175)",
    "$p3Info.Size = New-Object System.Drawing.Size(442, 60)",
    "$p3Info.Font = $FontSub",
    "$p3Info.ForeColor = $TextMuted",
    "$p3.Controls.Add($p3Info)",
    "",
    "# ── Step 4 Panel: Installing ──",
    "$p4 = New-Object System.Windows.Forms.Panel",
    "$p4.Dock = [System.Windows.Forms.DockStyle]::Fill",
    "$p4.Visible = $false",
    "",
    "$p4Title = New-Object System.Windows.Forms.Label",
    "$p4Title.Text = 'Installing Minecraft Mojang AI'",
    "$p4Title.Location = New-Object System.Drawing.Point(26, 26)",
    "$p4Title.Size = New-Object System.Drawing.Size(442, 30)",
    "$p4Title.Font = $FontTitle",
    "$p4.Controls.Add($p4Title)",
    "",
    "$p4Status = New-Object System.Windows.Forms.Label",
    "$p4Status.Text = 'Preparing installation...'",
    "$p4Status.Location = New-Object System.Drawing.Point(26, 66)",
    "$p4Status.Size = New-Object System.Drawing.Size(442, 22)",
    "$p4Status.Font = $FontSub",
    "$p4Status.ForeColor = $BrightGreen",
    "$p4.Controls.Add($p4Status)",
    "",
    "$progress = New-Object System.Windows.Forms.ProgressBar",
    "$progress.Location = New-Object System.Drawing.Point(26, 94)",
    "$progress.Size = New-Object System.Drawing.Size(442, 22)",
    "$progress.Minimum = 0",
    "$progress.Maximum = 100",
    "$p4.Controls.Add($progress)",
    "",
    "$txtLog = New-Object System.Windows.Forms.TextBox",
    "$txtLog.Location = New-Object System.Drawing.Point(26, 130)",
    "$txtLog.Size = New-Object System.Drawing.Size(442, 230)",
    "$txtLog.Multiline = $true",
    "$txtLog.ReadOnly = $true",
    "$txtLog.ScrollBars = [System.Windows.Forms.ScrollBars]::Vertical",
    "$txtLog.BackColor = [System.Drawing.Color]::FromArgb(12, 15, 18)",
    "$txtLog.ForeColor = [System.Drawing.Color]::FromArgb(168, 224, 156)",
    "$txtLog.Font = $FontMono",
    "$p4.Controls.Add($txtLog)",
    "",
    "# ── Step 5 Panel: Complete ──",
    "$p5 = New-Object System.Windows.Forms.Panel",
    "$p5.Dock = [System.Windows.Forms.DockStyle]::Fill",
    "$p5.Visible = $false",
    "",
    "$p5Title = New-Object System.Windows.Forms.Label",
    "$p5Title.Text = 'Installation Complete!'",
    "$p5Title.Location = New-Object System.Drawing.Point(26, 26)",
    "$p5Title.Size = New-Object System.Drawing.Size(442, 30)",
    "$p5Title.Font = $FontTitle",
    "$p5Title.ForeColor = $BrightGreen",
    "$p5.Controls.Add($p5Title)",
    "",
    "$p5Desc = New-Object System.Windows.Forms.Label",
    '$p5Desc.Text = "Minecraft Mojang AI has been installed on your computer with the Minecraft Java Edition icon.`r`n`r`nDesktop and Start Menu shortcuts are ready, and Minecraft Mojang AI is registered in Windows Installed Apps."',
    "$p5Desc.Location = New-Object System.Drawing.Point(26, 72)",
    "$p5Desc.Size = New-Object System.Drawing.Size(442, 90)",
    "$p5Desc.Font = $FontSub",
    "$p5Desc.ForeColor = $TextPrimary",
    "$p5.Controls.Add($p5Desc)",
    "",
    "$chkRunNow = New-Object System.Windows.Forms.CheckBox",
    "$chkRunNow.Text = 'Launch Minecraft Mojang AI now'",
    "$chkRunNow.Checked = $true",
    "$chkRunNow.Location = New-Object System.Drawing.Point(26, 185)",
    "$chkRunNow.Size = New-Object System.Drawing.Size(420, 28)",
    "$chkRunNow.Font = $FontBold",
    "$chkRunNow.ForeColor = $TextPrimary",
    "$p5.Controls.Add($chkRunNow)",
    "",
    "$contentPanel.Controls.AddRange(@($p1, $p2, $p3, $p4, $p5))",
    "",
    "$script:currentStep = 1",
    "$script:installTick = 0",
    "$script:finalTargetDir = $DefaultInstallDir",
    "",
    "function Show-WizardStep([int]$s) {",
    "  $script:currentStep = $s",
    "  $p1.Visible = ($s -eq 1)",
    "  $p2.Visible = ($s -eq 2)",
    "  $p3.Visible = ($s -eq 3)",
    "  $p4.Visible = ($s -eq 4)",
    "  $p5.Visible = ($s -eq 5)",
    "",
    "  for ($i = 0; $i -lt $stepLabels.Count; $i++) {",
    "    $idx = $i + 1",
    "    if ($idx -eq $s) {",
    "      $stepLabels[$i].ForeColor = [System.Drawing.Color]::White",
    "      $stepLabels[$i].Font = $FontBold",
    "    } elseif ($idx -lt $s -or $s -eq 5) {",
    "      $stepLabels[$i].ForeColor = $BrightGreen",
    "      $stepLabels[$i].Font = $FontSub",
    "    } else {",
    "      $stepLabels[$i].ForeColor = $TextDim",
    "      $stepLabels[$i].Font = $FontSub",
    "    }",
    "  }",
    "",
    "  $btnQuick.Visible  = ($s -eq 1)",
    "  $btnBack.Visible   = ($s -ge 2 -and $s -le 3)",
    "  $btnNext.Visible   = ($s -le 3)",
    "  $btnCancel.Visible = ($s -le 4)",
    "  $btnCancel.Enabled = ($s -ne 4)",
    "  $btnFinish.Visible = ($s -eq 5)",
    "  $btnNext.Text = if ($s -eq 3) { 'Install' } else { 'Next >' }",
    "}",
    "",
    "function Add-Log([string]$msg) {",
    "  $txtLog.AppendText($msg + \"`r`n\")",
    "  $p4Status.Text = $msg",
    "}",
    "",
    "$installTimer = New-Object System.Windows.Forms.Timer",
    "$installTimer.Interval = 220",
    "$installTimer.Add_Tick({",
    "  $script:installTick++",
    "  $dir = $script:finalTargetDir",
    "  $icoOut = Join-Path $dir 'app.ico'",
    "  $vbsOut = Join-Path $dir 'Launch Minecraft Mojang AI.vbs'",
    "  $uninstOut = Join-Path $dir 'Uninstall.cmd'",
    "  $desktopLnk = Join-Path ([Environment]::GetFolderPath('Desktop')) 'Minecraft Mojang AI.lnk'",
    "  $startLnk = Join-Path ([Environment]::GetFolderPath('Programs')) 'Minecraft Mojang AI.lnk'",
    "",
    "  switch ($script:installTick) {",
    "    1 {",
    "      $progress.Value = 15",
    "      Add-Log \"Creating install folder: $dir\"",
    "      New-Item -ItemType Directory -Path $dir -Force | Out-Null",
    "    }",
    "    2 {",
    "      $progress.Value = 35",
    "      Add-Log 'Writing Minecraft Java Edition grass block icon (app.ico)...'",
    "      [System.IO.File]::WriteAllBytes($icoOut, $icoBytes)",
    "    }",
    "    3 {",
    "      $progress.Value = 55",
    "      Add-Log 'Writing launcher script (browser window mode)...'",
    "      $vbsContent = 'CreateObject(\"Shell.Application\").ShellExecute \"' + $AppUrl + '\", \"\", \"\", \"open\", 1'",
    "      Set-Content -LiteralPath $vbsOut -Value $vbsContent -Encoding ASCII",
    "    }",
    "    4 {",
    "      $progress.Value = 72",
    "      Add-Log 'Creating uninstaller & Windows Apps registration...'",
    "      $uninstLines = @(",
    "        '@echo off',",
    "        'setlocal',",
    "        ('del /f /q \"' + $desktopLnk + '\" 2>nul'),",
    "        ('del /f /q \"' + $startLnk + '\" 2>nul'),",
    "        'reg delete \"HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MinecraftMojangAI\" /f >nul 2>&1',",
    "        'set \"TARGET_DIR=%~dp0\"',",
    "        'start \"\" /min powershell.exe -NoProfile -WindowStyle Hidden -Command \"Start-Sleep 1; $p = $env:TARGET_DIR.TrimEnd([char]92); if ($p.Length -gt 6 -and (Test-Path -LiteralPath (Join-Path $p ''app.ico''))) { Remove-Item -LiteralPath $p -Recurse -Force -ErrorAction SilentlyContinue }\"',",
    "        'echo Minecraft Mojang AI uninstalled.'",
    "      )",
    "      Set-Content -LiteralPath $uninstOut -Value $uninstLines -Encoding ASCII",
    "      $regPath = 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\MinecraftMojangAI'",
    "      New-Item -Path $regPath -Force | Out-Null",
    "      Set-ItemProperty -Path $regPath -Name 'DisplayName' -Value $AppName",
    "      Set-ItemProperty -Path $regPath -Name 'DisplayVersion' -Value $AppVersion",
    "      Set-ItemProperty -Path $regPath -Name 'Publisher' -Value 'Mojang AI'",
    "      Set-ItemProperty -Path $regPath -Name 'DisplayIcon' -Value \"$icoOut,0\"",
    "      Set-ItemProperty -Path $regPath -Name 'InstallLocation' -Value $dir",
    "      Set-ItemProperty -Path $regPath -Name 'UninstallString' -Value ('\"' + $uninstOut + '\"')",
    "      Set-ItemProperty -Path $regPath -Name 'NoModify' -Value 1 -Type DWord",
    "      Set-ItemProperty -Path $regPath -Name 'NoRepair' -Value 1 -Type DWord",
    "    }",
    "    5 {",
    "      $progress.Value = 88",
    "      $ws = New-Object -ComObject WScript.Shell",
    "      if ($chkDesktop.Checked) {",
    "        Add-Log 'Pinning Desktop shortcut with Java Edition icon...'",
    "        $sc = $ws.CreateShortcut($desktopLnk)",
    "        $sc.TargetPath = 'wscript.exe'",
    "        $sc.Arguments = '//B //Nologo \"' + $vbsOut + '\"'",
    "        $sc.WorkingDirectory = $dir",
    "        $sc.IconLocation = \"$icoOut,0\"",
    "        $sc.Description = 'Launch Minecraft Mojang AI'",
    "        $sc.Save()",
    "      }",
    "      if ($chkStartMenu.Checked) {",
    "        Add-Log 'Adding Start Menu shortcut...'",
    "        $sc2 = $ws.CreateShortcut($startLnk)",
    "        $sc2.TargetPath = 'wscript.exe'",
    "        $sc2.Arguments = '//B //Nologo \"' + $vbsOut + '\"'",
    "        $sc2.WorkingDirectory = $dir",
    "        $sc2.IconLocation = \"$icoOut,0\"",
    "        $sc2.Description = 'Launch Minecraft Mojang AI'",
    "        $sc2.Save()",
    "      }",
    "    }",
    "    6 {",
    "      $progress.Value = 100",
    "      Add-Log 'Installation complete!'",
    "      $installTimer.Stop()",
    "      Show-WizardStep 5",
    "    }",
    "  }",
    "})",
    "",
    "function Begin-Install {",
    "  $rawPath = ($txtPath.Text -replace '[\"`r`n;]', '').Trim()",
    "  $candidate = $DefaultInstallDir",
    "  if ($rawPath) {",
    "    try {",
    "      if ([System.IO.Path]::IsPathRooted($rawPath)) {",
    "        $full = [System.IO.Path]::GetFullPath($rawPath).TrimEnd('\\')",
    "        $leaf = [System.IO.Path]::GetFileName($full)",
    "        if (-not $leaf -or $leaf -ne 'Minecraft Mojang AI') {",
    "          $candidate = Join-Path $full 'Minecraft Mojang AI'",
    "        } else {",
    "          $candidate = $full",
    "        }",
    "      }",
    "    } catch {",
    "      $candidate = $DefaultInstallDir",
    "    }",
    "  }",
    "  $txtPath.Text = $candidate",
    "  $script:finalTargetDir = $candidate",
    "  $script:installTick = 0",
    "  $progress.Value = 0",
    "  $txtLog.Clear()",
    "  Show-WizardStep 4",
    "  $installTimer.Start()",
    "}",
    "",
    "$btnQuick.Add_Click({ Begin-Install })",
    "$btnBack.Add_Click({ if ($script:currentStep -gt 1) { Show-WizardStep ($script:currentStep - 1) } })",
    "$btnNext.Add_Click({",
    "  if ($script:currentStep -eq 2 -and -not $chkLicense.Checked) {",
    "    [System.Windows.Forms.MessageBox]::Show('Please accept the installation settings to continue.', 'Minecraft Mojang AI Setup') | Out-Null",
    "    return",
    "  }",
    "  if ($script:currentStep -lt 3) { Show-WizardStep ($script:currentStep + 1) }",
    "  elseif ($script:currentStep -eq 3) { Begin-Install }",
    "})",
    "$btnCancel.Add_Click({ $form.Close() })",
    "$btnFinish.Add_Click({",
    "  if ($chkRunNow.Checked) {",
    "    Start-Process $AppUrl",
    "  }",
    "  $form.Close()",
    "})",
    "",
    "$form.Add_FormClosed({",
    "  if ($PSCommandPath -and (Test-Path -LiteralPath $PSCommandPath)) {",
    "    Remove-Item -LiteralPath $PSCommandPath -Force -ErrorAction SilentlyContinue",
    "  }",
    "})",
    "",
    "Show-WizardStep 1",
    "[void]$form.ShowDialog()",
  ].join("\n");

  return buildWindowsExe(psScript);
}

/**
 * Generates a native macOS installer script (.command) using built-in osascript dialogs & sips
 * to create ~/Applications/Minecraft Mojang AI.app with the Minecraft Java Edition icon.
 */
export function buildMacInstallerCommand(appOrigin: string): string {
  const launchUrl = `${appOrigin}/?installed=1`;
  const pngBase64Wrapped = wrapBase64(getPngBase64(), 100);

  return `#!/bin/bash
set -e

APP_URL="${launchUrl}"
APP_NAME="Minecraft Mojang AI"

osascript -e 'display dialog "Welcome to the Minecraft Mojang AI Setup Wizard.\\n\\nThis installer will create Minecraft Mojang AI.app in your Applications folder with the Minecraft Java Edition icon." with title "Minecraft Mojang AI Setup" buttons {"Cancel", "Next >"} default button "Next >"' >/dev/null

TARGET_PARENT=$(osascript -e 'POSIX path of (choose folder with prompt "Choose where to install Minecraft Mojang AI.app:" default location (path to applications folder from user domain))' 2>/dev/null || echo "$HOME/Applications/")
TARGET_PARENT="\${TARGET_PARENT%/}"
if [ -z "$TARGET_PARENT" ]; then
  TARGET_PARENT="$HOME/Applications"
fi

APP_DIR="$TARGET_PARENT/$APP_NAME.app"
mkdir -p "$APP_DIR/Contents/MacOS" "$APP_DIR/Contents/Resources"

ICON_TMP_PNG=$(mktemp /tmp/mma_icon_XXXXXX.png)
cat << 'EOF_PNG' | base64 -d > "$ICON_TMP_PNG"
${pngBase64Wrapped}
EOF_PNG

ICONSET_DIR=$(mktemp -d /tmp/mma_iconset_XXXXXX.iconset)
if command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
  sips -z 16 16     "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_16x16.png" >/dev/null 2>&1 || true
  sips -z 32 32     "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_16x16@2x.png" >/dev/null 2>&1 || true
  sips -z 32 32     "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_32x32.png" >/dev/null 2>&1 || true
  sips -z 64 64     "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_32x32@2x.png" >/dev/null 2>&1 || true
  sips -z 128 128   "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_128x128.png" >/dev/null 2>&1 || true
  sips -z 256 256   "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_128x128@2x.png" >/dev/null 2>&1 || true
  sips -z 256 256   "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_256x256.png" >/dev/null 2>&1 || true
  sips -z 512 512   "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_256x256@2x.png" >/dev/null 2>&1 || true
  sips -z 512 512   "$ICON_TMP_PNG" --out "$ICONSET_DIR/icon_512x512.png" >/dev/null 2>&1 || true
  iconutil -c icns "$ICONSET_DIR" -o "$APP_DIR/Contents/Resources/AppIcon.icns" >/dev/null 2>&1 || cp "$ICON_TMP_PNG" "$APP_DIR/Contents/Resources/AppIcon.png"
else
  cp "$ICON_TMP_PNG" "$APP_DIR/Contents/Resources/AppIcon.png"
fi
rm -rf "$ICON_TMP_PNG" "$ICONSET_DIR"

cat > "$APP_DIR/Contents/Info.plist" << 'EOF_PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>Minecraft Mojang AI</string>
  <key>CFBundleDisplayName</key>
  <string>Minecraft Mojang AI</string>
  <key>CFBundleIdentifier</key>
  <string>com.mojangai.desktop</string>
  <key>CFBundleVersion</key>
  <string>1.0.0</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleExecutable</key>
  <string>launch</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
</dict>
</plist>
EOF_PLIST

cat > "$APP_DIR/Contents/MacOS/launch" << EOF_LAUNCH
#!/bin/bash
open "$APP_URL"
EOF_LAUNCH
chmod +x "$APP_DIR/Contents/MacOS/launch"

CHOICE=$(osascript -e "button returned of (display dialog \\"Minecraft Mojang AI has been installed to:\\n$APP_DIR\\" with title \\"Installation Complete\\" buttons {\\"Done\\", \\"Launch Now\\"} default button \\"Launch Now\\")" 2>/dev/null || echo "Launch Now")
if [ "$CHOICE" = "Launch Now" ]; then
  open "$APP_DIR"
fi
`;
}

/**
 * Generates a Linux desktop installer (.sh) using zenity/kdialog/python3 tkinter outside the browser.
 */
export function buildLinuxInstallerSh(appOrigin: string): string {
  const launchUrl = `${appOrigin}/?installed=1`;
  const pngBase64Wrapped = wrapBase64(getPngBase64(), 100);

  return `#!/usr/bin/env bash
set -e

APP_URL="${launchUrl}"
APP_NAME="Minecraft Mojang AI"
ICON_DIR="$HOME/.local/share/icons/hicolor/512x512/apps"
APPS_DIR="$HOME/.local/share/applications"
ICON_PATH="$ICON_DIR/minecraft-mojang-ai.png"
DESKTOP_PATH="$APPS_DIR/minecraft-mojang-ai.desktop"

confirm_install() {
  if command -v zenity >/dev/null 2>&1; then
    zenity --question --title="Minecraft Mojang AI Setup" --width=420 \\
      --text="Welcome to the Minecraft Mojang AI Setup Wizard.\\n\\nInstall Desktop & App Menu launcher with the Minecraft Java Edition icon?" \\
      --ok-label="Install" --cancel-label="Cancel"
  elif command -v kdialog >/dev/null 2>&1; then
    kdialog --title "Minecraft Mojang AI Setup" --yesno "Install Minecraft Mojang AI launcher with the Minecraft Java Edition icon?"
  else
    echo "=========================================="
    echo "  Minecraft Mojang AI Setup Wizard (Linux)"
    echo "=========================================="
    read -r -p "Install Minecraft Mojang AI launcher now? [Y/n] " ans
    case "$ans" in
      [nN]*) exit 0 ;;
    esac
  fi
}

confirm_install

mkdir -p "$ICON_DIR" "$APPS_DIR"

cat << 'EOF_PNG' | base64 -d > "$ICON_PATH"
${pngBase64Wrapped}
EOF_PNG

cat > "$DESKTOP_PATH" << EOF_DESKTOP
[Desktop Entry]
Version=1.0
Type=Application
Name=$APP_NAME
Comment=Minecraft Assistant, Learn Studio & Play Sandbox
Exec=xdg-open "$APP_URL"
Icon=$ICON_PATH
Terminal=false
Categories=Game;Utility;
EOF_DESKTOP
chmod +x "$DESKTOP_PATH"

if [ -d "$HOME/Desktop" ]; then
  cp "$DESKTOP_PATH" "$HOME/Desktop/Minecraft Mojang AI.desktop"
  chmod +x "$HOME/Desktop/Minecraft Mojang AI.desktop"
fi

if command -v update-desktop-database >/dev/null 2>&1; then
  update-desktop-database "$APPS_DIR" >/dev/null 2>&1 || true
fi

if command -v zenity >/dev/null 2>&1; then
  if zenity --question --title="Installation Complete" --width=420 \\
    --text="Minecraft Mojang AI is installed! Launch it now?" --ok-label="Launch Now" --cancel-label="Finish"; then
    xdg-open "$APP_URL" >/dev/null 2>&1 &
  fi
else
  echo "Installed Minecraft Mojang AI to $DESKTOP_PATH"
  xdg-open "$APP_URL" >/dev/null 2>&1 || true
fi
`;
}

/**
 * Generates an Apple iOS WebClip profile (.mobileconfig) with embedded Java Edition icon
 * and FullScreen=false so it opens in Safari (non-standalone).
 */
export function buildIosWebClipProfile(appOrigin: string): string {
  const launchUrl = `${appOrigin}/?installed=1`;
  const iconB64 = wrapBase64(getApplePngBase64(), 76);

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <false/>
      <key>Icon</key>
      <data>
${iconB64}
      </data>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>MC Mojang AI</string>
      <key>PayloadDescription</key>
      <string>Installs Minecraft Mojang AI shortcut on your Home Screen with the Java Edition icon.</string>
      <key>PayloadDisplayName</key>
      <string>Minecraft Mojang AI</string>
      <key>PayloadIdentifier</key>
      <string>com.mojangai.webclip.v1</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>9B8E4C72-4F55-42C9-B88B-19A0A1B41E01</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${launchUrl}</string>
    </dict>
  </array>
  <key>PayloadDisplayName</key>
  <string>Minecraft Mojang AI Installer</string>
  <key>PayloadIdentifier</key>
  <string>com.mojangai.profile.v1</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>9B8E4C72-4F55-42C9-B88B-19A0A1B41E00</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}
