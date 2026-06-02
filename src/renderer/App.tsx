import React, { useState, useEffect, useCallback } from 'react';
import { Terminal, FolderOpen, Settings, Plus, Server, Activity } from 'lucide-react';
import { SSHConnection, AppSettings, TerminalSession } from './types';
import Sidebar from './components/Sidebar';
import ConnectionManager from './components/ConnectionManager';
import TerminalPanel from './components/TerminalPanel';
import SFTPPanel from './components/SFTPPanel';
import SettingsPanel from './components/SettingsPanel';
import AddConnectionModal from './components/AddConnectionModal';
import './styles/global.css';

type ViewType = 'connections' | 'terminal' | 'sftp' | 'settings';

const App: React.FC = () => {
  const [activeView, setActiveView] = useState<ViewType>('connections');
  const [connections, setConnections] = useState<SSHConnection[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'system',
    fontSize: 14,
    fontFamily: 'SF Mono, Menlo, monospace',
    sidebarWidth: 280,
    showHiddenFiles: false,
  });
  const [sessions, setSessions] = useState<TerminalSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);

  // Загрузка данных при старте
  useEffect(() => {
    loadConnections();
    loadSettings();
  }, []);

  const loadConnections = async () => {
    try {
      const data = await window.electronAPI.getConnections();
      setConnections(data || []);
    } catch (error) {
      console.error('Failed to load connections:', error);
    }
  };

  const loadSettings = async () => {
    try {
      const data = await window.electronAPI.getSettings();
      setSettings(data || settings);
    } catch (error) {
      console.error('Failed to load settings:', error);
    }
  };

  const saveConnections = useCallback(async (newConnections: SSHConnection[]) => {
    try {
      await window.electronAPI.saveConnections(newConnections);
      setConnections(newConnections);
    } catch (error) {
      console.error('Failed to save connections:', error);
    }
  }, []);

  const handleAddConnection = async (connection: SSHConnection) => {
    const newConnections = [...connections, connection];
    await saveConnections(newConnections);
    setShowAddModal(false);
  };

  const handleDeleteConnection = async (id: string) => {
    const newConnections = connections.filter(c => c.id !== id);
    await saveConnections(newConnections);
  };

  const handleConnect = async (connection: SSHConnection) => {
    setIsConnecting(true);
    try {
      const result = await window.electronAPI.sshConnect({
        host: connection.host,
        port: connection.port,
        username: connection.username,
        authType: connection.authType,
        password: connection.password,
        keyPath: connection.keyPath,
        keyPassphrase: connection.keyPassphrase,
      });

      if (result.success) {
        const newSession: TerminalSession = {
          id: result.id,
          connectionId: connection.id,
          connectionName: connection.name || connection.host,
          title: connection.name || connection.host,
          active: true,
        };

        setSessions(prev => {
          const updated = prev.map(s => ({ ...s, active: false }));
          return [...updated, newSession];
        });
        setActiveSessionId(result.id);
        setActiveView('terminal');
      } else {
        alert('Connection failed: ' + result.message);
      }
    } catch (error: any) {
      alert('Connection failed: ' + (error.message || 'Unknown error'));
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async (sessionId: string) => {
    try {
      await window.electronAPI.sshDisconnect(sessionId);
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      if (activeSessionId === sessionId) {
        setActiveSessionId(null);
      }
    } catch (error) {
      console.error('Disconnect error:', error);
    }
  };

  const handleSwitchSession = (sessionId: string) => {
    setActiveSessionId(sessionId);
    setSessions(prev => prev.map(s => ({ ...s, active: s.id === sessionId })));
  };

  const handleSaveSettings = async (newSettings: AppSettings) => {
    try {
      await window.electronAPI.saveSettings(newSettings);
      setSettings(newSettings);
    } catch (error) {
      console.error('Failed to save settings:', error);
    }
  };

  return (
    <div className="app-container" style={{ display: 'flex', height: '100vh', overflow: 'hidden' }}>
      {/* Sidebar */}
      <Sidebar
        activeView={activeView}
        onViewChange={setActiveView}
        connections={connections}
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSessionSwitch={handleSwitchSession}
        onAddConnection={() => setShowAddModal(true)}
        sidebarWidth={settings.sidebarWidth}
      />

      {/* Main Content */}
      <div className="main-content" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* macOS Title Bar Spacer */}
        <div style={{ height: 52, flexShrink: 0, WebkitAppRegion: 'drag' }} />

        {/* Content Area */}
        <div style={{ flex: 1, overflow: 'hidden', padding: '0 20px 20px' }}>
          {activeView === 'connections' && (
            <ConnectionManager
              connections={connections}
              onConnect={handleConnect}
              onDelete={handleDeleteConnection}
              onAdd={() => setShowAddModal(true)}
              isConnecting={isConnecting}
            />
          )}

          {activeView === 'terminal' && activeSessionId && (
            <TerminalPanel
              sessionId={activeSessionId}
              sessions={sessions}
              onSwitchSession={handleSwitchSession}
              onDisconnect={handleDisconnect}
              fontSize={settings.fontSize}
              fontFamily={settings.fontFamily}
            />
          )}

          {activeView === 'sftp' && activeSessionId && (
            <SFTPPanel
              sessionId={activeSessionId}
              showHiddenFiles={settings.showHiddenFiles}
            />
          )}

          {activeView === 'settings' && (
            <SettingsPanel
              settings={settings}
              onSave={handleSaveSettings}
            />
          )}

          {((activeView === 'terminal' || activeView === 'sftp') && !activeSessionId) && (
            <div style={{ 
              display: 'flex', 
              flexDirection: 'column', 
              alignItems: 'center', 
              justifyContent: 'center', 
              height: '100%',
              color: 'var(--color-text-secondary)'
            }}>
              <Server size={48} style={{ marginBottom: 16, opacity: 0.5 }} />
              <p style={{ fontSize: 15, fontWeight: 500 }}>Нет активных подключений</p>
              <p style={{ fontSize: 13, marginTop: 8 }}>Выберите подключение из боковой панели или создайте новое</p>
            </div>
          )}
        </div>
      </div>

      {/* Modals */}
      {showAddModal && (
        <AddConnectionModal
          onClose={() => setShowAddModal(false)}
          onSave={handleAddConnection}
        />
      )}
    </div>
  );
};

export default App;
