import { create } from 'zustand';
import { ThemeId } from '../styles/themes';
import { useSettingsStore } from './settingsStore';
import { extensionManager } from '../extensions/runtime/extensionManager';

export type ExtensionCategory = 'All' | 'Themes' | 'Languages' | 'Productivity' | 'Formatters';

export interface ExtensionPackage {
  id: string;
  name: string;
  publisher: string;
  version: string;
  category: 'Themes' | 'Languages' | 'Productivity' | 'Formatters';
  description: string;
  iconBg: string;
  iconSymbol: string;
  downloads: string;
  rating: number;
  tags: string[];
  themeId?: ThemeId;
  readme: string;
}

interface ExtensionState {
  marketplace: ExtensionPackage[];
  isMarketplaceLoaded: boolean;
  installedIds: string[];
  enabledIds: string[];
  selectedExtension: ExtensionPackage | null;

  loadMarketplace: () => Promise<ExtensionPackage[]>;
  installExtension: (id: string) => Promise<void>;
  uninstallExtension: (id: string) => Promise<void>;
  toggleEnableExtension: (id: string) => Promise<void>;
  selectExtension: (pkg: ExtensionPackage | null) => void;
  loadInstalledExtensions: () => Promise<void>;
}

let marketplaceLoadPromise: Promise<ExtensionPackage[]> | null = null;

export const useExtensionStore = create<ExtensionState>((set, get) => ({
  marketplace: [],
  isMarketplaceLoaded: false,
  installedIds: ['xivig-theme-dracula', 'xivig-theme-nord', 'xivig-tool-todo', 'xivig-tool-rainbow', 'xivig-tool-bootstrap5', 'xivig-tool-laravel', 'xivig-tool-php', 'xivig-tool-swift'],
  enabledIds: ['xivig-theme-dracula', 'xivig-theme-nord', 'xivig-tool-todo', 'xivig-tool-rainbow', 'xivig-tool-bootstrap5', 'xivig-tool-laravel', 'xivig-tool-php', 'xivig-tool-swift'],
  selectedExtension: null,

  selectExtension: (pkg) => set({ selectedExtension: pkg }),

  loadMarketplace: async () => {
    const existing = get().marketplace;
    if (get().isMarketplaceLoaded && existing.length > 0) {
      return existing;
    }
    if (!marketplaceLoadPromise) {
      marketplaceLoadPromise = import('./extensionCatalog')
        .then((mod) => {
          set({ marketplace: mod.MARKETPLACE_EXTENSIONS, isMarketplaceLoaded: true });
          return mod.MARKETPLACE_EXTENSIONS;
        })
        .catch((err) => {
          marketplaceLoadPromise = null;
          throw err;
        });
    }
    return marketplaceLoadPromise;
  },

  installExtension: async (id) => {
    const catalog = await get().loadMarketplace();
    const pkg = catalog.find((m) => m.id === id);
    if (!pkg) return;

    const newInstalled = Array.from(new Set([...get().installedIds, id]));
    const newEnabled = Array.from(new Set([...get().enabledIds, id]));
    set({ installedIds: newInstalled, enabledIds: newEnabled });

    // Activate extension in extensionManager
    await extensionManager.activateExtension(id);

    // If it's a theme, automatically prompt or activate it!
    if (pkg.themeId) {
      useSettingsStore.getState().updateSettings({ theme: pkg.themeId });
    }

    // Persist to database
    if (typeof window !== 'undefined' && window.xivig?.setSetting) {
      window.xivig.setSetting('installed_extensions', JSON.stringify(newInstalled));
      window.xivig.setSetting('enabled_extensions', JSON.stringify(newEnabled));
    }
  },

  uninstallExtension: async (id) => {
    const catalog = await get().loadMarketplace();
    const pkg = catalog.find((m) => m.id === id);
    const newInstalled = get().installedIds.filter((item) => item !== id);
    const newEnabled = get().enabledIds.filter((item) => item !== id);
    set({ installedIds: newInstalled, enabledIds: newEnabled });

    // Deactivate extension in extensionManager
    await extensionManager.deactivateExtension(id);

    // If active theme was this uninstalled theme, switch back to xivig-dark
    if (pkg?.themeId && useSettingsStore.getState().settings.theme === pkg.themeId) {
      useSettingsStore.getState().updateSettings({ theme: 'xivig-dark' });
    }

    if (typeof window !== 'undefined' && window.xivig?.setSetting) {
      window.xivig.setSetting('installed_extensions', JSON.stringify(newInstalled));
      window.xivig.setSetting('enabled_extensions', JSON.stringify(newEnabled));
    }
  },

  toggleEnableExtension: async (id) => {
    const isEnabled = get().enabledIds.includes(id);
    const newEnabled = isEnabled
      ? get().enabledIds.filter((item) => item !== id)
      : [...get().enabledIds, id];

    set({ enabledIds: newEnabled });

    // Activate or deactivate in extension runtime
    if (isEnabled) {
      await extensionManager.deactivateExtension(id);
    } else {
      await extensionManager.activateExtension(id);
    }

    const catalog = await get().loadMarketplace();
    const pkg = catalog.find((m) => m.id === id);
    if (pkg?.themeId) {
      if (!isEnabled) {
        useSettingsStore.getState().updateSettings({ theme: pkg.themeId });
      } else if (useSettingsStore.getState().settings.theme === pkg.themeId) {
        useSettingsStore.getState().updateSettings({ theme: 'xivig-dark' });
      }
    }

    if (typeof window !== 'undefined' && window.xivig?.setSetting) {
      window.xivig.setSetting('enabled_extensions', JSON.stringify(newEnabled));
    }
  },

  loadInstalledExtensions: async () => {
    let installed = get().installedIds;
    let enabled = get().enabledIds;

    if (typeof window !== 'undefined' && window.xivig?.getSetting) {
      const savedInstalled = await window.xivig.getSetting('installed_extensions');
      const savedEnabled = await window.xivig.getSetting('enabled_extensions');
      if (savedInstalled) {
        try {
          const parsed = JSON.parse(savedInstalled);
          if (Array.isArray(parsed)) {
            installed = parsed;
            set({ installedIds: parsed });
          }
        } catch {}
      }
      if (savedEnabled) {
        try {
          const parsed = JSON.parse(savedEnabled);
          if (Array.isArray(parsed)) {
            enabled = parsed;
            set({ enabledIds: parsed });
          }
        } catch {}
      }
    }

    await extensionManager.init(installed, enabled);
  },
}));

// Note: Both extension catalog loading and extension manager activation are deferred
// so startup paints immediately without parsing 100KB+ of marketplace readme metadata.
