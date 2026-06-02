import React, { useState, useEffect } from 'react';
import { 
  Settings, 
  Moon, 
  Sun, 
  Monitor, 
  Type, 
  Eye, 
  Info,
  Save
} from 'lucide-react';
import { AppSettings } from '../types';

interface SettingsPanelProps {
  settings: AppSettings;
  onSave: (settings: AppSettings) => void;
}

const SettingsPanel: React.FC<SettingsPanelProps> = ({ settings, onSave }) => {
  const [localSettings, setLocalSettings] = useState<AppSettings>(settings);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    setLocalSettings(settings);
    setHasChanges(false);
  }, [settings]);

  const updateSetting = <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setLocalSettings(prev => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    onSave(localSettings);
    setHasChanges(false);
  };

  return (
    <div className="animate-fade-in" style={{ height: '100%', overflow: 'auto', maxWidth: 640 }}>
      <div style={{ paddingTop: 8, marginBottom: 32 }}>
        <h1 style={{ fontSize: 28, fontWeight: 700, marginBottom: 4, letterSpacing: '-0.5px' }}>
          Настройки
        </h1>
        <p style={{ fontSize: 14, color: 'var(--color-text-secondary)' }}>
          Настройте внешний вид и поведение Kite
        </p>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
        {/* Theme Section */}
        <SettingsSection icon={<Monitor size={18} />} title="Внешний вид">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
              Тема оформления
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
              {[
                { value: 'light' as const, icon: <Sun size={18} />, label: 'Светлая' },
                { value: 'dark' as const, icon: <Moon size={18} />, label: 'Тёмная' },
                { value: 'system' as const, icon: <Monitor size={18} />, label: 'Системная' },
              ].map(({ value, icon, label }) => (
                <button
                  key={value}
                  onClick={() => updateSetting('theme', value)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 8,
                    padding: 16,
                    borderRadius: 12,
                    border: localSettings.theme === value
                      ? '2px solid var(--color-accent)'
                      : '2px solid var(--color-border)',
                    background: localSettings.theme === value ? 'rgba(10, 132, 255, 0.05)' : 'var(--color-surface)',
                    color: localSettings.theme === value ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>
          </div>
        </SettingsSection>

        {/* Terminal Section */}
        <SettingsSection icon={<Type size={18} />} title="Терминал">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label style={{ 
                fontSize: 13, 
                fontWeight: 600, 
                color: 'var(--color-text-secondary)',
                display: 'block',
                marginBottom: 8,
              }}>
                Размер шрифта
              </label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <input
                  type="range"
                  min={10}
                  max={20}
                  value={localSettings.fontSize}
                  onChange={(e) => updateSetting('fontSize', parseInt(e.target.value))}
                  style={{ flex: 1 }}
                />
                <span style={{ 
                  fontSize: 14, 
                  fontWeight: 600, 
                  minWidth: 32,
                  textAlign: 'center',
                  fontFamily: 'var(--font-mono)',
                }}>
                  {localSettings.fontSize}px
                </span>
              </div>
              <div style={{ 
                marginTop: 12,
                padding: 16,
                background: '#1E1E1E',
                borderRadius: 10,
                fontFamily: localSettings.fontFamily,
                fontSize: localSettings.fontSize,
                color: '#E0E0E0',
              }}>
                $ echo "Hello, Kite!"
              </div>
            </div>

            <div>
              <label style={{ 
                fontSize: 13, 
                fontWeight: 600, 
                color: 'var(--color-text-secondary)',
                display: 'block',
                marginBottom: 8,
              }}>
                Шрифт
              </label>
              <select
                value={localSettings.fontFamily}
                onChange={(e) => updateSetting('fontFamily', e.target.value)}
                className="input"
              >
                <option value="SF Mono, SFMono-Regular, Menlo, Monaco, monospace">SF Mono</option>
                <option value="Menlo, Monaco, monospace">Menlo</option>
                <option value="Monaco, monospace">Monaco</option>
                <option value="'Fira Code', 'Fira Mono', monospace">Fira Code</option>
                <option value="'JetBrains Mono', monospace">JetBrains Mono</option>
                <option value="'Cascadia Code', monospace">Cascadia Code</option>
              </select>
            </div>
          </div>
        </SettingsSection>

        {/* SFTP Section */}
        <SettingsSection icon={<Eye size={18} />} title="SFTP">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <label style={{ 
                fontSize: 13, 
                fontWeight: 600, 
                color: 'var(--color-text)',
                display: 'block',
                marginBottom: 4,
              }}>
                Показывать скрытые файлы
              </label>
              <p style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
                Отображать файлы, начинающиеся с точки
              </p>
            </div>
            <ToggleSwitch
              checked={localSettings.showHiddenFiles}
              onChange={(v) => updateSetting('showHiddenFiles', v)}
            />
          </div>
        </SettingsSection>

        {/* About Section */}
        <SettingsSection icon={<Info size={18} />} title="О программе">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Название</span>
              <span style={{ fontWeight: 500 }}>Kite</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Версия</span>
              <span style={{ fontWeight: 500 }}>1.0.0</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Разработчик</span>
              <span style={{ fontWeight: 500 }}>Марков Желязко</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13 }}>
              <span style={{ color: 'var(--color-text-secondary)' }}>Платформа</span>
              <span style={{ fontWeight: 500 }}>macOS (Apple Silicon)</span>
            </div>
          </div>
        </SettingsSection>
      </div>

      {/* Save Button */}
      {hasChanges && (
        <div style={{
          position: 'sticky',
          bottom: 20,
          display: 'flex',
          justifyContent: 'flex-end',
          marginTop: 32,
        }}>
          <button onClick={handleSave} className="btn btn-primary" style={{ boxShadow: 'var(--shadow-lg)' }}>
            <Save size={16} />
            Сохранить изменения
          </button>
        </div>
      )}
    </div>
  );
};

interface SettingsSectionProps {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}

const SettingsSection: React.FC<SettingsSectionProps> = ({ icon, title, children }) => (
  <div className="card" style={{ padding: 24 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
      <div style={{ color: 'var(--color-accent)' }}>{icon}</div>
      <h3 style={{ fontSize: 16, fontWeight: 700 }}>{title}</h3>
    </div>
    {children}
  </div>
);

interface ToggleSwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
}

const ToggleSwitch: React.FC<ToggleSwitchProps> = ({ checked, onChange }) => (
  <button
    onClick={() => onChange(!checked)}
    style={{
      width: 48,
      height: 28,
      borderRadius: 14,
      border: 'none',
      background: checked ? '#34C759' : 'var(--color-border-strong)',
      cursor: 'pointer',
      position: 'relative',
      transition: 'background 0.2s',
      padding: 0,
    }}
  >
    <div style={{
      width: 24,
      height: 24,
      borderRadius: '50%',
      background: 'white',
      position: 'absolute',
      top: 2,
      left: checked ? 22 : 2,
      transition: 'left 0.2s',
      boxShadow: '0 2px 4px rgba(0,0,0,0.2)',
    }} />
  </button>
);

export default SettingsPanel;
