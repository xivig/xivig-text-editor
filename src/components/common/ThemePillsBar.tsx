import React from 'react';
import { FEATURED_THEME_PILLS, ThemeId, FeaturedThemePill } from '../../styles/themes';
import { useSettingsStore } from '../../stores/settingsStore';
import { Check } from 'lucide-react';

interface ThemePillsBarProps {
  currentTheme?: ThemeId;
  onThemeSelect?: (id: ThemeId) => void;
  style?: React.CSSProperties;
}

export const ThemePillsBar: React.FC<ThemePillsBarProps> = ({
  currentTheme,
  onThemeSelect,
  style,
}) => {
  const storeTheme = useSettingsStore((state) => state.settings.theme);
  const updateSettings = useSettingsStore((state) => state.updateSettings);

  const activeTheme = currentTheme || storeTheme;

  const handleSelect = (pill: FeaturedThemePill) => {
    if (onThemeSelect) {
      onThemeSelect(pill.id);
    } else {
      updateSettings({ theme: pill.id });
    }
  };

  const isPillActive = (pillId: ThemeId) => {
    if (activeTheme === pillId) return true;
    if (pillId === 'monokai' && activeTheme === 'monokai-pro') return true;
    if (pillId === 'nord' && activeTheme === 'nord-frost') return true;
    return false;
  };

  const row1 = FEATURED_THEME_PILLS.slice(0, 5);
  const row2 = FEATURED_THEME_PILLS.slice(5, 10);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '12px',
        width: '100%',
        maxWidth: '100%',
        overflowX: 'auto',
        padding: '6px 2px 10px 2px',
        ...style,
      }}
    >
      {[row1, row2].map((row, rowIdx) => (
        <div
          key={rowIdx}
          style={{
            display: 'flex',
            flexWrap: 'nowrap',
            gap: '12px',
            alignItems: 'center',
          }}
        >
          {row.map((pill) => {
            const active = isPillActive(pill.id);
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => handleSelect(pill)}
                title={`Switch to ${pill.name}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  backgroundColor: pill.pillBg,
                  color: pill.pillText,
                  border: active
                    ? `2px solid ${pill.id === 'cyberpunk' ? '#00f0ff' : 'var(--xivig-accent)'}`
                    : `1px solid ${pill.pillBorder}`,
                  borderRadius: '24px',
                  padding: '8px 22px',
                  fontFamily: 'var(--xivig-font-mono), "Fira Code", monospace',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  letterSpacing: '0.2px',
                  whiteSpace: 'nowrap',
                  boxShadow: active
                    ? `0 0 12px ${pill.pillBorder}, 0 2px 6px rgba(0, 0, 0, 0.4)`
                    : '0 1px 3px rgba(0, 0, 0, 0.25)',
                  transform: active ? 'scale(1.03)' : 'scale(1)',
                  transition: 'all 0.15s cubic-bezier(0.4, 0, 0.2, 1)',
                  outline: 'none',
                }}
                onMouseEnter={(e) => {
                  if (!active) {
                    e.currentTarget.style.transform = 'translateY(-2px) scale(1.02)';
                    e.currentTarget.style.boxShadow = `0 4px 10px rgba(0,0,0,0.3), 0 0 8px ${pill.pillBorder}`;
                  }
                }}
                onMouseLeave={(e) => {
                  if (!active) {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.boxShadow = '0 1px 3px rgba(0, 0, 0, 0.25)';
                  }
                }}
              >
                <span>{pill.name}</span>
                {active && (
                  <Check
                    size={13}
                    strokeWidth={3}
                    style={{
                      color: pill.id === 'cyberpunk' ? '#00f0ff' : pill.pillText,
                      marginLeft: '2px',
                    }}
                  />
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
};
