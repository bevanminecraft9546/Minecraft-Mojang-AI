const { app, BrowserWindow, shell } = require("electron");
const path = require("path");

const DEFAULT_APP_URL =
  "https://ais-pre-yjufutpr5auqhluxdicqhp-1046694243909.asia-northeast1.run.app";
const APP_URL = process.env.MOJANG_AI_URL || DEFAULT_APP_URL;

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 960,
    minHeight: 640,
    title: "Minecraft Mojang AI",
    autoHideMenuBar: true,
    backgroundColor: "#141619",
    icon: path.join(__dirname, "..", "public", "app.ico"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: "deny" };
  });

  win.webContents.on("did-fail-load", () => {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html")).catch(() => {});
  });

  if (APP_URL) {
    win.loadURL(APP_URL).catch(() => {
      win.loadFile(path.join(__dirname, "..", "dist", "index.html")).catch(() => {});
    });
  } else {
    win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

app.whenReady().then(() => {
  createWindow();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});

app.on("activate", () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});
