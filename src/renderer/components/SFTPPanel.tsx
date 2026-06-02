import React, { useState, useEffect, useCallback } from 'react';
import { 
  Folder, 
  File, 
  ArrowUp, 
  Home, 
  RefreshCw, 
  Download, 
  Upload, 
  Trash2,
  ChevronRight,
  HardDrive,
  Clock,
  Lock
} from 'lucide-react';
import { SFTPFile } from '../types';
import { formatFileSize, formatDate, getPermissionString } from '../utils';

interface SFTPPanelProps {
  sessionId: string;
  showHiddenFiles: boolean;
}

const SFTPPanel: React.FC<SFTPPanelProps> = ({ sessionId, showHiddenFiles }) => {
  const [currentPath, setCurrentPath] = useState('/');
  const [files, setFiles] = useState<SFTPFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState<Set<string>>(new Set());
  const [pathHistory, setPathHistory] = useState<string[]>(['/']);
  const [historyIndex, setHistoryIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const loadFiles = useCallback(async (path: string) => {
    setLoading(true);
    setError(null);
    try {
      const result = await window.electronAPI.sftpList(sessionId, path);
      if (result.success) {
        let filteredFiles = result.files;
        if (!showHiddenFiles) {
          filteredFiles = filteredFiles.filter((f: SFTPFile) => !f.name.startsWith('.'));
        }
        // Сортировка: сначала папки, потом файлы
        filteredFiles.sort((a: SFTPFile, b: SFTPFile) => {
          if (a.type === 'directory' && b.type !== 'directory') return -1;
          if (a.type !== 'directory' && b.type === 'directory') return 1;
          return a.name.localeCompare(b.name);
        });
        setFiles(filteredFiles);
      } else {
        setError(result.message || 'Failed to load directory');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load directory');
    } finally {
      setLoading(false);
    }
  }, [sessionId, showHiddenFiles]);

  useEffect(() => {
    loadFiles(currentPath);
  }, [loadFiles, currentPath]);

  const navigateTo = (path: string) => {
    const newHistory = pathHistory.slice(0, historyIndex + 1);
    newHistory.push(path);
    setPathHistory(newHistory);
    setHistoryIndex(newHistory.length - 1);
    setCurrentPath(path);
    setSelectedFiles(new Set());
  };

  const goBack = () => {
    if (historyIndex > 0) {
      const newIndex = historyIndex - 1;
      setHistoryIndex(newIndex);
      setCurrentPath(pathHistory[newIndex]);
      setSelectedFiles(new Set());
    }
  };

  const goForward = () => {
    if (historyIndex < pathHistory.length - 1) {
      const newIndex = historyIndex + 1;
      setHistoryIndex(newIndex);
      setCurrentPath(pathHistory[newIndex]);
      setSelectedFiles(new Set());
    }
  };

  const goUp = () => {
    if (currentPath === '/') return;
    const parent = currentPath.split('/').slice(0, -1).join('/') || '/';
    navigateTo(parent);
  };

  const handleFileClick = (file: SFTPFile) => {
    if (file.type === 'directory') {
      const newPath = currentPath === '/' 
        ? `/${file.name}` 
        : `${currentPath}/${file.name}`;
      navigateTo(newPath);
    } else {
      toggleSelection(file.name);
    }
  };

  const toggleSelection = (fileName: string) => {
    setSelectedFiles(prev => {
      const newSet = new Set(prev);
      if (newSet.has(fileName)) {
        newSet.delete(fileName);
      } else {
        newSet.add(fileName);
      }
      return newSet;
    });
  };

  const getFileIcon = (file: SFTPFile) => {
    if (file.type === 'directory') {
      return <Folder size={20} color="#0A84FF" />;
    }
    return <File size={20} color="var(--color-text-tertiary)" />;
  };

  const pathParts = currentPath.split('/').filter(Boolean);

  return (
    <div style={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Toolbar */}
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        gap: 8,
        marginBottom: 16,
        padding: '12px 16px',
        background: 'var(--color-surface)',
        borderRadius: 12,
        border: '1px solid var(--color-border)',
      }}>
        <button onClick={goBack} className="btn btn-icon btn-sm" disabled={historyIndex <= 0}>
          <ChevronRight size={16} style={{ transform: 'rotate(180deg)' }} />
        </button>
        <button onClick={goForward} className="btn btn-icon btn-sm" disabled={historyIndex >= pathHistory.length - 1}>
          <ChevronRight size={16} />
        </button>
        <button onClick={goUp} className="btn btn-icon btn-sm" disabled={currentPath === '/'}>
          <ArrowUp size={16} />
        </button>
        <button onClick={() => loadFiles(currentPath)} className="btn btn-icon btn-sm">
          <RefreshCw size={16} />
        </button>

        <div style={{ 
          flex: 1, 
          display: 'flex', 
          alignItems: 'center', 
          gap: 4,
          padding: '6px 12px',
          background: 'var(--color-bg)',
          borderRadius: 8,
          marginLeft: 8,
        }}>
          <button 
            onClick={() => navigateTo('/')}
            style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2 }}
          >
            <Home size={14} color="var(--color-text-secondary)" />
          </button>
          {pathParts.map((part, index) => (
            <React.Fragment key={index}>
              <ChevronRight size={12} color="var(--color-text-tertiary)" />
              <button
                onClick={() => {
                  const path = '/' + pathParts.slice(0, index + 1).join('/');
                  navigateTo(path);
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  fontSize: 13,
                  color: index === pathParts.length - 1 ? 'var(--color-text)' : 'var(--color-text-secondary)',
                  fontWeight: index === pathParts.length - 1 ? 600 : 400,
                  padding: '2px 4px',
                  borderRadius: 4,
                }}
              >
                {part}
              </button>
            </React.Fragment>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 6 }}>
          <button className="btn btn-secondary btn-sm">
            <Download size={14} />
            Скачать
          </button>
          <button className="btn btn-secondary btn-sm">
            <Upload size={14} />
            Загрузить
          </button>
          {selectedFiles.size > 0 && (
            <button className="btn btn-danger btn-sm">
              <Trash2 size={14} />
              Удалить ({selectedFiles.size})
            </button>
          )}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{
          padding: '12px 16px',
          background: 'rgba(255, 59, 48, 0.1)',
          borderRadius: 10,
          color: 'var(--color-danger)',
          fontSize: 13,
          marginBottom: 12,
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}>
          <Lock size={16} />
          {error}
        </div>
      )}

      {/* File List */}
      <div className="card" style={{ flex: 1, overflow: 'auto' }}>
        {/* Header */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: '40px 2fr 1fr 1fr 1fr',
          gap: 12,
          padding: '12px 20px',
          borderBottom: '1px solid var(--color-border)',
          fontSize: 11,
          fontWeight: 600,
          textTransform: 'uppercase',
          letterSpacing: '0.5px',
          color: 'var(--color-text-tertiary)',
          position: 'sticky',
          top: 0,
          background: 'var(--color-surface)',
          zIndex: 10,
        }}>
          <div></div>
          <div>Имя</div>
          <div>Размер</div>
          <div>Изменён</div>
          <div>Права</div>
        </div>

        {/* Files */}
        {loading ? (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            height: 200,
            color: 'var(--color-text-secondary)',
          }}>
            <RefreshCw size={20} style={{ animation: 'spin 1s linear infinite' }} />
            <span style={{ marginLeft: 12 }}>Загрузка...</span>
          </div>
        ) : (
          <div>
            {files.map((file) => (
              <div
                key={file.name}
                onClick={() => handleFileClick(file)}
                onContextMenu={(e) => {
                  e.preventDefault();
                  toggleSelection(file.name);
                }}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '40px 2fr 1fr 1fr 1fr',
                  gap: 12,
                  padding: '10px 20px',
                  alignItems: 'center',
                  cursor: file.type === 'directory' ? 'pointer' : 'default',
                  background: selectedFiles.has(file.name) ? 'rgba(10, 132, 255, 0.08)' : 'transparent',
                  borderBottom: '1px solid var(--color-border)',
                  transition: 'all 0.1s',
                }}
                onMouseEnter={(e) => {
                  if (!selectedFiles.has(file.name)) {
                    e.currentTarget.style.background = 'var(--color-bg)';
                  }
                }}
                onMouseLeave={(e) => {
                  if (!selectedFiles.has(file.name)) {
                    e.currentTarget.style.background = 'transparent';
                  }
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center' }}>
                  {getFileIcon(file)}
                </div>
                <div style={{ 
                  fontSize: 13, 
                  fontWeight: file.type === 'directory' ? 600 : 400,
                  color: file.type === 'directory' ? 'var(--color-accent)' : 'var(--color-text)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}>
                  {file.name}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  {file.type === 'directory' ? '—' : formatFileSize(file.size)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                  {formatDate(file.modifyTime)}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-tertiary)', fontFamily: 'var(--font-mono)' }}>
                  {getPermissionString(file.permissions)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && files.length === 0 && !error && (
          <div style={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            height: 200,
            color: 'var(--color-text-secondary)',
          }}>
            <HardDrive size={40} style={{ marginBottom: 12, opacity: 0.3 }} />
            <p style={{ fontSize: 14, fontWeight: 500 }}>Директория пуста</p>
          </div>
        )}
      </div>

      {/* Status Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '8px 16px',
        marginTop: 8,
        fontSize: 12,
        color: 'var(--color-text-tertiary)',
      }}>
        <div style={{ display: 'flex', gap: 16 }}>
          <span>{files.length} элементов</span>
          <span>{files.filter(f => f.type === 'directory').length} папок</span>
          <span>{files.filter(f => f.type === 'file').length} файлов</span>
        </div>
        <div>
          {selectedFiles.size > 0 && `${selectedFiles.size} выбрано`}
        </div>
      </div>
    </div>
  );
};

export default SFTPPanel;
