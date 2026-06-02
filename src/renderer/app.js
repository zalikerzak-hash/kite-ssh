let connections = [];
let activeSessions = new Map();
let currentTab = null;
let terminals = new Map();
let currentRemotePath = new Map();
let currentLocalPath = new Map();
let editorOpen = false;

async function init() {
    connections = await window.kiteAPI.getConnections();
    renderConnectionsList();

    document.getElementById('btnNewConnection').addEventListener('click', showNewConnectionModal);
    document.getElementById('btnCloseModal').addEventListener('click', hideModal);
    document.getElementById('connectionForm').addEventListener('submit', handleSaveConnection);
    document.getElementById('connAuthType').addEventListener('change', handleAuthTypeChange);
    document.getElementById('btnImport').addEventListener('click', handleImport);
    document.getElementById('btnExport').addEventListener('click', handleExport);

    window.kiteAPI.onSSHData(handleSSHData);
    window.kiteAPI.onSSHClose(handleSSHClose);
    window.kiteAPI.onConnectionsImported((data) => {
        connections = data;
        renderConnectionsList();
    });
    window.kiteAPI.onMenuNewConnection(() => showNewConnectionModal());
}

function renderConnectionsList() {
    const list = document.getElementById('connectionsList');
    list.innerHTML = '';

    connections.forEach((conn, index) => {
        const item = document.createElement('div');
        item.className = 'connection-item';
        item.innerHTML = `
            <div class="icon">🖥️</div>
            <div class="info">
                <div class="name">${escapeHtml(conn.name)}</div>
                <div class="host">${escapeHtml(conn.username)}@${escapeHtml(conn.host)}:${conn.port || 22}</div>
            </div>
            <div class="actions">
                <button class="btn-icon" onclick="event.stopPropagation(); connectToServer(${index})" title="Connect">▶</button>
                <button class="btn-icon" onclick="event.stopPropagation(); editConnection(${index})" title="Edit">✏️</button>
                <button class="btn-icon" onclick="event.stopPropagation(); deleteConnection(${index})" title="Delete">🗑️</button>
            </div>
        `;
        item.addEventListener('dblclick', () => connectToServer(index));
        list.appendChild(item);
    });
}

function showNewConnectionModal() {
    document.getElementById('modalTitle').textContent = 'New Connection';
    document.getElementById('connectionForm').reset();
    document.getElementById('connPort').value = '22';
    document.getElementById('passwordGroup').classList.remove('hidden');
    document.getElementById('keyGroup').classList.add('hidden');
    document.getElementById('connectionModal').classList.add('show');
}

function hideModal() {
    document.getElementById('connectionModal').classList.remove('show');
}

function handleAuthTypeChange(e) {
    const isPassword = e.target.value === 'password';
    document.getElementById('passwordGroup').classList.toggle('hidden', !isPassword);
    document.getElementById('keyGroup').classList.toggle('hidden', isPassword);
}

async function handleSaveConnection(e) {
    e.preventDefault();

    const connection = {
        id: Date.now().toString(),
        name: document.getElementById('connName').value,
        host: document.getElementById('connHost').value,
        port: parseInt(document.getElementById('connPort').value) || 22,
        username: document.getElementById('connUsername').value,
        authType: document.getElementById('connAuthType').value,
        password: document.getElementById('connPassword').value,
        privateKeyPath: document.getElementById('connKeyPath').value,
        passphrase: document.getElementById('connPassphrase').value
    };

    connections.push(connection);
    await window.kiteAPI.saveConnections(connections);
    renderConnectionsList();
    hideModal();
    await connectToServer(connections.length - 1);
}

async function connectToServer(index) {
    const connection = connections[index];

    try {
        const result = await window.kiteAPI.connectSSH(connection);
        if (result.success) {
            activeSessions.set(result.sessionId, { connection, index });
            currentRemotePath.set(result.sessionId, '/home/' + connection.username);
            currentLocalPath.set(result.sessionId, '');
            createTab(result.sessionId, connection.name);
            createTerminal(result.sessionId);
            createSFTPPanel(result.sessionId);
        }
    } catch (error) {
        alert('Connection failed: ' + error);
    }
}

