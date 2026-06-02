const { app, BrowserWindow, ipcMain, dialog, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { Client } = require('ssh2');

const CONFIG_DIR = path.join(os.homedir(), 'Library', 'Application Support', 'Kite');
const CONNECTIONS_FILE = path.join(CONFIG_DIR, 'connections.json');

let mainWindow;
let activeSessions = new Map();

function ensureConfigDir() {
    if (!fs.existsSync(CONFIG_DIR)) {
        fs.mkdirSync(CONFIG_DIR, { recursive: true });
    }
}

function loadConnections() {
    ensureConfigDir();
    if (fs.existsSync(CONNECTIONS_FILE)) {
        try {
            return JSON.parse(fs.readFileSync(CONNECTIONS_FILE, 'utf8'));
        } catch (e) {
            return [];
        }
    }
    return [];
}

function saveConnections(connections) {
    ensureConfigDir();
    fs.writeFileSync(CONNECTIONS_FILE, JSON.stringify(connections, null, 2));
}

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1400,
        height: 900,
        minWidth: 900,
        minHeight: 600,
        titleBarStyle: 'hiddenInset',
        trafficLightPosition: { x: 16, y: 16 },
        vibrancy: 'sidebar',
        backgroundColor: '#1a1a2e',
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js')
        },
        icon: path.join(__dirname, '..', 'assets', 'icon.png')
    });

    mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

    const template = [
        {
            label: 'Kite',
            submenu: [
                { role: 'about', label: 'About Kite' },
                { type: 'separator' },
                { role: 'quit' }
            ]
        },
        {
            label: 'File',
            submenu: [
                {
                    label: 'New Connection',
                    accelerator: 'Cmd+N',
                    click: () => mainWindow.webContents.send('menu-new-connection')
                },
                {
                    label: 'Import Connections',
                    accelerator: 'Cmd+O',
                    click: async () => {
                        const result = await dialog.showOpenDialog(mainWindow, {
                            properties: ['openFile'],
                            filters: [{ name: 'Kite Connections', extensions: ['kite'] }]
                        });
                        if (!result.canceled) {
                            try {
                                const data = fs.readFileSync(result.filePaths[0], 'utf8');
                                const connections = JSON.parse(data);
                                saveConnections(connections);
                                mainWindow.webContents.send('connections-imported', connections);
                            } catch (e) {
                                dialog.showErrorBox('Import Error', e.message);
                            }
                        }
                    }
                },
                {
                    label: 'Export Connections',
                    accelerator: 'Cmd+Shift+S',
                    click: async () => {
                        const result = await dialog.showSaveDialog(mainWindow, {
                            defaultPath: 'kite-connections.kite',
                            filters: [{ name: 'Kite Connections', extensions: ['kite'] }]
                        });
                        if (!result.canceled) {
                            const connections = loadConnections();
                            fs.writeFileSync(result.filePath, JSON.stringify(connections, null, 2));
                        }
                    }
                }
            ]
        },
        {
            label: 'Edit',
            submenu: [
                { role: 'undo' },
                { role: 'redo' },
                { type: 'separator' },
                { role: 'cut' },
                { role: 'copy' },
                { role: 'paste' }
            ]
        },
        {
            label: 'View',
            submenu: [
                { role: 'reload' },
                { role: 'toggleDevTools' },
                { type: 'separator' },
                { role: 'resetZoom' },
                { role: 'zoomIn' },
                { role: 'zoomOut' }
            ]
        },
        {
            label: 'Window',
            submenu: [
                { role: 'minimize' },
                { role: 'close' }
            ]
        }
    ];

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

// IPC Handlers
ipcMain.handle('get-connections', () => loadConnections());

ipcMain.handle('save-connections', (event, connections) => {
    saveConnections(connections);
    return true;
});

