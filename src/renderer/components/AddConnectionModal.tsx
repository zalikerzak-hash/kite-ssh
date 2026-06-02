import React, { useState } from 'react';
import { X, Server, Lock, Key, Fingerprint, ChevronDown, Palette, Tag } from 'lucide-react';
import { SSHConnection } from '../types';
import { generateId } from '../utils';

interface AddConnectionModalProps {
  onClose: () => void;
  onSave: (connection: SSHConnection) => void;
}

const COLORS = [
  'linear-gradient(135deg, #0A84FF, #5AC8FA)',
  'linear-gradient(135deg, #FF3B30, #FF6B6B)',
  'linear-gradient(135deg, #34C759, #30D158)',
  'linear-gradient(135deg, #FF9500, #FFCC00)',
  'linear-gradient(135deg, #AF52DE, #BF5AF2)',
  'linear-gradient(135deg, #FF2D55, #FF6482)',
  'linear-gradient(135deg, #5856D6, #7B79FF)',
  'linear-gradient(135deg, #32ADE6, #64D2FF)',
];

const AddConnectionModal: React.FC<AddConnectionModalProps> = ({ onClose, onSave }) => {
  const [formData, setFormData] = useState<Partial<SSHConnection>>({
    port: 22,
    authType: 'password',
    color: COLORS[0],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [showAdvanced, setShowAdvanced] = useState(false);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!formData.name?.trim()) newErrors.name = 'Название обязательно';
    if (!formData.host?.trim()) newErrors.host = 'Хост обязателен';
    if (!formData.username?.trim()) newErrors.username = 'Имя пользователя обязательно';
    if (!formData.port || formData.port < 1 || formData.port > 65535) newErrors.port = 'Неверный порт';

    if (formData.authType === 'password' && !formData.password) {
      newErrors.password = 'Пароль обязателен';
    }
    if (formData.authType === 'key' && !formData.keyPath) {
      newErrors.keyPath = 'Путь к ключу обязателен';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (validate()) {
      const connection: SSHConnection = {
        id: generateId(),
        name: formData.name!,
        host: formData.host!,
        port: formData.port || 22,
        username: formData.username!,
        authType: formData.authType || 'password',
        password: formData.password,
        keyPath: formData.keyPath,
        keyPassphrase: formData.keyPassphrase,
        group: formData.group,
        color: formData.color,
        tags: formData.tags?.filter(Boolean),
      };
      onSave(connection);
    }
  };

  const handleSelectKey = async () => {
    try {
      const result = await window.electronAPI.selectKeyFile();
      if (result.success) {
        setFormData(prev => ({ ...prev, keyPath: result.path }));
        setErrors(prev => ({ ...prev, keyPath: undefined }));
      }
    } catch (error) {
      console.error('Failed to select key file:', error);
    }
  };

  const updateField = (field: keyof SSHConnection, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    setErrors(prev => ({ ...prev, [field]: undefined }));
  };

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: 'rgba(0, 0, 0, 0.4)',
      backdropFilter: 'blur(8px)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 100,
      animation: 'fadeIn 0.2s ease',
    }}>
      <div 
        className="card"
        style={{
          width: 520,
          maxHeight: '85vh',
          overflow: 'auto',
          animation: 'fadeIn 0.3s ease',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div style={{ 
          display: 'flex', 
          alignItems: 'center', 
          justifyContent: 'space-between',
          padding: '24px 24px 0',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: 'linear-gradient(135deg, #0A84FF, #5AC8FA)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}>
              <Server size={18} color="white" />
            </div>
            <h2 style={{ fontSize: 20, fontWeight: 700 }}>Новое подключение</h2>
          </div>
          <button onClick={onClose} className="btn btn-icon">
            <X size={18} />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: 24 }}>
          {/* Color Picker */}
          <div style={{ marginBottom: 20 }}>
            <label style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: 6, 
              fontSize: 13, 
              fontWeight: 600, 
              marginBottom: 10,
              color: 'var(--color-text-secondary)',
            }}>
              <Palette size={14} />
              Цвет иконки
            </label>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              {COLORS.map((color, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => updateField('color', color)}
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: color,
                    border: formData.color === color ? '3px solid var(--color-text)' : '3px solid transparent',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    boxShadow: formData.color === color ? '0 0 0 2px var(--color-accent)' : 'none',
                  }}
                />
              ))}
            </div>
          </div>

          {/* Basic Fields */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <FormField
              label="Название"
              placeholder="Мой сервер"
              value={formData.name || ''}
              onChange={(v) => updateField('name', v)}
              error={errors.name}
              required
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 100px', gap: 12 }}>
              <FormField
                label="Хост"
                placeholder="192.168.1.1 или example.com"
                value={formData.host || ''}
                onChange={(v) => updateField('host', v)}
                error={errors.host}
                required
              />
              <FormField
                label="Порт"
                type="number"
                placeholder="22"
                value={formData.port?.toString() || '22'}
                onChange={(v) => updateField('port', parseInt(v) || 22)}
                error={errors.port}
              />
            </div>

            <FormField
              label="Имя пользователя"
              placeholder="root"
              value={formData.username || ''}
              onChange={(v) => updateField('username', v)}
              error={errors.username}
              required
            />
          </div>

          {/* Auth Type */}
          <div style={{ marginTop: 20 }}>
            <label style={{ 
              fontSize: 13, 
              fontWeight: 600, 
              marginBottom: 10,
              color: 'var(--color-text-secondary)',
              display: 'block',
            }}>
              Тип аутентификации
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
              {[
                { type: 'password' as const, icon: <Lock size={16} />, label: 'Пароль' },
                { type: 'key' as const, icon: <Key size={16} />, label: 'Ключ' },
                { type: 'agent' as const, icon: <Fingerprint size={16} />, label: 'SSH Agent' },
              ].map(({ type, icon, label }) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => updateField('authType', type)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 6,
                    padding: 14,
                    borderRadius: 12,
                    border: formData.authType === type 
                      ? '2px solid var(--color-accent)' 
                      : '2px solid var(--color-border)',
                    background: formData.authType === type ? 'rgba(10, 132, 255, 0.05)' : 'var(--color-surface)',
                    color: formData.authType === type ? 'var(--color-accent)' : 'var(--color-text-secondary)',
                    cursor: 'pointer',
                    transition: 'all 0.15s',
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  {icon}
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Auth Fields */}
          <div style={{ marginTop: 16 }}>
            {formData.authType === 'password' && (
              <FormField
                label="Пароль"
                type="password"
                placeholder="••••••••"
                value={formData.password || ''}
                onChange={(v) => updateField('password', v)}
                error={errors.password}
              />
            )}

            {formData.authType === 'key' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <label style={{ 
                    fontSize: 13, 
                    fontWeight: 600, 
                    marginBottom: 8,
                    color: 'var(--color-text-secondary)',
                    display: 'block',
                  }}>
                    Приватный ключ
                  </label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      placeholder="~/.ssh/id_rsa"
                      value={formData.keyPath || ''}
                      readOnly
                      className="input"
                      style={{ flex: 1 }}
                    />
                    <button 
                      type="button" 
                      onClick={handleSelectKey}
                      className="btn btn-secondary"
                    >
                      Выбрать
                    </button>
                  </div>
                  {errors.keyPath && (
                    <span style={{ fontSize: 12, color: 'var(--color-danger)', marginTop: 4, display: 'block' }}>
                      {errors.keyPath}
                    </span>
                  )}
                </div>

                <FormField
                  label="Пароль ключа (опционально)"
                  type="password"
                  placeholder="••••••••"
                  value={formData.keyPassphrase || ''}
                  onChange={(v) => updateField('keyPassphrase', v)}
                />
              </div>
            )}
          </div>

          {/* Advanced */}
          <div style={{ marginTop: 20 }}>
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--color-accent)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                padding: 0,
              }}
            >
              <ChevronDown 
                size={16} 
                style={{ 
                  transform: showAdvanced ? 'rotate(180deg)' : 'rotate(0deg)',
                  transition: 'transform 0.2s',
                }} 
              />
              Дополнительно
            </button>

            {showAdvanced && (
              <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                <FormField
                  label="Группа"
                  placeholder="Продакшн"
                  value={formData.group || ''}
                  onChange={(v) => updateField('group', v)}
                />
                <FormField
                  label="Теги (через запятую)"
                  placeholder="web, docker, aws"
                  value={formData.tags?.join(', ') || ''}
                  onChange={(v) => updateField('tags', v.split(',').map(t => t.trim()).filter(Boolean))}
                />
              </div>
            )}
          </div>

          {/* Actions */}
          <div style={{ 
            display: 'flex', 
            justifyContent: 'flex-end', 
            gap: 12, 
            marginTop: 28,
            paddingTop: 20,
            borderTop: '1px solid var(--color-border)',
          }}>
            <button type="button" onClick={onClose} className="btn btn-secondary">
              Отмена
            </button>
            <button type="submit" className="btn btn-primary">
              Сохранить подключение
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface FormFieldProps {
  label: string;
  type?: string;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  required?: boolean;
}

const FormField: React.FC<FormFieldProps> = ({ label, type = 'text', placeholder, value, onChange, error, required }) => (
  <div>
    <label style={{ 
      fontSize: 13, 
      fontWeight: 600, 
      marginBottom: 8,
      color: 'var(--color-text-secondary)',
      display: 'block',
    }}>
      {label}
      {required && <span style={{ color: 'var(--color-danger)', marginLeft: 4 }}>*</span>}
    </label>
    <input
      type={type}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="input"
      style={error ? { borderColor: 'var(--color-danger)', boxShadow: '0 0 0 3px rgba(255, 59, 48, 0.15)' } : {}}
    />
    {error && (
      <span style={{ fontSize: 12, color: 'var(--color-danger)', marginTop: 4, display: 'block' }}>
        {error}
      </span>
    )}
  </div>
);

export default AddConnectionModal;