function createTab(sessionId, name) {
    const tabs = document.getElementById('tabs');
    const tab = document.createElement('div');
    tab.className = 'tab active';
    tab.dataset.sessionId = sessionId;
    tab.innerHTML = `
        <span>${escapeHtml(name)}</span>
        <span class="close" onclick="closeTab('${sessionId}', event)">×</span>
    `;
    tab.addEventListener('click', () => switchTab(sessionId));

    tabs.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    tabs.appendChild(tab);

    switchTab(sessionId);
}

function switchTab(sessionId) {
    currentTab = sessionId;

    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.sessionId === sessionId);
    });

    const content = document.getElementById('content');
    content.innerHTML = '';

    const splitView = document.createElement('div');
    splitView.className = 'split-view';
    splitView.id = `view-${sessionId}`;

    const terminalPane = document.createElement('div');
    terminalPane.className = 'terminal-pane';
    terminalPane.id = `terminal-${sessionId}`;
    splitView.appendChild(terminalPane);

    const sftpPane = document.createElement('div');
    sftpPane.className = 'sftp-pane';
    sftpPane.id = `sftp-${sessionId}`;
    sftpPane.innerHTML = `
        <div class="sftp-section">
            <div class="sftp-header">
                <span class="sftp-title">📁 Remote</span>
                <div class="sftp-actions">
                    <button class="btn-sftp-icon" title="New Folder" onclick="sftpNewFolder('${sessionId}')">📂</button>
                    <button class="btn-sftp-icon" title="Refresh" onclick="refreshRemote('${sessionId}')">🔄</button>
                </div>
            </div>
            <div class="sftp-path" id="remotePath-${sessionId}">/</div>
            <div class="sftp-files" id="remoteFiles-${sessionId}"></div>
        </div>
        <div class="sftp-resizer"></div>
        <div class="sftp-section">
            <div class="sftp-header">
                <span class="sftp-title">💻 Local</span>
                <div class="sftp-actions">
                    <button class="btn-sftp-icon" title="New Folder" onclick="localNewFolder('${sessionId}')">📂</button>
                    <button class="btn-sftp-icon" title="Refresh" onclick="refreshLocal('${sessionId}')">🔄</button>
                </div>
            </div>
            <div class="sftp-path" id="localPath-${sessionId}">~</div>
            <div class="sftp-files" id="localFiles-${sessionId}"></div>
        </div>
    `;
    splitView.appendChild(sftpPane);

    content.appendChild(splitView);

    const term = terminals.get(sessionId);
    if (term) {
        const container = document.getElementById(`terminal-${sessionId}`);
        term.open(container);
        setTimeout(() => {
            const rect = container.getBoundingClientRect();
            const cols = Math.floor((rect.width - 20) / 9.6);
            const rows = Math.floor((rect.height - 10) / 17);
            if (cols > 0 && rows > 0) {
                term.resize(cols, rows);
                window.kiteAPI.resizeTerminal(sessionId, cols, rows);
            }
        }, 100);
    }

    loadRemoteFiles(sessionId, currentRemotePath.get(sessionId) || '/');
    loadLocalFiles(sessionId, currentLocalPath.get(sessionId) || '');
}