ipcMain.handle('connect-ssh', async (event, connection) => {
    const sessionId = Date.now().toString();

    return new Promise((resolve, reject) => {
        const conn = new Client();

        conn.on('ready', () => {
            activeSessions.set(sessionId, { conn, connection, sftp: null });

            conn.shell({ term: 'xterm-256color', cols: 120, rows: 30 }, (err, stream) => {
                if (err) {
                    reject(err.message);
                    return;
                }

                activeSessions.get(sessionId).stream = stream;

                stream.on('data', (data) => {
                    mainWindow.webContents.send('ssh-data', { sessionId, data: data.toString('utf8') });
                });

                stream.on('close', () => {
                    mainWindow.webContents.send('ssh-close', { sessionId });
                    activeSessions.delete(sessionId);
                });

                resolve({ sessionId, success: true });
            });
        });

        conn.on('error', (err) => reject(err.message));

        const connectConfig = {
            host: connection.host,
            port: connection.port || 22,
            username: connection.username,
            readyTimeout: 20000,
            algorithms: {
                kex: ['curve25519-sha256', 'ecdh-sha2-nistp256', 'diffie-hellman-group14-sha256'],
                cipher: ['aes256-gcm@openssh.com', 'aes128-gcm@openssh.com', 'aes256-ctr', 'aes192-ctr', 'aes128-ctr'],
                serverHostKey: ['ssh-ed25519', 'ecdsa-sha2-nistp256', 'rsa-sha2-512', 'rsa-sha2-256']
            }
        };

        if (connection.authType === 'password') {
            connectConfig.password = connection.password;
        } else if (connection.authType === 'key') {
            connectConfig.privateKey = fs.readFileSync(connection.privateKeyPath);
            if (connection.passphrase) connectConfig.passphrase = connection.passphrase;
        }

        conn.connect(connectConfig);
    });
});

ipcMain.handle('ssh-input', (event, { sessionId, data }) => {
    const session = activeSessions.get(sessionId);
    if (session && session.stream) session.stream.write(data);
});

ipcMain.handle('disconnect-ssh', (event, { sessionId }) => {
    const session = activeSessions.get(sessionId);
    if (session) {
        session.conn.end();
        activeSessions.delete(sessionId);
    }
});

ipcMain.handle('resize-terminal', (event, { sessionId, cols, rows }) => {
    const session = activeSessions.get(sessionId);
    if (session && session.stream) {
        session.stream.setWindow(rows, cols, 0, 0);
    }
});

// Get or create cached SFTP for session
function getSFTP(sessionId) {
    return new Promise((resolve, reject) => {
        const session = activeSessions.get(sessionId);
        if (!session) { reject('Session not found'); return; }

        if (session.sftp) {
            resolve(session.sftp);
            return;
        }

        session.conn.sftp((err, sftp) => {
            if (err) { reject(err.message); return; }
            session.sftp = sftp;
            resolve(sftp);
        });
    });
}

// SFTP Handlers
ipcMain.handle('sftp-list', async (event, { sessionId, path: remotePath }) => {
    try {
        const sftp = await getSFTP(sessionId);
        return new Promise((resolve, reject) => {
            sftp.readdir(remotePath || '.', (err, list) => {
                if (err) { reject(err.message); return; }

                const files = list.map(item => ({
                    name: item.filename,
                    size: item.attrs.size,
                    isDirectory: (item.attrs.mode & 0o170000) === 0o040000,
                    modified: item.attrs.mtime * 1000,
                    permissions: (item.attrs.mode & 0o777).toString(8).padStart(3, '0')
                }));

                resolve(files.sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name)));
            });
        });
    } catch (e) {
        throw e;
    }
});

// Editor: open file — creates if not exists (like nano)
ipcMain.handle('editor-open', async (event, { sessionId, filePath, isSudo }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.readFile(filePath, 'utf8', (err, data) => {
            if (err) {
                // File doesn't exist — create empty (like nano does)
                if (err.code === 2 || err.message.includes('No such file')) {
                    resolve({ content: '', filePath, isSudo, isNew: true });
                } else {
                    reject(err.message);
                }
            } else {
                resolve({ content: data.toString(), filePath, isSudo, isNew: false });
            }
        });
    });
});

