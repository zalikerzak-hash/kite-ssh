const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kiteAPI', {
    getConnections: () => ipcRenderer.invoke('get-connections'),
    saveConnections: (connections) => ipcRenderer.invoke('save-connections', connections),

    connectSSH: (connection) => ipcRenderer.invoke('connect-ssh', connection),
    sshInput: (sessionId, data) => ipcRenderer.invoke('ssh-input', { sessionId, data }),
    disconnectSSH: (sessionId) => ipcRenderer.invoke('disconnect-ssh', { sessionId }),
    resizeTerminal: (sessionId, cols, rows) => ipcRenderer.invoke('resize-terminal', { sessionId, cols, rows }),

    // SFTP
    sftpList: (sessionId, path) => ipcRenderer.invoke('sftp-list', { sessionId, path }),
    sftpReadFile: (sessionId, remotePath) => ipcRenderer.invoke('sftp-readfile', { sessionId, remotePath }),
    sftpWriteFile: (sessionId, remotePath, content) => ipcRenderer.invoke('sftp-writefile', { sessionId, remotePath, content }),
    sftpDownload: (sessionId, remotePath, localPath) => ipcRenderer.invoke('sftp-download', { sessionId, remotePath, localPath }),
    sftpUpload: (sessionId, localPath, remotePath) => ipcRenderer.invoke('sftp-upload', { sessionId, localPath, remotePath }),
    sftpMkdir: (sessionId, remotePath) => ipcRenderer.invoke('sftp-mkdir', { sessionId, remotePath }),
    sftpRmdir: (sessionId, remotePath) => ipcRenderer.invoke('sftp-rmdir', { sessionId, remotePath }),
    sftpUnlink: (sessionId, remotePath) => ipcRenderer.invoke('sftp-unlink', { sessionId, remotePath }),
    sftpRename: (sessionId, oldPath, newPath) => ipcRenderer.invoke('sftp-rename', { sessionId, oldPath, newPath }),

    // Local files
    localList: (path) => ipcRenderer.invoke('local-list', path),
    localReadFile: (filePath) => ipcRenderer.invoke('local-readfile', filePath),
    localWriteFile: (filePath, content) => ipcRenderer.invoke('local-writefile', { filePath, content }),
    localMkdir: (dirPath) => ipcRenderer.invoke('local-mkdir', dirPath),
    localDelete: (targetPath) => ipcRenderer.invoke('local-delete', targetPath),
    localRename: (oldPath, newPath) => ipcRenderer.invoke('local-rename', { oldPath, newPath }),

    // Dialogs
    dialogOpen: () => ipcRenderer.invoke('dialog-open'),
    dialogSave: () => ipcRenderer.invoke('dialog-save'),
    dialogOpenDir: () => ipcRenderer.invoke('dialog-open-dir'),

    // Editor
    editorOpen: (sessionId, filePath, isSudo) => ipcRenderer.invoke('editor-open', { sessionId, filePath, isSudo }),
    editorSave: (sessionId, filePath, content, isSudo) => ipcRenderer.invoke('editor-save', { sessionId, filePath, content, isSudo }),

    // Events
    onSSHData: (callback) => ipcRenderer.on('ssh-data', (event, data) => callback(data)),
    onSSHClose: (callback) => ipcRenderer.on('ssh-close', (event, data) => callback(data)),
    onConnectionsImported: (callback) => ipcRenderer.on('connections-imported', (event, data) => callback(data)),
    onMenuNewConnection: (callback) => ipcRenderer.on('menu-new-connection', () => callback()),

    removeAllListeners: (channel) => ipcRenderer.removeAllListeners(channel)
});