function createTerminal(sessionId) {
    const term = new Terminal({
        cursorBlink: true,
        fontFamily: 'Menlo, Monaco, "Courier New", monospace',
        fontSize: 14,
        allowProposedApi: true,
        scrollback: 10000,
        cols: 120,
        rows: 30,
        theme: {
            background: '#1a1a2e',
            foreground: '#eaeaea',
            cursor: '#e94560',
            selectionBackground: 'rgba(233, 69, 96, 0.3)',
            black: '#0f0f0f',
            red: '#e94560',
            green: '#4ecca3',
            yellow: '#f9a825',
            blue: '#4a90d9',
            magenta: '#bd93f9',
            cyan: '#8be9fd',
            white: '#bfbfbf',
            brightBlack: '#4a4a4a',
            brightRed: '#ff6b6b',
            brightGreen: '#6effc0',
            brightYellow: '#ffd54f',
            brightBlue: '#6ab0f3',
            brightMagenta: '#d4a5ff',
            brightCyan: '#a5f3fc',
            brightWhite: '#ffffff'
        }
    });

    terminals.set(sessionId, term);

    term.onData((data) => {
        window.kiteAPI.sshInput(sessionId, data);
    });

    // Intercept nano/vim commands — wait for Enter
    let commandBuffer = '';
    let pendingSudoPassword = false;

    term.onData((data) => {
        commandBuffer += data;

        // Check if we just pressed Enter
        if (data.includes('\n') || data.includes('\r')) {
            // Look for nano/vim commands in the full line
            const lines = commandBuffer.split(/\r?\n/);
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;

                // Match: nano file, vi file, vim file, sudo nano file, sudo vi file
                const editorMatch = trimmed.match(/^(sudo\s+)?(nano|vi|vim)\s+(.+)$/);
                if (editorMatch) {
                    const isSudo = !!editorMatch[1];
                    const editorName = editorMatch[2];
                    const filePath = editorMatch[3].trim();

                    // Send Ctrl+C to cancel the command on server
                    window.kiteAPI.sshInput(sessionId, '\x03');

                    // Clear buffer
                    commandBuffer = '';

                    if (isSudo) {
                        // Ask for sudo password
                        const password = prompt('Enter sudo password for ' + activeSessions.get(sessionId).connection.username + ':');
                        if (password === null) {
                            // User cancelled — just return to shell
                            return;
                        }
                        // Send password to server for sudo auth, then open editor
                        window.kiteAPI.sshInput(sessionId, 'echo "' + password + '" | sudo -S true 2>/dev/null && echo "SUDO_OK" || echo "SUDO_FAIL"\n');

                        // Wait a bit then open editor with sudo
                        setTimeout(() => {
                            openEditor(sessionId, filePath, true);
                        }, 500);
                    } else {
                        // No sudo needed — open directly
                        setTimeout(() => {
                            openEditor(sessionId, filePath, false);
                        }, 200);
                    }

                    return;
                }
            }

            // Clear processed lines, keep last partial line
            const lastNewline = commandBuffer.lastIndexOf('\n');
            if (lastNewline >= 0) {
                commandBuffer = commandBuffer.slice(lastNewline + 1);
            }
        }

        // Keep buffer manageable
        if (commandBuffer.length > 1000) {
            commandBuffer = commandBuffer.slice(-500);
        }
    });

    const resizeObserver = new ResizeObserver(() => {
        const container = document.getElementById(`terminal-${sessionId}`);
        if (!container) return;
        const rect = container.getBoundingClientRect();
        const cols = Math.floor((rect.width - 20) / 9.6);
        const rows = Math.floor((rect.height - 10) / 17);
        if (cols > 0 && rows > 0) {
            term.resize(cols, rows);
            window.kiteAPI.resizeTerminal(sessionId, cols, rows);
        }
    });

    const container = document.getElementById(`terminal-${sessionId}`);
    if (container) {
        term.open(container);
        resizeObserver.observe(container);
        setTimeout(() => {
            const rect = container.getBoundingClientRect();
            const cols = Math.floor((rect.width - 20) / 9.6);
            const rows = Math.floor((rect.height - 10) / 17);
            if (cols > 0 && rows > 0) {
                term.resize(cols, rows);
                window.kiteAPI.resizeTerminal(sessionId, cols, rows);
            }
        }, 100);
    }

    term.focus();
}

async function openEditor(sessionId, filePath, isSudo) {
    try {
        const result = await window.kiteAPI.editorOpen(sessionId, filePath, isSudo);
        showEditorModal(result.content, filePath, isSudo, sessionId, result.isNew);
    } catch (e) {
        alert('Cannot open file: ' + e);
    }
}

