// @vitest-environment jsdom
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
import React from 'react';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { Menubar } from '../components/menubar/Menubar';
import { useSettingsStore } from '../stores/settingsStore';

describe('Menubar: Tools Menu Theme Selection Submenu', () => {
  let container: HTMLDivElement;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    useSettingsStore.setState({
      settings: {
        ...useSettingsStore.getState().settings,
        theme: 'dracula',
      },
    });
  });

  afterEach(() => {
    document.body.removeChild(container);
  });

  it('renders Tools menu with Theme Selection submenu item and activates themes on click', async () => {
    const root = createRoot(container);
    await act(async () => {
      root.render(<Menubar />);
    });

    // 1. Find the "Tools" trigger button and click to open dropdown
    const toolsButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Tools'
    );
    expect(toolsButton).toBeDefined();

    await act(async () => {
      toolsButton?.click();
    });

    // 2. Verify "Theme Selection" is present in Tools menu
    const themeSelectionButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Theme Selection')
    );
    expect(themeSelectionButton).toBeDefined();

    // 3. Click / hover "Theme Selection" to open the submenu flyout
    await act(async () => {
      themeSelectionButton?.click();
    });

    // 4. Verify the 10 featured themes are present in the submenu
    const submenuText = Array.from(container.querySelectorAll('button')).map(
      (b) => b.textContent?.trim() || ''
    );

    expect(submenuText.some((txt) => txt.includes('Dracula (Official)'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Tokyo Night'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Cyberpunk 2077'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('One Dark Pro'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Monokai Pro'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Nord Frost'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Gruvbox Dark'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Catppuccin Mocha'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Night Owl'))).toBe(true);
    expect(submenuText.some((txt) => txt.includes('Polar Light'))).toBe(true);

    // 5. Click "Gruvbox Dark" to activate it
    const gruvboxButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Gruvbox Dark')
    );
    expect(gruvboxButton).toBeDefined();

    await act(async () => {
      gruvboxButton?.click();
    });

    // Verify settings store updated
    expect(useSettingsStore.getState().settings.theme).toBe('gruvbox-dark');

    // 6. Reopen Tools -> Theme Selection and switch to "Cyberpunk 2077"
    await act(async () => {
      toolsButton?.click();
    });
    const themeSelBtn2 = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Theme Selection')
    );
    await act(async () => {
      themeSelBtn2?.click();
    });

    const cyberpunkButton = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('Cyberpunk 2077')
    );
    expect(cyberpunkButton).toBeDefined();

    await act(async () => {
      cyberpunkButton?.click();
    });

    expect(useSettingsStore.getState().settings.theme).toBe('cyberpunk');

    await act(async () => {
      root.unmount();
    });
  });
});
