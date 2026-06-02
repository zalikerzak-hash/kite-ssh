import React, { useState } from 'react';
import { 
  Server, 
  Plus, 
  Search, 
  MoreVertical, 
  Trash2, 
  Edit3, 
  Power,
  Key,
  Lock,
  Fingerprint,
  Folder,
  Tag
} from 'lucide-react';
import { SSHConnection } from '../types';
import { formatFileSize } from '../utils';

interface ConnectionManagerProps {
  connections: SSHConnection[];
  onConnect: (connection: SSHConnection) => void;
  onDelete: (id: string) => void;
  onAdd: () => void;
  isConnecting: boolean;
}

const ConnectionManager: React.FC<ConnectionManagerProps> = ({
  connections,
  onConnect,
  onDelete,
  onAdd,
  isConnecting,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; connection: SSHConnection } | null>(null);

  const groups = Array.from(new Set(connections.map(c => c.group || 'Без группы').filter(Boolean)));

  const filteredConnections = connections.filter(conn => {
    const matchesSearch = !searchQuery || 
      conn.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conn.host.toLowerCase().includes(searchQuery.toLowerCase()) ||
      conn.username.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesGroup = !selectedGroup || (conn.group || 'Без группы') === selectedGroup;

    return matchesSearch && matchesGroup;
  });

  const getAuthIcon = (authType: string) => {
    switch (authType) {
      case 'password': return <Lock size={14} />;
      case 'key': return <Key size={14} />;
      case 'agent': return <Fingerprint size={14} />;
      default: return <Lock size={14} />;
    }
  };

  const getAuthLabel = (authType: string) => {
    switch (authType) {
      case 'password': return 'Пароль';
      case 'key': return 'Ключ';
      case 'agent': return 'SSH Agent';
      default: return 'Пароль';
    }
  };

  return (
    <div className="animate-fade-in" style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Header */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'space-between',
        marginBottom: 24,
        paddingTop: 8,
      }}>
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 4, letterSpacing: '-0.5px' }}>
            Подключения
          </h1>
          <p style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
            {connections.length} сохранённых серверов
          </p>
        </div>
        <button onClick={onAdd} className="btn btn-primary">
          <Plus size={16} />
          Добавить
        </button>
      </div>

      {/* Search & Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20 }}>
        <div style={{ flex: 1, position: 'relative' }}>
          <Search 
            size={16} 
            style={{ 
              position: 'absolute', 
              left: 12, 
              top: '50%', 
              transform: 'translateY(-50%)',
              color: 'var(--color-text-tertiary)',
            }} 
          />
          <input
            type="text"
            placeholder="Поиск подключений..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="input"
            style={{ paddingLeft: 38 }}
          />
        </div>

        {groups.length > 0 && (
          <select
            value={selectedGroup || ''}
            onChange={(e) => setSelectedGroup(e.target.value || null)}
            className="input"
            style={{ width: 180 }}
          >
            <option value="">Все группы</option>
            {groups.map(group => (
              <option key={group} value={group}>{group}</option>
            ))}
          </select>
        )}
      </div>

      {/* Connections Grid */}
      <div style={{ 
        flex: 1, 
        overflow: 'auto',
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
        gap: 16,
        alignContent: 'start',
      }}>
        {filteredConnections.map((connection, index) => (
          <div
            key={connection.id}
            className="card animate-slide-in"
            style={{ 
              padding: 20,
              cursor: 'pointer',
              position: 'relative',
              animationDelay: `${index * 0.05}s`,
            }}
            onClick={() => onConnect(connection)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu({ x: e.clientX, y: e.clientY, connection });
            }}
          >
            {/* Card Header */}
            <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: connection.color || 'linear-gradient(135deg, #0A84FF, #5AC8FA)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}>
                  <Server size={22} color="white" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <h3 style={{ 
                    fontSize: 15, 
                    fontWeight: 600, 
                    marginBottom: 2,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}>
                    {connection.name}
                  </h3>
                  <p style={{ fontSize: 12, color: 'var(--color-text-tertiary)' }}>
                    {connection.host}:{connection.port}
                  </p>
                </div>
              </div>

              <button 
                className="btn btn-icon btn-sm"
                onClick={(e) => {
                  e.stopPropagation();
                  setContextMenu({ x: e.clientX, y: e.clientY, connection });
                }}
                style={{ opacity: 0.6 }}
              >
                <MoreVertical size={16} />
              </button>
            </div>

            {/* Card Details */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                <Monitor size={14} />
                <span>{connection.username}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                {getAuthIcon(connection.authType)}
                <span>{getAuthLabel(connection.authType)}</span>
              </div>

              {connection.group && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: 'var(--color-text-secondary)' }}>
                  <Folder size={14} />
                  <span>{connection.group}</span>
                </div>
              )}

              {connection.tags && connection.tags.length > 0 && (
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  {connection.tags.map(tag => (
                    <span key={tag} style={{
                      fontSize: 11,
                      padding: '3px 8px',
                      borderRadius: 6,
                      background: 'var(--color-bg)',
                      color: 'var(--color-text-secondary)',
                      fontWeight: 500,
                    }}>
                      <Tag size={10} style={{ marginRight: 4, display: 'inline', verticalAlign: 'middle' }} />
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Connect Button */}
            <div style={{ marginTop: 16, display: 'flex', gap: 8 }}>
              <button 
                className="btn btn-primary btn-sm"
                style={{ flex: 1, justifyContent: 'center' }}
                onClick={(e) => {
                  e.stopPropagation();
                  onConnect(connection);
                }}
                disabled={isConnecting}
              >
                <Power size={14} />
                {isConnecting ? 'Подключение...' : 'Подключиться'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Empty State */}
      {filteredConnections.length === 0 && (
        <div style={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          justifyContent: 'center',
          flex: 1,
          color: 'var(--color-text-secondary)',
        }}>
          <Server size={48} style={{ marginBottom: 16, opacity: 0.3 }} />
          <p style={{ fontSize: 16, fontWeight: 500, marginBottom: 8 }}>
            {searchQuery ? 'Ничего не найдено' : 'Нет сохранённых подключений'}
          </p>
          <p style={{ fontSize: 14, marginBottom: 20 }}>
            {searchQuery ? 'Попробуйте изменить поисковый запрос' : 'Добавьте первое SSH-подключение'}
          </p>
          {!searchQuery && (
            <button onClick={onAdd} className="btn btn-primary">
              <Plus size={16} />
              Добавить подключение
            </button>
          )}
        </div>
      )}

      {/* Context Menu */}
      {contextMenu && (
        <>
          <div 
            style={{ position: 'fixed', inset: 0, zIndex: 40 }}
            onClick={() => setContextMenu(null)}
          />
          <div 
            style={{
              position: 'fixed',
              left: contextMenu.x,
              top: contextMenu.y,
              background: 'var(--color-surface)',
              borderRadius: 12,
              border: '1px solid var(--color-border)',
              boxShadow: 'var(--shadow-lg)',
              padding: 6,
              zIndex: 50,
              minWidth: 180,
            }}
          >
            <ContextMenuItem 
              icon={<Power size={14} />}
              label="Подключиться"
              onClick={() => {
                onConnect(contextMenu.connection);
                setContextMenu(null);
              }}
            />
            <ContextMenuItem 
              icon={<Edit3 size={14} />}
              label="Редактировать"
              onClick={() => setContextMenu(null)}
            />
            <div style={{ height: 1, background: 'var(--color-border)', margin: '6px 0' }} />
            <ContextMenuItem 
              icon={<Trash2 size={14} />}
              label="Удалить"
              danger
              onClick={() => {
                onDelete(contextMenu.connection.id);
                setContextMenu(null);
              }}
            />
          </div>
        </>
      )}
    </div>
  );
};

interface ContextMenuItemProps {
  icon: React.ReactNode;
  label: string;
  danger?: boolean;
  onClick: () => void;
}

const ContextMenuItem: React.FC<ContextMenuItemProps> = ({ icon, label, danger, onClick }) => (
  <div
    onClick={onClick}
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '8px 12px',
      borderRadius: 8,
      cursor: 'pointer',
      fontSize: 13,
      color: danger ? 'var(--color-danger)' : 'var(--color-text)',
      transition: 'all 0.1s',
    }}
    onMouseEnter={(e) => {
      e.currentTarget.style.background = danger ? 'rgba(255, 59, 48, 0.1)' : 'var(--color-bg)';
    }}
    onMouseLeave={(e) => {
      e.currentTarget.style.background = 'transparent';
    }}
  >
    {icon}
    <span>{label}</span>
  </div>
);

export default ConnectionManager;