function showEditorModal(content, filePath, isSudo, sessionId, isNew) {
    const existing = document.getElementById('editorModal');
    if (existing) existing.remove();

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.id = 'editorModal';
    modal.innerHTML = `
        <div class="editor-content">
            <div class="editor-header">
                <div class="editor-title">
                    <span class="editor-filename">${escapeHtml(filePath)}</span>
                    ${isNew ? '<span class="editor-new">new</span>' : ''}
                    ${isSudo ? '<span class="editor-sudo">sudo</span>' : ''}
                </div>
                <div class="editor-actions">
                    <button class="btn-editor" id="btnSaveEditor">💾 Save</button>
                    <button class="btn-editor btn-close" id="btnCloseEditor">✕</button>
                </div>
            </div>
            <div class="editor-toolbar">
                <select id="editorLang">
                    <option value="plaintext">Plain Text</option>
                    <option value="php">PHP</option>
                    <option value="javascript">JavaScript</option>
                    <option value="python">Python</option>
                    <option value="json">JSON</option>
                    <option value="markdown">Markdown</option>
                    <option value="html">HTML</option>
                    <option value="css">CSS</option>
                    <option value="yaml">YAML</option>
                    <option value="dockerfile">Dockerfile</option>
                    <option value="shell">Shell</option>
                    <option value="sql">SQL</option>
                    <option value="xml">XML</option>
                </select>
                <span class="editor-info">Cmd+S to save · Escape to close</span>
            </div>
            <textarea id="editorTextarea" class="editor-textarea" spellcheck="false">${escapeHtml(content)}</textarea>
        </div>
    `;

    document.body.appendChild(modal);
    editorOpen = true;

    // Auto-detect language
    const ext = filePath.split('.').pop().toLowerCase();
    const langMap = {
        'php': 'php', 'js': 'javascript', 'ts': 'javascript', 'py': 'python',
        'json': 'json', 'md': 'markdown', 'html': 'html', 'htm': 'html',
        'css': 'css', 'yml': 'yaml', 'yaml': 'yaml', 'dockerfile': 'dockerfile',
        'sh': 'shell', 'bash': 'shell', 'zsh': 'shell', 'sql': 'sql', 'xml': 'xml'
    };
    const lang = langMap[ext] || 'plaintext';
    document.getElementById('editorLang').value = lang;

    // Bind buttons properly (not inline onclick)
    document.getElementById('btnSaveEditor').addEventListener('click', () => {
        saveEditor(sessionId, filePath, isSudo);
    });
    document.getElementById('btnCloseEditor').addEventListener('click', closeEditor);

    // Keyboard shortcuts
    document.getElementById('editorTextarea').addEventListener('keydown', (e) => {
        if ((e.metaKey || e.ctrlKey) && e.key === 's') {
            e.preventDefault();
            saveEditor(sessionId, filePath, isSudo);
        }
        if (e.key === 'Escape') {
            closeEditor();
        }
    });

    // Focus textarea
    document.getElementById('editorTextarea').focus();
}

async function saveEditor(sessionId, filePath, isSudo) {
    const content = document.getElementById('editorTextarea').value;
    try {
        await window.kiteAPI.editorSave(sessionId, filePath, content, isSudo);
        showToast('File saved successfully');
    } catch (e) {
        alert('Save failed: ' + e);
    }
}

function closeEditor() {
    const modal = document.getElementById('editorModal');
    if (modal) {
        modal.remove();
        editorOpen = false;
    }
}

