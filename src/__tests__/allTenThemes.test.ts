// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import {
  themes,
  FEATURED_THEME_PILLS,
  applyThemeToCssVariables,
  ThemeId,
} from '../styles/themes';
import { getEditorTheme } from '../components/editor/editorThemes';
import { useExtensionStore } from '../stores/extensionStore';
import { useSettingsStore } from '../stores/settingsStore';

describe('10 Fully Functional Featured Themes Suite', () => {
  it('exports exactly 10 featured theme pills in the exact screenshot sequence', () => {
    expect(FEATURED_THEME_PILLS).toHaveLength(10);

    const expectedSequence = [
      { id: 'dracula', name: 'Dracula (Official)' },
      { id: 'tokyo-night', name: 'Tokyo Night' },
      { id: 'cyberpunk', name: 'Cyberpunk 2077' },
      { id: 'one-dark', name: 'One Dark Pro' },
      { id: 'monokai', name: 'Monokai Pro' },
      { id: 'nord', name: 'Nord Frost' },
      { id: 'gruvbox-dark', name: 'Gruvbox Dark' },
      { id: 'catppuccin-mocha', name: 'Catppuccin Mocha' },
      { id: 'night-owl', name: 'Night Owl' },
      { id: 'polar-light', name: 'Polar Light' },
    ];

    expectedSequence.forEach((expected, idx) => {
      expect(FEATURED_THEME_PILLS[idx].id).toBe(expected.id);
      expect(FEATURED_THEME_PILLS[idx].name).toBe(expected.name);
      expect(FEATURED_THEME_PILLS[idx].pillBg).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(FEATURED_THEME_PILLS[idx].pillBorder).toMatch(/^#[0-9a-fA-F]{6}$/);
      expect(FEATURED_THEME_PILLS[idx].pillText).toMatch(/^#[0-9a-fA-F]{6}$/);
    });
  });

  it('verifies exact pill styling for high-contrast and custom themes', () => {
    const cyberpunk = FEATURED_THEME_PILLS.find((p) => p.id === 'cyberpunk');
    expect(cyberpunk?.pillText.toLowerCase()).toBe('#00f0ff'); // Neon cyan
    expect(cyberpunk?.pillBorder.toLowerCase()).toBe('#ff0055'); // Hot pink border

    const monokai = FEATURED_THEME_PILLS.find((p) => p.id === 'monokai');
    expect(monokai?.pillText.toLowerCase()).toBe('#a6e22e'); // Monokai lime green

    const nord = FEATURED_THEME_PILLS.find((p) => p.id === 'nord');
    expect(nord?.pillText.toLowerCase()).toBe('#88c0d0'); // Frost ice blue

    const gruvbox = FEATURED_THEME_PILLS.find((p) => p.id === 'gruvbox-dark');
    expect(gruvbox?.pillText.toLowerCase()).toBe('#fabd2f'); // Warm retro gold
    expect(gruvbox?.pillBg.toLowerCase()).toBe('#282828');

    const catppuccin = FEATURED_THEME_PILLS.find((p) => p.id === 'catppuccin-mocha');
    expect(catppuccin?.pillText.toLowerCase()).toBe('#cba6f7'); // Mauve pastel
    expect(catppuccin?.pillBg.toLowerCase()).toBe('#1e1e2e');

    const nightOwl = FEATURED_THEME_PILLS.find((p) => p.id === 'night-owl');
    expect(nightOwl?.pillText.toLowerCase()).toBe('#82aaff'); // Cool night blue
    expect(nightOwl?.pillBg.toLowerCase()).toBe('#011627');

    const polarLight = FEATURED_THEME_PILLS.find((p) => p.id === 'polar-light');
    expect(polarLight?.pillText.toLowerCase()).toBe('#0f172a'); // Crisp slate
    expect(polarLight?.pillBg.toLowerCase()).toBe('#ffffff'); // White background
    expect(polarLight?.pillBorder.toLowerCase()).toBe('#7dd3fc'); // Sky blue border
  });

  it('defines workbench CSS colors for all 10 themes in themes dictionary', () => {
    const targetThemes: ThemeId[] = [
      'dracula',
      'tokyo-night',
      'cyberpunk',
      'one-dark',
      'monokai',
      'nord',
      'gruvbox-dark',
      'catppuccin-mocha',
      'night-owl',
      'polar-light',
    ];

    for (const themeId of targetThemes) {
      const theme = themes[themeId];
      expect(theme, `Theme ${themeId} should be defined`).toBeDefined();
      expect(theme.colors.bg).toBeDefined();
      expect(theme.colors.editor).toBeDefined();
      expect(theme.colors.accent).toBeDefined();
      expect(theme.colors.text).toBeDefined();
      expect(theme.colors.border).toBeDefined();
      expect(theme.colors.selection).toBeDefined();
    }
  });

  it('generates 2-part CodeMirror 6 extensions [themeView, syntaxHighlighting] for all 10 themes', () => {
    const targetThemes: ThemeId[] = [
      'dracula',
      'tokyo-night',
      'cyberpunk',
      'one-dark',
      'monokai',
      'nord',
      'gruvbox-dark',
      'catppuccin-mocha',
      'night-owl',
      'polar-light',
      'monokai-pro',
      'nord-frost',
    ];

    for (const themeId of targetThemes) {
      const exts = getEditorTheme(themeId);
      expect(exts, `Editor extensions for ${themeId} should be defined`).toBeDefined();
      expect(Array.isArray(exts)).toBe(true);
      expect((exts as any[]).length).toBe(2);
    }
  });

  it('hydrates DOM CSS variables and data-theme correctly for all 10 themes', () => {
    const root = document.documentElement;

    FEATURED_THEME_PILLS.forEach((pill) => {
      applyThemeToCssVariables(pill.id);
      const theme = themes[pill.id];

      expect(root.style.getPropertyValue('--xivig-bg')).toBe(theme.colors.bg);
      expect(root.style.getPropertyValue('--xivig-editor')).toBe(theme.colors.editor);
      expect(root.style.getPropertyValue('--xivig-accent')).toBe(theme.colors.accent);
      expect(root.style.getPropertyValue('--xivig-text')).toBe(theme.colors.text);
      expect(root.getAttribute('data-theme')).toBe(pill.id);
      expect(root.style.colorScheme).toBe(theme.isDark ? 'dark' : 'light');
    });
  });

  it('correctly handles aliases monokai-pro and nord-frost', () => {
    applyThemeToCssVariables('monokai-pro');
    expect(document.documentElement.getAttribute('data-theme')).toBe('monokai-pro');
    expect(document.documentElement.style.getPropertyValue('--xivig-accent')).toBe('#a6e22e');

    applyThemeToCssVariables('nord-frost');
    expect(document.documentElement.getAttribute('data-theme')).toBe('nord-frost');
    expect(document.documentElement.style.getPropertyValue('--xivig-accent')).toBe('#88c0d0');
  });

  it('verifies marketplace packages for the newly added themes', async () => {
    const marketplace = await useExtensionStore.getState().loadMarketplace();

    const gruvboxPkg = marketplace.find((p) => p.id === 'xivig-theme-gruvbox-dark');
    expect(gruvboxPkg).toBeDefined();
    expect(gruvboxPkg?.themeId).toBe('gruvbox-dark');

    const catppuccinPkg = marketplace.find((p) => p.id === 'xivig-theme-catppuccin-mocha');
    expect(catppuccinPkg).toBeDefined();
    expect(catppuccinPkg?.themeId).toBe('catppuccin-mocha');

    const nightOwlPkg = marketplace.find((p) => p.id === 'xivig-theme-night-owl');
    expect(nightOwlPkg).toBeDefined();
    expect(nightOwlPkg?.themeId).toBe('night-owl');

    const polarPkg = marketplace.find((p) => p.id === 'xivig-theme-polar-light');
    expect(polarPkg).toBeDefined();
    expect(polarPkg?.themeId).toBe('polar-light');
  });

  it('allows activating each theme via useSettingsStore', () => {
    const updateSettings = useSettingsStore.getState().updateSettings;

    FEATURED_THEME_PILLS.forEach((pill) => {
      updateSettings({ theme: pill.id });
      expect(useSettingsStore.getState().settings.theme).toBe(pill.id);
    });
  });
});
