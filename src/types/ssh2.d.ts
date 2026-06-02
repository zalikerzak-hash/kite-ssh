declare module 'ssh2' {
  import { EventEmitter } from 'events';

  export interface ConnectConfig {
    host: string;
    port?: number;
    username?: string;
    password?: string;
    privateKey?: string | Buffer;
    passphrase?: string;
    agent?: string;
    readyTimeout?: number;
    [key: string]: any;
  }

  export interface SFTPWrapper {
    readdir(path: string, callback: (err: Error | null, list: SFTPItem[]) => void): void;
    stat(path: string, callback: (err: Error | null, stats: any) => void): void;
    readFile(path: string, callback: (err: Error | null, data: Buffer) => void): void;
    writeFile(path: string, data: Buffer, callback: (err: Error | null) => void): void;
    unlink(path: string, callback: (err: Error | null) => void): void;
    rename(oldPath: string, newPath: string, callback: (err: Error | null) => void): void;
    mkdir(path: string, callback: (err: Error | null) => void): void;
    rmdir(path: string, callback: (err: Error | null) => void): void;
  }

  export interface SFTPItem {
    filename: string;
    longname: string;
    attrs: {
      mode: number;
      uid: number;
      gid: number;
      size: number;
      atime: number;
      mtime: number;
    };
  }

  export interface ExecOptions {
    [key: string]: any;
  }

  export interface ClientChannel extends EventEmitter {
    stdout: NodeJS.ReadableStream;
    stderr: NodeJS.ReadableStream;
    on(event: 'data', callback: (data: Buffer) => void): this;
    on(event: 'close', callback: () => void): this;
    on(event: 'exit', callback: (code: number, signal: string) => void): this;
  }

  export class Client extends EventEmitter {
    connect(config: ConnectConfig): void;
    end(): void;
    destroy(): void;
    exec(command: string, callback: (err: Error | null, stream: ClientChannel) => void): void;
    exec(command: string, options: ExecOptions, callback: (err: Error | null, stream: ClientChannel) => void): void;
    sftp(callback: (err: Error | null, sftp: SFTPWrapper) => void): void;
    shell(callback: (err: Error | null, stream: ClientChannel) => void): void;
    on(event: 'ready', callback: () => void): this;
    on(event: 'error', callback: (err: Error) => void): this;
    on(event: 'close', callback: (hadError: boolean) => void): this;
    on(event: 'keyboard-interactive', callback: (name: string, instructions: string, lang: string, prompts: any[], finish: (responses: string[]) => void) => void): this;
    on(event: string, callback: (...args: any[]) => void): this;
  }
}