function showToast(message) {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function handleSSHData({ sessionId, data }) {
    const term = terminals.get(sessionId);
    if (term) {
        term.write(data);
    }
}

function handleSSHClose({ sessionId }) {
    closeTab(sessionId);
}

function closeTab(sessionId, event) {
    if (event) event.stopPropagation();

    window.kiteAPI.disconnectSSH(sessionId);

    const term = terminals.get(sessionId);
    if (term) term.dispose();
    terminals.delete(sessionId);
    activeSessions.delete(sessionId);
    currentRemotePath.delete(sessionId);
    currentLocalPath.delete(sessionId);

    const tab = document.querySelector(`.tab[data-session-id="${sessionId}"]`);
    if (tab) tab.remove();

    const view = document.getElementById(`view-${sessionId}`);
    if (view) view.remove();

    if (document.querySelectorAll('.tab').length === 0) {
        document.getElementById('content').innerHTML = `
            <div class="welcome">
                <img src="../../assets/icon.png" alt="Kite" class="welcome-logo">
                <h1>Welcome to Kite</h1>
                <p>Beautiful SSH & SFTP client for macOS</p>
                <p class="subtitle">Select a connection or create a new one</p>
            </div>
        `;
        currentTab = null;
    } else if (currentTab === sessionId) {
        const remainingTab = document.querySelector('.tab');
        if (remainingTab) switchTab(remainingTab.dataset.sessionId);
    }
}

// ===== SFTP FUNCTIONS =====

async function loadRemoteFiles(sessionId, remotePath) {
    // Normalize path
    let normalizedPath = remotePath || '/';
    if (!normalizedPath.startsWith('/')) normalizedPath = '/' + normalizedPath;

    currentRemotePath.set(sessionId, normalizedPath);

    try {
        const files = await window.kiteAPI.sftpList(sessionId, normalizedPath);
        const container = document.getElementById(`remoteFiles-${sessionId}`);
        if (!container) return;

        container.innerHTML = '';
        document.getElementById(`remotePath-${sessionId}`).textContent = normalizedPath;

        // Show ".." if not at root
        if (normalizedPath !== '/' && normalizedPath !== '') {
            const back = createFileItem('..', true, 0, 0, () => {
                const parts = normalizedPath.split('/').filter(Boolean);
                parts.pop();
                const parent = parts.length > 0 ? '/' + parts.join('/') : '/';
                loadRemoteFiles(sessionId, parent);
            });
            container.appendChild(back);
        }

        files.forEach(file => {
            const item = createFileItem(file.name, file.isDirectory, file.size, file.modified,
                () => {
                    if (file.isDirectory) {
                        const newPath = normalizedPath.endsWith('/') ? normalizedPath + file.name : normalizedPath + '/' + file.name;
                        loadRemoteFiles(sessionId, newPath);
                    } else {
                        const filePath = normalizedPath.endsWith('/') ? normalizedPath + file.name : normalizedPath + '/' + file.name;
                        openEditor(sessionId, filePath, false);
                    }
                },
                (e) => showContextMenu(e, 'remote', sessionId, file, normalizedPath)
            );
            container.appendChild(item);
        });
    } catch (e) {
        console.error('Remote list error:', e);
        // Show error in panel
        const container = document.getElementById(`remoteFiles-${sessionId}`);
        if (container) {
            container.innerHTML = `<div class="file-item" style="color: var(--accent); padding: 20px;">Error: ${escapeHtml(e.message || e)}</div>`;
        }
    }
}

async function loadLocalFiles(sessionId, localPath) {
    currentLocalPath.set(sessionId, localPath);

    try {
        const files = await window.kiteAPI.localList(localPath);
        const container = document.getElementById(`localFiles-${sessionId}`);
        if (!container) return;

        container.innerHTML = '';

        // Show path
        const displayPath = localPath || '~';
        document.getElementById(`localPath-${sessionId}`).textContent = displayPath;

        // Show ".." if not at home
        if (localPath && localPath !== '' && localPath !== '~') {
            const back = createFileItem('..', true, 0, 0, () => {
                const parts = localPath.split('/').filter(Boolean);
                parts.pop();
                const parent = parts.length > 0 ? '/' + parts.join('/') : '';
                loadLocalFiles(sessionId, parent);
            });
            container.appendChild(back);
        }

        files.forEach(file => {
            const item = createFileItem(file.name, file.isDirectory, file.size, file.modified,
                () => {
                    if (file.isDirectory) {
                        const newPath = localPath ? localPath + '/' + file.name : file.name;
                        loadLocalFiles(sessionId, newPath);
                    }
                },
                (e) => showContextMenu(e, 'local', sessionId, file, localPath)
            );
            container.appendChild(item);
        });
    } catch (e) {
        console.error('Local list error:', e);
        const container = document.getElementById(`localFiles-${sessionId}`);
        if (container) {
            container.innerHTML = `<div class="file-item" style="color: var(--accent); padding: 20px;">Error: ${escapeHtml(e.message || e)}</div>`;
        }
    }
}

function createFileItem(name, isDir, size, modified, onDblClick, onContextMenu) {
    const item = document.createElement('div');
    item.className = 'file-item';
    item.draggable = true;
    item.innerHTML = `
        <span class="file-icon">${isDir ? '📁' : getFileIcon(name)}</span>
        <span class="file-name">${escapeHtml(name)}</span>
        <span class="file-size">${isDir ? '--' : formatBytes(size)}</span>
        <span class="file-date">${modified ? new Date(modified).toLocaleDateString() : ''}</span>
    `;

    item.addEventListener('dblclick', onDblClick);
    if (onContextMenu) {
        item.addEventListener('contextmenu', onContextMenu);
    }

    // Drag support
    item.addEventListener('dragstart', (e) => {
        e.dataTransfer.setData('text/plain', JSON.stringify({ name, isDir, from: item.dataset.location }));
        item.style.opacity = '0.5';
    });
    item.addEventListener('dragend', () => {
        item.style.opacity = '1';
    });

    return item;
}

function getFileIcon(name) {
    const ext = name.split('.').pop().toLowerCase();
    const iconMap = {
        'php': '🐘', 'js': '📜', 'ts': '📘', 'py': '🐍', 'json': '📋',
        'md': '📝', 'html': '🌐', 'css': '🎨', 'yml': '⚙️', 'yaml': '⚙️',
        'sh': '⚡', 'sql': '🗄️', 'xml': '📄', 'jpg': '🖼️', 'png': '🖼️',
        'gif': '🖼️', 'mp4': '🎬', 'mp3': '🎵', 'zip': '📦', 'tar': '📦'
    };
    return iconMap[ext] || '📄';
}

// ===== CONTEXT MENU =====

let contextMenu = null;

function showContextMenu(e, location, sessionId, file, currentPath) {
    e.preventDefault();
    e.stopPropagation();

    if (contextMenu) contextMenu.remove();

    contextMenu = document.createElement('div');
    contextMenu.className = 'context-menu';
    contextMenu.style.left = e.pageX + 'px';
    contextMenu.style.top = e.pageY + 'px';

    const items = [];
    if (location === 'remote') {
        items.push(
            { label: '✏️ Edit', action: () => openEditor(sessionId, (currentPath.endsWith('/') ? currentPath : currentPath + '/') + file.name, false) },
            { label: '⬇️ Download', action: () => downloadFile(sessionId, file, currentPath) },
            { label: '✂️ Cut', action: () => {} },
            { label: '📋 Copy', action: () => {} },
            { label: '🗑️ Delete', action: () => deleteRemoteFile(sessionId, file, currentPath) },
            { label: '✏️ Rename', action: () => renameRemoteFile(sessionId, file, currentPath) }
        );
    } else {
        items.push(
            { label: '⬆️ Upload to Remote', action: () => uploadFile(sessionId, file, currentPath) },
            { label: '🗑️ Delete', action: () => deleteLocalFile(sessionId, file, currentPath) },
            { label: '✏️ Rename', action: () => renameLocalFile(sessionId, file, currentPath) }
        );
    }

    items.forEach(item => {
        const div = document.createElement('div');
        div.className = 'context-menu-item';
        div.textContent = item.label;
        div.addEventListener('click', () => {
            item.action();
            contextMenu.remove();
            contextMenu = null;
        });
        contextMenu.appendChild(div);
    });

    document.body.appendChild(contextMenu);

    document.addEventListener('click', function closeMenu() {
        if (contextMenu) {
            contextMenu.remove();
            contextMenu = null;
        }
        document.removeEventListener('click', closeMenu);
    }, { once: true });
}

// ===== FILE OPERATIONS =====

async function downloadFile(sessionId, file, currentPath) {
    const remotePath = (currentPath.endsWith('/') ? currentPath : currentPath + '/') + file.name;
    const localPath = await window.kiteAPI.dialogSave();
    if (localPath) {
        try {
            await window.kiteAPI.sftpDownload(sessionId, remotePath, localPath);
            showToast('Downloaded: ' + file.name);
        } catch (e) {
            alert('Download failed: ' + e);
        }
    }
}

async function uploadFile(sessionId, file, currentPath) {
    const localPath = currentPath ? currentPath + '/' + file.name : file.name;
    const remotePath = (currentRemotePath.get(sessionId).endsWith('/') ? currentRemotePath.get(sessionId) : currentRemotePath.get(sessionId) + '/') + file.name;
    try {
        await window.kiteAPI.sftpUpload(sessionId, localPath, remotePath);
        showToast('Uploaded: ' + file.name);
        refreshRemote(sessionId);
    } catch (e) {
        alert('Upload failed: ' + e);
    }
}

async function deleteRemoteFile(sessionId, file, currentPath) {
    if (!confirm('Delete ' + file.name + '?')) return;
    const remotePath = (currentPath.endsWith('/') ? currentPath : currentPath + '/') + file.name;
    try {
        if (file.isDirectory) {
            await window.kiteAPI.sftpRmdir(sessionId, remotePath);
        } else {
            await window.kiteAPI.sftpUnlink(sessionId, remotePath);
        }
        refreshRemote(sessionId);
    } catch (e) {
        alert('Delete failed: ' + e);
    }
}

async function renameRemoteFile(sessionId, file, currentPath) {
    const newName = prompt('New name:', file.name);
    if (!newName || newName === file.name) return;
    const oldPath = (currentPath.endsWith('/') ? currentPath : currentPath + '/') + file.name;
    const newPath = (currentPath.endsWith('/') ? currentPath : currentPath + '/') + newName;
    try {
        await window.kiteAPI.sftpRename(sessionId, oldPath, newPath);
        refreshRemote(sessionId);
    } catch (e) {
        alert('Rename failed: ' + e);
    }
}

async function deleteLocalFile(sessionId, file, currentPath) {
    if (!confirm('Delete ' + file.name + '?')) return;
    const targetPath = currentPath ? currentPath + '/' + file.name : file.name;
    try {
        await window.kiteAPI.localDelete(targetPath);
        refreshLocal(sessionId);
    } catch (e) {
        alert('Delete failed: ' + e);
    }
}

async function renameLocalFile(sessionId, file, currentPath) {
    const newName = prompt('New name:', file.name);
    if (!newName || newName === file.name) return;
    const oldPath = currentPath ? currentPath + '/' + file.name : file.name;
    const newPath = currentPath ? currentPath + '/' + newName : newName;
    try {
        await window.kiteAPI.localRename(oldPath, newPath);
        refreshLocal(sessionId);
    } catch (e) {
        alert('Rename failed: ' + e);
    }
}

async function sftpNewFolder(sessionId) {
    const name = prompt('Folder name:');
    if (!name) return;
    const remotePath = (currentRemotePath.get(sessionId).endsWith('/') ? currentRemotePath.get(sessionId) : currentRemotePath.get(sessionId) + '/') + name;
    try {
        await window.kiteAPI.sftpMkdir(sessionId, remotePath);
        refreshRemote(sessionId);
    } catch (e) {
        alert('Create folder failed: ' + e);
    }
}

async function localNewFolder(sessionId) {
    const name = prompt('Folder name:');
    if (!name) return;
    const localPath = currentLocalPath.get(sessionId) ? currentLocalPath.get(sessionId) + '/' + name : name;
    try {
        await window.kiteAPI.localMkdir(localPath);
        refreshLocal(sessionId);
    } catch (e) {
        alert('Create folder failed: ' + e);
    }
}

function refreshRemote(sessionId) {
    loadRemoteFiles(sessionId, currentRemotePath.get(sessionId) || '/');
}

function refreshLocal(sessionId) {
    loadLocalFiles(sessionId, currentLocalPath.get(sessionId) || '');
}

// ===== UTILS =====

function formatBytes(bytes) {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function editConnection(index) {
    const conn = connections[index];
    document.getElementById('modalTitle').textContent = 'Edit Connection';
    document.getElementById('connName').value = conn.name;
    document.getElementById('connHost').value = conn.host;
    document.getElementById('connPort').value = conn.port || 22;
    document.getElementById('connUsername').value = conn.username;
    document.getElementById('connAuthType').value = conn.authType || 'password';
    document.getElementById('connPassword').value = conn.password || '';
    document.getElementById('connKeyPath').value = conn.privateKeyPath || '';
    document.getElementById('connPassphrase').value = conn.passphrase || '';
    handleAuthTypeChange({ target: { value: conn.authType || 'password' } });
    document.getElementById('connectionModal').classList.add('show');
}

async function deleteConnection(index) {
    if (confirm('Delete this connection?')) {
        connections.splice(index, 1);
        await window.kiteAPI.saveConnections(connections);
        renderConnectionsList();
    }
}

async function handleImport() {}
async function handleExport() {}

window.addEventListener('DOMContentLoaded', init);