ipcMain.handle('editor-save', async (event, { sessionId, filePath, content, isSudo }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.writeFile(filePath, content, 'utf8', (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-download', async (event, { sessionId, remotePath, localPath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.fastGet(remotePath, localPath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-upload', async (event, { sessionId, localPath, remotePath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.fastPut(localPath, remotePath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-mkdir', async (event, { sessionId, remotePath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.mkdir(remotePath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-rmdir', async (event, { sessionId, remotePath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.rmdir(remotePath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-unlink', async (event, { sessionId, remotePath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.unlink(remotePath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

ipcMain.handle('sftp-rename', async (event, { sessionId, oldPath, newPath }) => {
    const sftp = await getSFTP(sessionId);
    return new Promise((resolve, reject) => {
        sftp.rename(oldPath, newPath, (err) => {
            if (err) reject(err.message);
            else resolve(true);
        });
    });
});

// Local file handlers — FIX: resolve relative paths properly
ipcMain.handle('local-list', async (event, dirPath) => {
    let targetPath;
    if (!dirPath || dirPath === '~') {
        targetPath = os.homedir();
    } else if (dirPath.startsWith('/')) {
        targetPath = dirPath;
    } else {
        // Relative path — resolve from home
        targetPath = path.join(os.homedir(), dirPath);
    }

    if (!fs.existsSync(targetPath)) {
        // Try as absolute
        if (fs.existsSync(dirPath)) {
            targetPath = dirPath;
        } else {
            throw new Error(`Path not found: ${targetPath}`);
        }
    }

    const items = fs.readdirSync(targetPath, { withFileTypes: true });
    return items.map(item => {
        const fullPath = path.join(targetPath, item.name);
        const stat = fs.statSync(fullPath);
        return {
            name: item.name,
            isDirectory: item.isDirectory(),
            size: item.isFile() ? stat.size : 0,
            modified: stat.mtime.getTime()
        };
    }).sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));
});

ipcMain.handle('local-readfile', async (event, filePath) => {
    const targetPath = filePath.startsWith('/') ? filePath : path.join(os.homedir(), filePath);
    return fs.readFileSync(targetPath, 'utf8');
});

ipcMain.handle('local-writefile', async (event, { filePath, content }) => {
    const targetPath = filePath.startsWith('/') ? filePath : path.join(os.homedir(), filePath);
    fs.writeFileSync(targetPath, content, 'utf8');
    return true;
});

ipcMain.handle('local-mkdir', async (event, dirPath) => {
    const targetPath = dirPath.startsWith('/') ? dirPath : path.join(os.homedir(), dirPath);
    fs.mkdirSync(targetPath, { recursive: true });
    return true;
});

ipcMain.handle('local-delete', async (event, targetPath) => {
    const resolvedPath = targetPath.startsWith('/') ? targetPath : path.join(os.homedir(), targetPath);
    const stat = fs.statSync(resolvedPath);
    if (stat.isDirectory()) {
        fs.rmdirSync(resolvedPath, { recursive: true });
    } else {
        fs.unlinkSync(resolvedPath);
    }
    return true;
});

ipcMain.handle('local-rename', async (event, { oldPath, newPath }) => {
    const resolvedOld = oldPath.startsWith('/') ? oldPath : path.join(os.homedir(), oldPath);
    const resolvedNew = newPath.startsWith('/') ? newPath : path.join(os.homedir(), newPath);
    fs.renameSync(resolvedOld, resolvedNew);
    return true;
});

ipcMain.handle('dialog-open', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openFile'] });
    return result.canceled ? null : result.filePaths[0];
});

ipcMain.handle('dialog-save', async () => {
    const result = await dialog.showSaveDialog(mainWindow);
    return result.canceled ? null : result.filePath;
});

ipcMain.handle('dialog-open-dir', async () => {
    const result = await dialog.showOpenDialog(mainWindow, { properties: ['openDirectory'] });
    return result.canceled ? null : result.filePaths[0];
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    activeSessions.forEach((session) => session.conn.end());
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});
