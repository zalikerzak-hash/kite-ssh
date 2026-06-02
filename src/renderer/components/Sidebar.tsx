import React from 'react';
import { 
  Server, 
  Terminal, 
  FolderOpen, 
  Settings, 
  Plus, 
  ChevronRight,
  Activity,
  X,
  Monitor
} from 'lucide-react';
import { SSHConnection, TerminalSession } from '../types';

type ViewType = 'connections' | 'terminal' | 'sftp' | 'settings';

interface SidebarProps {
  activeView: ViewType;
  onViewChange: (view: ViewType) => void;
  connections: SSHConnection[];
  sessions: TerminalSession[];
  activeSessionId: string | null;
  onSessionSwitch: (sessionId: string) => void;
  onAddConnection: () => void;
  sidebarWidth: number;
}

const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onViewChange,
  connections,
  sessions,
  activeSessionId,
  onSessionSwitch,
  onAddConnection,
  sidebarWidth,
}) => {
  const activeSessions = sessions.filter(s => s.active);

  return (
    <div 
      className="sidebar" 
      style={{ 
        width: sidebarWidth, 
        minWidth: 240,
        maxWidth: 400,
        background: 'var(--color-sidebar)',
        borderRight: '1px solid var(--color-border)',
        display: 'flex',
        flexDirection: 'column',
        height: '100vh',
        overflow: 'hidden',
        backdropFilter: 'blur(20px)',
      }}
    >
      {/* macOS Title Bar Spacer */}
      <div style={{ height: 52, flexShrink: 0 }} />

      {/* App Title */}
      <div style={{ padding: '0 20px 16px', display: 'flex', alignItems: 'center', gap: 10 }}>
        <div style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: 'linear-gradient(135deg, #0A84FF, #5AC8FA)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}>
          <Monitor size={16} color="white" />
        </div>
        <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text)' }}>Kite</span>
      </div>

      {/* Navigation */}
      <nav style={{ padding: '0 12px', marginBottom: 16 }}>
        <NavItem 
          icon={<Server size={18} />}
          label="Подключения"
          active={activeView === 'connections'}
          onClick={() => onViewChange('connections')}
          badge={connections.length}
        />
        <NavItem 
          icon={<Terminal size={18} />}
          label="Терминал"
          active={activeView === 'terminal'}
          onClick={() => onViewChange('terminal')}
          badge={sessions.length}
        />
        <NavItem 
          icon={<FolderOpen size={18} />}
          label="SFTP"
          active={activeView === 'sftp'}
          onClick={() => onViewChange('sftp')}
        />
        <NavItem 
          icon={<Settings size={18} />}
          label="Настройки"
          active={activeView === 'settings'}
          onClick={() => onViewChange('settings')}
        />
      </nav>

      {/* Divider */}
      <div style={{ height: 1, background: 'var(--color-border)', margin: '0 16px 16px' }} />

      {/* Active Sessions */}
      {sessions.length > 0 && (
        <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ 
            padding: '0 20px 8px', 
            fontSize: 11, 
            fontWeight: 600, 
            textTransform: 'uppercase',
            letterSpacing: '0.5px',
            color: 'var(--color-text-tertiary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}>
            <span>Активные сессии</span>
            <span style={{ fontSize: 11, fontWeight: 500 }}>{sessions.length}</span>
          </div>

          <div style={{ flex: 1, overflow: 'auto', padding: '0 8px' }}>
            {sessions.map(session => (
              <div
                key={session.id}
                onClick={() => onSessionSwitch(session.id)}
                style={{
                  padding: '8px 12px',
                  borderRadius: 8,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  marginBottom: 2,
                  background: activeSessionId === session.id ? 'rgba(10, 132, 255, 0.1)' : 'transparent',
                  border: activeSessionId === session.id ? '1px solid rgba(10, 132, 255, 0.2)' : '1px solid transparent',
                  transition: 'all 0.15s ease',
                }}
              >
                <Activity 
                  size={14} 
                  color={activeSessionId === session.id ? '#0A84FF' : '#34C759'} 
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ 
                    fontSize: 13, 
                    fontWeight: 500, 
                    color: activeSessionId === session.id ? 'var(--color-accent)' : 'var(--color-text)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {session.connectionName}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--color-text-tertiary)', marginTop: 1 }}>
                    {session.id.split('-')[0]}
                  </div>
                </div>
                {activeSessionId === session.id && (
                  <ChevronRight size={14} color="var(--color-accent)" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Quick Add Button */}
      <div style={{ padding: 16, flexShrink: 0 }}>
        <button 
          onClick={onAddConnection}
          className="btn btn-primary"
          style={{ width: '100%', justifyContent: 'center' }}
        >
          <Plus size={16} />
          Новое подключение
        </button>
      </div>
    </div>
  );
};

interface NavItemProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
}

const NavItem: React.FC<NavItemProps> = ({ icon, label, active, onClick, badge }) => {
  return (
    <div
      onClick={onClick}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '9px 12px',
        borderRadius: 8,
        cursor: 'pointer',
        marginBottom: 2,
        color: active ? 'var(--color-accent)' : 'var(--color-text-secondary)',
        background: active ? 'rgba(10, 132, 255, 0.1)' : 'transparent',
        fontWeight: active ? 600 : 500,
        fontSize: 13,
        transition: 'all 0.15s ease',
      }}
    >
      {icon}
      <span style={{ flex: 1 }}>{label}</span>
      {badge !== undefined && badge > 0 && (
        <span style={{
          fontSize: 11,
          fontWeight: 600,
          padding: '2px 7px',
          borderRadius: 10,
          background: active ? 'var(--color-accent)' : 'var(--color-border-strong)',
          color: active ? 'white' : 'var(--color-text-secondary)',
          minWidth: 20,
          textAlign: 'center',
        }}>
          {badge}
        </span>
      )}
    </div>
  );
};

export default Sidebar;
