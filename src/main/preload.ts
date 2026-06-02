import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  getConnections: () => Promise<any[]>;
  saveConnections: (connections: any[]) => Promise<boolean>;
  getSettings: () => Promise<any>;
  saveSettings: (settings: any) => Promise<boolean>;
  sshConnect: (config: any) => Promise<any>;
  sshDisconnect: (connectionId: string) => Promise<any>;
  sshExec: (connectionId: string, command: string) => Promise<any>;
  sftpList: (connectionId: string, path: string) => Promise<any>;
  selectKeyFile: () => Promise<any>;
  getSystemTheme: () => Promise<string>;
  onThemeChanged: (callback: (theme: string) => void) => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

const api: ElectronAPI = {
  getConnections: () => ipcRenderer.invoke('get-connections'),
  saveConnections: (connections: any[]) => ipcRenderer.invoke('save-connections', connections),
  getSettings: () => ipcRenderer.invoke('get-settings'),
  saveSettings: (settings: any) => ipcRenderer.invoke('save-settings', settings),
  sshConnect: (config: any) => ipcRenderer.invoke('ssh-connect', config),
  sshDisconnect: (connectionId: string) => ipcRenderer.invoke('ssh-disconnect', connectionId),
  sshExec: (connectionId: string, command: string) => ipcRenderer.invoke('ssh-exec', connectionId, command),
  sftpList: (connectionId: string, path: string) => ipcRenderer.invoke('sftp-list', connectionId, path),
  selectKeyFile: () => ipcRenderer.invoke('select-key-file'),
  getSystemTheme: () => ipcRenderer.invoke('get-system-theme'),
  onThemeChanged: (callback: (theme: string) => void) => {
    ipcRenderer.on('theme-changed', (_, theme) => callback(theme));
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
