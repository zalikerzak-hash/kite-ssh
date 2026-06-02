export interface SSHConnection {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authType: 'password' | 'key' | 'agent';
  password?: string;
  keyPath?: string;
  keyPassphrase?: string;
  group?: string;
  color?: string;
  tags?: string[];
}

export interface SFTPFile {
  name: string;
  type: 'file' | 'directory' | 'link';
  size: number;
  modifyTime: number;
  permissions: number;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  fontSize: number;
  fontFamily: string;
  sidebarWidth: number;
  showHiddenFiles: boolean;
}

export interface TerminalSession {
  id: string;
  connectionId: string;
  connectionName: string;
  title: string;
  active: boolean;
}
