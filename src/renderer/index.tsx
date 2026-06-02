import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

// Декларация типов для Electron API
declare global {
  interface Window {
    electronAPI: {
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
    };
  }
}

const root = ReactDOM.createRoot(document.getElementById('root')!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
