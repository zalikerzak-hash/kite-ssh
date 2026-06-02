import React, { useEffect, useRef, useState } from 'react';
import { X, Maximize2, Minimize2, Trash, Copy, FolderOpen } from 'lucide-react';
import { TerminalSession } from '../types';

interface TerminalPanelProps {
  sessionId: string;
  sessions: TerminalSession[];
  onSwitchSession: (sessionId: string) => void;
  onDisconnect: (sessionId: string) => void;
  fontSize: number;
  fontFamily: string;
}

const TerminalPanel: React.FC<TerminalPanelProps> = ({
  sessionId,
  sessions,
  onSwitchSession,
  onDisconnect,
  fontSize,
  fontFamily,
}) => {
  const terminalRef = useRef<HTMLDivElement>(null);
  const [command, setCommand] = useState('');
  const [output, setOutput] = useState<string[]>([]);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [history, setHistory] = useState<string[]>([]);
  const [historyIndex, setHistoryIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);

  const activeSession = sessions.find(s => s.id === sessionId);
  const currentConnection = sessions.find(s => s.id === sessionId);

  useEffect(() => {
    // Фокус на инпут при смене сессии
    inputRef.current?.focus();
  }, [sessionId]);

  const executeCommand = async (cmd: string) => {
    if (!cmd.trim()) return;

    const trimmedCmd = cmd.trim();
    setHistory(prev => [...prev, trimmedCmd]);
    setHistoryIndex(-1);

    setOutput(prev => [...prev, `$ ${trimmedCmd}`]);
    setCommand('');

    try {
      const result = await window.electronAPI.sshExec(sessionId, trimmedCmd);
      if (result.stdout) {
        setOutput(prev => [...prev, ...result.stdout.split('\n').filter(Boolean)]);
      }
      if (result.stderr) {
        setOutput(prev => [...prev, ...result.stderr.split('\n').filter(Boolean).map(l => `stderr: ${l}`)]);
      }
    } catch (error: any) {
      setOutput(prev => [...prev, `Error: ${error.message || 'Command failed'}`]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      executeCommand(command);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (historyIndex < history.length - 1) {
        const newIndex = historyIndex + 1;
        setHistoryIndex(newIndex);
        setCommand(history[history.length - 1 - newIndex]);
      }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (historyIndex > 0) {
        const newIndex = historyIndex - 1;
        setHistoryIndex(newIndex);
        setCommand(history[history.length - 1 - newIndex]);
      } else if (historyIndex === 0) {
        setHistoryIndex(-1);
        setCommand('');
      }
    }
  };

  const clearTerminal = () => {
    setOutput([]);
  };

  const copyOutput = () => {
    navigator.clipboard.writeText(output.join('
'));
  };

  return (
    <div style={{ 
      height: '100%', 
      display: 'flex', 
      flexDirection: 'column',
      background: '#1E1E1E',
      borderRadius: 16,
      overflow: 'hidden',
      border: '1px solid rgba(255, 255, 255, 0.1)',
    }}>
      {/* Terminal Toolbar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '10px 16px',
        background: 'rgba(255, 255, 255, 0.03)',
        borderBottom: '1px solid rgba(255, 255, 255, 0.06)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: '#34C759',
            boxShadow: '0 0 8px rgba(52, 199, 89, 0.4)',
          }} />
          <span style={{ fontSize: 13, fontWeight: 500, color: '#E0E0E0' }}>
            {activeSession?.connectionName || 'Terminal'}
          </span>
          <span style={{ fontSize: 11, color: '#666' }}>
            {activeSession?.id.substring(0, 8)}...
          </span>
        </div>

        <div style={{ display: 'flex', gap: 4 }}>
          <button onClick={copyOutput} className="btn btn-icon btn-sm" style={{ color: '#888' }}>
            <Copy size={14} />
          </button>
          <button onClick={clearTerminal} className="btn btn-icon btn-sm" style={{ color: '#888' }}>
            <Trash size={14} />
          </button>
          <button 
            onClick={() => setIsFullscreen(!isFullscreen)} 
            className="btn btn-icon btn-sm" 
            style={{ color: '#888' }}
          >
            {isFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
          <button 
            onClick={() => onDisconnect(sessionId)} 
            className="btn btn-icon btn-sm" 
            style={{ color: '#FF3B30' }}
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Terminal Output */}
      <div 
        ref={terminalRef}
        style={{
          flex: 1,
          overflow: 'auto',
          padding: 16,
          fontFamily: fontFamily,
          fontSize: fontSize,
          lineHeight: 1.6,
          color: '#E0E0E0',
          background: '#1E1E1E',
        }}
      >
        {output.length === 0 ? (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            height: '100%',
            color: '#555',
          }}>
            <span style={{ fontSize: 14 }}>Терминал готов к работе</span>
            <span style={{ fontSize: 12, marginTop: 8 }}>Введите команду и нажмите Enter</span>
          </div>
        ) : (
          output.map((line, i) => (
            <div 
              key={i} 
              style={{ 
                whiteSpace: 'pre-wrap', 
                wordBreak: 'break-all',
                color: line.startsWith('stderr:') ? '#FF6B6B' : 
                       line.startsWith('Error:') ? '#FF3B30' : 
                       line.startsWith('$') ? '#5AC8FA' : '#E0E0E0',
                fontWeight: line.startsWith('$') ? 600 : 400,
              }}
            >
              {line}
            </div>
          ))
        )}
      </div>

      {/* Command Input */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '12px 16px',
        background: 'rgba(255, 255, 255, 0.03)',
        borderTop: '1px solid rgba(255, 255, 255, 0.06)',
      }}>
        <span style={{ color: '#5AC8FA', fontWeight: 600, fontFamily, fontSize }}>$</span>
        <input
          ref={inputRef}
          type="text"
          value={command}
          onChange={(e) => setCommand(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Введите команду..."
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#E0E0E0',
            fontFamily,
            fontSize,
            caretColor: '#5AC8FA',
          }}
          autoFocus
        />
      </div>

      {/* Session Tabs */}
      {sessions.length > 1 && (
        <div style={{
          display: 'flex',
          gap: 2,
          padding: '4px 8px',
          background: 'rgba(255, 255, 255, 0.02)',
          borderTop: '1px solid rgba(255, 255, 255, 0.06)',
          overflow: 'auto',
        }}>
          {sessions.map(session => (
            <button
              key={session.id}
              onClick={() => onSwitchSession(session.id)}
              style={{
                padding: '6px 14px',
                borderRadius: 8,
                border: 'none',
                background: session.id === sessionId ? 'rgba(10, 132, 255, 0.2)' : 'transparent',
                color: session.id === sessionId ? '#5AC8FA' : '#888',
                fontSize: 12,
                fontWeight: 500,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                transition: 'all 0.15s',
              }}
            >
              {session.connectionName}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default TerminalPanel;
