const path = require('path');
const fs = require('fs');
const os = require('os');
const { app, BrowserWindow, ipcMain, screen, Tray, Menu, nativeImage } = require('electron');

const DATA_DIR = path.join(__dirname, 'data');
const STATE_PATH = path.join(DATA_DIR, 'state.json');
fs.mkdirSync(DATA_DIR, { recursive: true });
app.setPath('userData', path.join(DATA_DIR, 'userData'));
app.setPath('sessionData', path.join(DATA_DIR, 'sessionData'));

let mainWindow = null;
let tray = null;

let appState = {
  theme: 'cream', // cream | obsidian | clear
  soundEnabled: true,
  alwaysOnTop: true,
  receiptNo: 42,
  pos: null,
  todos: [
    { id: 't1', text: '把今天最难的 Bug 修掉', done: true, createdAt: Date.now() - 3600000 },
    { id: 't2', text: '喝满 4 杯温水，别久坐', done: false, createdAt: Date.now() - 1800000 },
    { id: 't3', text: '18:00 准点下班去吃顿好的', done: false, createdAt: Date.now() - 900000 }
  ],
  archivedCount: 12
};

function loadState() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
      appState = Object.assign({}, appState, parsed);
    }
  } catch {}
}

function persistState() {
  try {
    fs.writeFileSync(STATE_PATH, JSON.stringify(appState, null, 2), 'utf8');
  } catch {}
}

function createWindow() {
  const area = screen.getPrimaryDisplay().workArea;
  const winW = 410;
  const winH = 680;
  const x = appState.pos && typeof appState.pos.x === 'number' ? appState.pos.x : area.x + area.width - winW - 40;
  const y = appState.pos && typeof appState.pos.y === 'number' ? appState.pos.y : area.y + 40;

  mainWindow = new BrowserWindow({
    title: '',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    x,
    y,
    width: winW,
    height: winH,
    transparent: true,
    frame: false,
    resizable: false,
    skipTaskbar: true,
    alwaysOnTop: appState.alwaysOnTop,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });
  mainWindow.on('page-title-updated', (e) => e.preventDefault());
  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));
}

function createTray() {
  try {
    const iconPath = path.join(__dirname, 'assets', 'icon.png');
    const icon = fs.existsSync(iconPath)
      ? nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
      : nativeImage.createEmpty();
    tray = new Tray(icon);
    tray.setToolTip('Receipt-Cat (R-01) 复古热敏小票待办机');
    const setTheme = (theme) => {
      appState.theme = theme;
      persistState();
      mainWindow && mainWindow.webContents.send('demo-command', { action: 'theme', theme });
    };
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: '显示 Receipt-Cat', click: () => mainWindow && mainWindow.show() },
      { type: 'separator' },
      { label: '机身：奶油复古白', click: () => setTheme('cream') },
      { label: '机身：曜石黑胶', click: () => setTheme('obsidian') },
      { label: '机身：透明探索版', click: () => setTheme('clear') },
      { type: 'separator' },
      { label: '退出 Receipt-Cat', click: () => app.quit() }
    ]));
  } catch {}
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.whenReady().then(() => {
    const verifyArg = process.argv.find((a) => a.startsWith('--verify-shots='));
    if (!verifyArg) loadState();
    createWindow();
    createTray();

    ipcMain.handle('get-state', () => appState);
    ipcMain.handle('save-state', (_e, patch) => {
      if (patch && typeof patch === 'object') {
        appState = Object.assign({}, appState, patch);
        if (typeof patch.alwaysOnTop === 'boolean' && mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.setAlwaysOnTop(appState.alwaysOnTop);
        }
        if (!verifyArg) persistState();
      }
      return appState;
    });

    ipcMain.handle('export-receipt-png', (_e, dataUrl) => {
      try {
        const b64 = String(dataUrl || '').replace(/^data:image\/png;base64,/, '');
        if (!b64) return null;
        const desktop = fs.existsSync('D:\\Users\\Administrator\\Desktop') ? 'D:\\Users\\Administrator\\Desktop' : path.join(os.homedir(), 'Desktop');
        const out = path.join(desktop, `ReceiptCat_小票_${Date.now()}.png`);
        fs.writeFileSync(out, Buffer.from(b64, 'base64'));
        return out;
      } catch {
        return null;
      }
    });

    ipcMain.on('move-window', (_e, { dx, dy }) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const [x, y] = mainWindow.getPosition();
      const nx = Math.round(x + dx);
      const ny = Math.round(y + dy);
      mainWindow.setPosition(nx, ny);
      appState.pos = { x: nx, y: ny };
      if (!verifyArg) persistState();
    });

    ipcMain.on('quit-app', () => app.quit());

    if (verifyArg) {
      const outDir = verifyArg.slice('--verify-shots='.length);
      fs.mkdirSync(outDir, { recursive: true });
      const wait = (ms) => new Promise((r) => setTimeout(r, ms));
      mainWindow.webContents.once('did-finish-load', async () => {
        try {
          await wait(500);
          fs.writeFileSync(path.join(outDir, 'rc_01_cream.png'), (await mainWindow.webContents.capturePage()).toPNG());
          mainWindow.webContents.send('demo-command', { action: 'add-demo', text: '录一条超帅的抖音演示视频' });
          await wait(700);
          fs.writeFileSync(path.join(outDir, 'rc_02_printing.png'), (await mainWindow.webContents.capturePage()).toPNG());
          mainWindow.webContents.send('demo-command', { action: 'theme', theme: 'obsidian' });
          await wait(350);
          fs.writeFileSync(path.join(outDir, 'rc_03_obsidian.png'), (await mainWindow.webContents.capturePage()).toPNG());
          mainWindow.webContents.send('demo-command', { action: 'theme', theme: 'clear' });
          await wait(350);
          fs.writeFileSync(path.join(outDir, 'rc_04_clear.png'), (await mainWindow.webContents.capturePage()).toPNG());
        } finally {
          app.quit();
        }
      });
    }
  });
}
