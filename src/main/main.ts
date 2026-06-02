import { app, BrowserWindow, ipcMain, dialog, nativeTheme } from 'electron';
import * as path from 'path';
import { Client, SFTPWrapper, ClientChannel, SFTPItem } from 'ssh2';
import * as fs from 'fs';
import * as os from 'os';

// Путь к файлу конфигурации подключений
const CONFIG_DIR = path.join(os.homedir(), '.kite');
const CONNECTIONS_FILE = path.join(CONFIG_DIR, 'connections.json');
const SETTINGS_FILE = path.join(CONFIG_DIR, 'settings.json');

// Убедимся, что директория существует
if (!fs.existsSync(CONFIG_DIR)) {
  fs.mkdirSync(CONFIG_DIR, { recursive: true });
}

// Хранилище активных SSH-соединений
const activeConnections = new Map<string, Client>();

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 900,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 20, y: 20 },
    vibrancy: 'sidebar',
    visualEffectState: 'active',
    backgroundColor: '#00000000',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  // Загрузка интерфейса
  if (process.env.VITE_DEV_SERVER_URL) {
    win.loadURL(process.env.VITE_DEV_SERVER_URL);
    win.webContents.openDevTools();
  } else {
    win.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  win.once('ready-to-show', () => {
    win.show();
  });

  return win;
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  // Закрываем все SSH соединения
  activeConnections.forEach((client) => {
    client.end();
  });
  activeConnections.clear();

  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// IPC обработчики

// Получение сохранённых подключений
ipcMain.handle('get-connections', () => {
  try {
    if (fs.existsSync(CONNECTIONS_FILE)) {
      const data = fs.readFileSync(CONNECTIONS_FILE, 'utf-8');
      return JSON.parse(data);
    }
    return [];
  } catch (error) {
    console.error('Error reading connections:', error);
    return [];
  }
});

// Сохранение подключений
ipcMain.handle('save-connections', (_, connections: any[]) => {
  try {
    fs.writeFileSync(CONNECTIONS_FILE, JSON.stringify(connections, null, 2));
    return true;
  } catch (error) {
    console.error('Error saving connections:', error);
    return false;
  }
});

// Получение настроек
ipcMain.handle('get-settings', () => {
  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const data = fs.readFileSync(SETTINGS_FILE, 'utf-8');
      return JSON.parse(data);
    }
    return { theme: 'system', fontSize: 14, fontFamily: 'SF Mono, Menlo, monospace' };
  } catch (error) {
    return { theme: 'system', fontSize: 14, fontFamily: 'SF Mono, Menlo, monospace' };
  }
});

// Сохранение настроек
ipcMain.handle('save-settings', (_, settings: any) => {
  try {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2));
    return true;
  } catch (error) {
    return false;
  }
});

// SSH подключение
ipcMain.handle('ssh-connect', async (_, config: any) => {
  return new Promise((resolve, reject) => {
    const conn = new Client();
    const id = `${config.host}:${config.port}-${Date.now()}`;

    conn.on('ready', () => {
      activeConnections.set(id, conn);
      resolve({ success: true, id, message: 'Connected successfully' });
    });

    conn.on('error', (err: Error) => {
      reject({ success: false, message: err.message });
    });

    conn.on('close', () => {
      activeConnections.delete(id);
    });

    const connectConfig: any = {
      host: config.host,
      port: config.port || 22,
      username: config.username,
      readyTimeout: 20000,
    };

    if (config.authType === 'password') {
      connectConfig.password = config.password;
    } else if (config.authType === 'key') {
      connectConfig.privateKey = fs.readFileSync(config.keyPath);
      if (config.keyPassphrase) {
        connectConfig.passphrase = config.keyPassphrase;
      }
    } else if (config.authType === 'agent') {
      connectConfig.agent = process.env.SSH_AUTH_SOCK || '/private/tmp/com.apple.launchd.*/Listeners';
    }

    conn.connect(connectConfig);
  });
});

// SFTP операции
ipcMain.handle('sftp-list', async (_, connectionId: string, path: string) => {
  return new Promise((resolve, reject) => {
    const conn = activeConnections.get(connectionId);
    if (!conn) {
      reject({ success: false, message: 'Connection not found' });
      return;
    }

    conn.sftp((err: Error | null, sftp: SFTPWrapper) => {
      if (err) {
        reject({ success: false, message: err.message });
        return;
      }

      sftp.readdir(path, (err: Error | null, list: SFTPItem[]) => {
        if (err) {
          reject({ success: false, message: err.message });
          return;
        }

        const files = list.map((item: SFTPItem) => ({
          name: item.filename,
          type: (item.attrs.mode & 0o40000) === 0o40000 ? 'directory' : 'file',
          size: item.attrs.size,
          modifyTime: item.attrs.mtime * 1000,
          permissions: item.attrs.mode,
        }));

        resolve({ success: true, files });
      });
    });
  });
});

// Выполнение команды через SSH
ipcMain.handle('ssh-exec', async (_, connectionId: string, command: string) => {
  return new Promise((resolve, reject) => {
    const conn = activeConnections.get(connectionId);
    if (!conn) {
      reject({ success: false, message: 'Connection not found' });
      return;
    }

    conn.exec(command, (err: Error | null, stream: ClientChannel) => {
      if (err) {
        reject({ success: false, message: err.message });
        return;
      }

      let stdout = '';
      let stderr = '';

      stream.on('data', (data: Buffer) => {
        stdout += data.toString();
      });

      stream.stderr.on('data', (data: Buffer) => {
        stderr += data.toString();
      });

      stream.on('close', () => {
        resolve({ success: true, stdout, stderr });
      });
    });
  });
});

// Отключение
ipcMain.handle('ssh-disconnect', (_, connectionId: string) => {
  const conn = activeConnections.get(connectionId);
  if (conn) {
    conn.end();
    activeConnections.delete(connectionId);
  }
  return { success: true };
});

// Выбор файла ключа
ipcMain.handle('select-key-file', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'SSH Keys', extensions: ['pem', 'key', 'ppk', ''] },
      { name: 'All Files', extensions: ['*'] }
    ]
  });

  if (!result.canceled && result.filePaths.length > 0) {
    return { success: true, path: result.filePaths[0] };
  }
  return { success: false };
});

// Получение системной темы
ipcMain.handle('get-system-theme', () => {
  return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
});
