export type ThemeId =
  | 'xivig-dark'
  | 'dracula'
  | 'tokyo-night'
  | 'cyberpunk'
  | 'one-dark'
  | 'monokai'
  | 'monokai-pro'
  | 'nord'
  | 'nord-frost'
  | 'gruvbox-dark'
  | 'catppuccin-mocha'
  | 'night-owl'
  | 'polar-light'
  | 'solarized-light'
  | 'github-dark'
  | 'synthwave'
  | (string & {});

export interface ThemePillStyle {
  bg: string;
  border: string;
  text: string;
}

export interface ThemeColors {
  id: ThemeId;
  name: string;
  isDark: boolean;
  pill?: ThemePillStyle;
  colors: {
    bg: string;
    surface: string;
    surfaceHover: string;
    sidebar: string;
    activityBar: string;
    tabActive: string;
    tabInactive: string;
    editor: string;
    statusbar: string;
    accent: string;
    accentHover: string;
    text: string;
    textMuted: string;
    textDim: string;
    border: string;
    borderSubtle: string;
    selection: string;
  };
}

export const themes: Record<ThemeId, ThemeColors> = {
  'xivig-dark': {
    id: 'xivig-dark',
    name: 'XivCode Dark (Default)',
    isDark: true,
    colors: {
      bg: '#17191f',
      surface: '#1d2028',
      surfaceHover: '#262a35',
      sidebar: '#191b22',
      activityBar: '#13151a',
      tabActive: '#17191f',
      tabInactive: '#1b1e26',
      editor: '#17191f',
      statusbar: '#13151a',
      accent: '#6c8cff',
      accentHover: '#5879f5',
      text: '#e5e7eb',
      textMuted: '#9299a8',
      textDim: '#646b7a',
      border: '#2c313d',
      borderSubtle: '#21252f',
      selection: 'rgba(108, 140, 255, 0.45)',
    },
  },
  'monokai': {
    id: 'monokai',
    name: 'Monokai Pro',
    isDark: true,
    pill: {
      bg: '#222222',
      border: '#3e3d32',
      text: '#a6e22e',
    },
    colors: {
      bg: '#272822',
      surface: '#1e1f1c',
      surfaceHover: '#3e3d32',
      sidebar: '#1e1f1c',
      activityBar: '#141412',
      tabActive: '#272822',
      tabInactive: '#1e1f1c',
      editor: '#272822',
      statusbar: '#1e1f1c',
      accent: '#a6e22e',
      accentHover: '#e6db74',
      text: '#f8f8f2',
      textMuted: '#90908a',
      textDim: '#75715e',
      border: '#3e3d32',
      borderSubtle: '#2f302b',
      selection: 'rgba(73, 72, 62, 0.75)',
    },
  },
  'monokai-pro': {
    id: 'monokai-pro',
    name: 'Monokai Pro',
    isDark: true,
    pill: {
      bg: '#222222',
      border: '#3e3d32',
      text: '#a6e22e',
    },
    colors: {
      bg: '#272822',
      surface: '#1e1f1c',
      surfaceHover: '#3e3d32',
      sidebar: '#1e1f1c',
      activityBar: '#141412',
      tabActive: '#272822',
      tabInactive: '#1e1f1c',
      editor: '#272822',
      statusbar: '#1e1f1c',
      accent: '#a6e22e',
      accentHover: '#e6db74',
      text: '#f8f8f2',
      textMuted: '#90908a',
      textDim: '#75715e',
      border: '#3e3d32',
      borderSubtle: '#2f302b',
      selection: 'rgba(73, 72, 62, 0.75)',
    },
  },
  'dracula': {
    id: 'dracula',
    name: 'Dracula (Official)',
    isDark: true,
    pill: {
      bg: '#282a36',
      border: '#44475a',
      text: '#f8f8f2',
    },
    colors: {
      bg: '#282a36',
      surface: '#21222c',
      surfaceHover: '#343746',
      sidebar: '#21222c',
      activityBar: '#191a21',
      tabActive: '#282a36',
      tabInactive: '#21222c',
      editor: '#282a36',
      statusbar: '#191a21',
      accent: '#bd93f9',
      accentHover: '#ff79c6',
      text: '#f8f8f2',
      textMuted: '#9a9bb8',
      textDim: '#6272a4',
      border: '#44475a',
      borderSubtle: '#343746',
      selection: 'rgba(68, 71, 90, 0.65)',
    },
  },
  'one-dark': {
    id: 'one-dark',
    name: 'One Dark Pro',
    isDark: true,
    pill: {
      bg: '#282c34',
      border: '#3e4451',
      text: '#abb2bf',
    },
    colors: {
      bg: '#282c34',
      surface: '#21252b',
      surfaceHover: '#2c313a',
      sidebar: '#21252b',
      activityBar: '#1b1d23',
      tabActive: '#282c34',
      tabInactive: '#21252b',
      editor: '#282c34',
      statusbar: '#1b1d23',
      accent: '#61afef',
      accentHover: '#528bff',
      text: '#abb2bf',
      textMuted: '#5c6370',
      textDim: '#4b5263',
      border: '#181a1f',
      borderSubtle: '#21252b',
      selection: 'rgba(62, 68, 81, 0.7)',
    },
  },
  'nord': {
    id: 'nord',
    name: 'Nord Frost',
    isDark: true,
    pill: {
      bg: '#2e3440',
      border: '#3b4252',
      text: '#88c0d0',
    },
    colors: {
      bg: '#2e3440',
      surface: '#242933',
      surfaceHover: '#3b4252',
      sidebar: '#242933',
      activityBar: '#1f232a',
      tabActive: '#2e3440',
      tabInactive: '#242933',
      editor: '#2e3440',
      statusbar: '#1f232a',
      accent: '#88c0d0',
      accentHover: '#81a1c1',
      text: '#eceff4',
      textMuted: '#d8dee9',
      textDim: '#4c566a',
      border: '#3b4252',
      borderSubtle: '#2e3440',
      selection: 'rgba(136, 192, 208, 0.25)',
    },
  },
  'nord-frost': {
    id: 'nord-frost',
    name: 'Nord Frost',
    isDark: true,
    pill: {
      bg: '#2e3440',
      border: '#3b4252',
      text: '#88c0d0',
    },
    colors: {
      bg: '#2e3440',
      surface: '#242933',
      surfaceHover: '#3b4252',
      sidebar: '#242933',
      activityBar: '#1f232a',
      tabActive: '#2e3440',
      tabInactive: '#242933',
      editor: '#2e3440',
      statusbar: '#1f232a',
      accent: '#88c0d0',
      accentHover: '#81a1c1',
      text: '#eceff4',
      textMuted: '#d8dee9',
      textDim: '#4c566a',
      border: '#3b4252',
      borderSubtle: '#2e3440',
      selection: 'rgba(136, 192, 208, 0.25)',
    },
  },
  'tokyo-night': {
    id: 'tokyo-night',
    name: 'Tokyo Night',
    isDark: true,
    pill: {
      bg: '#1a1b26',
      border: '#292e42',
      text: '#c0caf5',
    },
    colors: {
      bg: '#1a1b26',
      surface: '#16161e',
      surfaceHover: '#292e42',
      sidebar: '#16161e',
      activityBar: '#13141c',
      tabActive: '#1a1b26',
      tabInactive: '#16161e',
      editor: '#1a1b26',
      statusbar: '#13141c',
      accent: '#7aa2f7',
      accentHover: '#bb9af7',
      text: '#c0caf5',
      textMuted: '#9aa5ce',
      textDim: '#565f89',
      border: '#292e42',
      borderSubtle: '#1f2335',
      selection: 'rgba(122, 162, 247, 0.25)',
    },
  },
  'cyberpunk': {
    id: 'cyberpunk',
    name: 'Cyberpunk 2077',
    isDark: true,
    pill: {
      bg: '#07080f',
      border: '#ff0055',
      text: '#00f0ff',
    },
    colors: {
      bg: '#07080f',
      surface: '#0f121d',
      surfaceHover: '#1c223c',
      sidebar: '#0a0c14',
      activityBar: '#05060a',
      tabActive: '#07080f',
      tabInactive: '#0f121d',
      editor: '#07080f',
      statusbar: '#05060a',
      accent: '#00f0ff',
      accentHover: '#ff0055',
      text: '#00f0ff',
      textMuted: '#9ca3af',
      textDim: '#ff0055',
      border: '#ff0055',
      borderSubtle: '#2a1f3d',
      selection: 'rgba(0, 240, 255, 0.28)',
    },
  },
  'gruvbox-dark': {
    id: 'gruvbox-dark',
    name: 'Gruvbox Dark',
    isDark: true,
    pill: {
      bg: '#282828',
      border: '#504945',
      text: '#fabd2f',
    },
    colors: {
      bg: '#282828',
      surface: '#1d2021',
      surfaceHover: '#3c3836',
      sidebar: '#1d2021',
      activityBar: '#141617',
      tabActive: '#282828',
      tabInactive: '#1d2021',
      editor: '#282828',
      statusbar: '#1d2021',
      accent: '#fabd2f',
      accentHover: '#fe8019',
      text: '#ebdbb2',
      textMuted: '#a89984',
      textDim: '#928374',
      border: '#504945',
      borderSubtle: '#3c3836',
      selection: 'rgba(215, 153, 33, 0.35)',
    },
  },
  'catppuccin-mocha': {
    id: 'catppuccin-mocha',
    name: 'Catppuccin Mocha',
    isDark: true,
    pill: {
      bg: '#1e1e2e',
      border: '#313244',
      text: '#cba6f7',
    },
    colors: {
      bg: '#1e1e2e',
      surface: '#181825',
      surfaceHover: '#313244',
      sidebar: '#181825',
      activityBar: '#11111b',
      tabActive: '#1e1e2e',
      tabInactive: '#181825',
      editor: '#1e1e2e',
      statusbar: '#11111b',
      accent: '#cba6f7',
      accentHover: '#f5c2e7',
      text: '#cdd6f4',
      textMuted: '#a6adc8',
      textDim: '#6c7086',
      border: '#313244',
      borderSubtle: '#181825',
      selection: 'rgba(203, 166, 247, 0.28)',
    },
  },
  'night-owl': {
    id: 'night-owl',
    name: 'Night Owl',
    isDark: true,
    pill: {
      bg: '#011627',
      border: '#0b2942',
      text: '#82aaff',
    },
    colors: {
      bg: '#011627',
      surface: '#01111d',
      surfaceHover: '#0b2942',
      sidebar: '#01111d',
      activityBar: '#010e17',
      tabActive: '#011627',
      tabInactive: '#01111d',
      editor: '#011627',
      statusbar: '#010e17',
      accent: '#82aaff',
      accentHover: '#7fdbca',
      text: '#d6deeb',
      textMuted: '#7e97ac',
      textDim: '#5f7e97',
      border: '#0b2942',
      borderSubtle: '#01111d',
      selection: 'rgba(29, 59, 83, 0.7)',
    },
  },
  'polar-light': {
    id: 'polar-light',
    name: 'Polar Light',
    isDark: false,
    pill: {
      bg: '#ffffff',
      border: '#7dd3fc',
      text: '#0f172a',
    },
    colors: {
      bg: '#ffffff',
      surface: '#f8fafc',
      surfaceHover: '#f1f5f9',
      sidebar: '#f8fafc',
      activityBar: '#f1f5f9',
      tabActive: '#ffffff',
      tabInactive: '#f8fafc',
      editor: '#ffffff',
      statusbar: '#f1f5f9',
      accent: '#0284c7',
      accentHover: '#0369a1',
      text: '#0f172a',
      textMuted: '#475569',
      textDim: '#94a3b8',
      border: '#7dd3fc',
      borderSubtle: '#e2e8f0',
      selection: 'rgba(14, 165, 233, 0.2)',
    },
  },
  'solarized-light': {
    id: 'solarized-light',
    name: 'Solarized Light',
    isDark: false,
    colors: {
      bg: '#fdf6e3',
      surface: '#eee8d5',
      surfaceHover: '#e0d8c3',
      sidebar: '#eee8d5',
      activityBar: '#e4dcce',
      tabActive: '#fdf6e3',
      tabInactive: '#eee8d5',
      editor: '#fdf6e3',
      statusbar: '#e4dcce',
      accent: '#268bd2',
      accentHover: '#2aa198',
      text: '#073642',
      textMuted: '#657b83',
      textDim: '#93a1a1',
      border: '#d3cfc5',
      borderSubtle: '#e8e2d2',
      selection: 'rgba(38, 139, 210, 0.22)',
    },
  },
  'github-dark': {
    id: 'github-dark',
    name: 'GitHub Dark',
    isDark: true,
    colors: {
      bg: '#0d1117',
      surface: '#161b22',
      surfaceHover: '#21262d',
      sidebar: '#161b22',
      activityBar: '#090d12',
      tabActive: '#0d1117',
      tabInactive: '#161b22',
      editor: '#0d1117',
      statusbar: '#090d12',
      accent: '#58a6ff',
      accentHover: '#1f6feb',
      text: '#c9d1d9',
      textMuted: '#8b949e',
      textDim: '#6e7681',
      border: '#30363d',
      borderSubtle: '#21262d',
      selection: 'rgba(88, 166, 255, 0.25)',
    },
  },
  'synthwave': {
    id: 'synthwave',
    name: "SynthWave '84",
    isDark: true,
    colors: {
      bg: '#262335',
      surface: '#201d2d',
      surfaceHover: '#342f49',
      sidebar: '#201d2d',
      activityBar: '#181522',
      tabActive: '#262335',
      tabInactive: '#201d2d',
      editor: '#262335',
      statusbar: '#181522',
      accent: '#ff7edb',
      accentHover: '#fede5d',
      text: '#f8f8f2',
      textMuted: '#b6b1cc',
      textDim: '#847b9b',
      border: '#463f63',
      borderSubtle: '#342f49',
      selection: 'rgba(255, 126, 219, 0.28)',
    },
  },
};

export interface FeaturedThemePill {
  id: ThemeId;
  name: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
}

export const FEATURED_THEME_PILLS: FeaturedThemePill[] = [
  // Row 1
  { id: 'dracula', name: 'Dracula (Official)', pillBg: '#282a36', pillBorder: '#44475a', pillText: '#f8f8f2' },
  { id: 'tokyo-night', name: 'Tokyo Night', pillBg: '#1a1b26', pillBorder: '#292e42', pillText: '#c0caf5' },
  { id: 'cyberpunk', name: 'Cyberpunk 2077', pillBg: '#07080f', pillBorder: '#ff0055', pillText: '#00f0ff' },
  { id: 'one-dark', name: 'One Dark Pro', pillBg: '#282c34', pillBorder: '#3e4451', pillText: '#abb2bf' },
  { id: 'monokai', name: 'Monokai Pro', pillBg: '#222222', pillBorder: '#3e3d32', pillText: '#a6e22e' },
  // Row 2
  { id: 'nord', name: 'Nord Frost', pillBg: '#2e3440', pillBorder: '#3b4252', pillText: '#88c0d0' },
  { id: 'gruvbox-dark', name: 'Gruvbox Dark', pillBg: '#282828', pillBorder: '#504945', pillText: '#fabd2f' },
  { id: 'catppuccin-mocha', name: 'Catppuccin Mocha', pillBg: '#1e1e2e', pillBorder: '#313244', pillText: '#cba6f7' },
  { id: 'night-owl', name: 'Night Owl', pillBg: '#011627', pillBorder: '#0b2942', pillText: '#82aaff' },
  { id: 'polar-light', name: 'Polar Light', pillBg: '#ffffff', pillBorder: '#7dd3fc', pillText: '#0f172a' },
];

export function registerCustomTheme(customTheme: ThemeColors): void {
  themes[customTheme.id] = customTheme;
}

export function applyThemeToCssVariables(themeId: ThemeId): void {
  const resolvedId = (themeId === 'monokai-pro' ? 'monokai' : themeId === 'nord-frost' ? 'nord' : themeId) as ThemeId;
  const theme = themes[themeId] || themes[resolvedId] || themes['xivig-dark'];
  const root = document.documentElement;

  root.style.setProperty('--xivig-bg', theme.colors.bg);
  root.style.setProperty('--xivig-surface', theme.colors.surface);
  root.style.setProperty('--xivig-surface-hover', theme.colors.surfaceHover);
  root.style.setProperty('--xivig-sidebar', theme.colors.sidebar);
  root.style.setProperty('--xivig-activity-bar', theme.colors.activityBar);
  root.style.setProperty('--xivig-tab-active', theme.colors.tabActive);
  root.style.setProperty('--xivig-tab-inactive', theme.colors.tabInactive);
  root.style.setProperty('--xivig-editor', theme.colors.editor);
  root.style.setProperty('--xivig-statusbar', theme.colors.statusbar);
  root.style.setProperty('--xivig-accent', theme.colors.accent);
  root.style.setProperty('--xivig-accent-hover', theme.colors.accentHover);
  root.style.setProperty('--xivig-accent-active', theme.colors.selection);
  root.style.setProperty('--xivig-text', theme.colors.text);
  root.style.setProperty('--xivig-text-muted', theme.colors.textMuted);
  root.style.setProperty('--xivig-text-dim', theme.colors.textDim);
  root.style.setProperty('--xivig-border', theme.colors.border);
  root.style.setProperty('--xivig-border-subtle', theme.colors.borderSubtle);
  root.style.setProperty('--xivig-selection', theme.colors.selection);
  root.style.setProperty(
    '--xivig-selection-match',
    theme.colors.selection.replace(/[\d\.]+\)$/, '0.22)')
  );
  root.style.setProperty(
    '--xivig-active-line',
    theme.isDark ? 'rgba(255, 255, 255, 0.04)' : 'rgba(0, 0, 0, 0.04)'
  );

  root.style.colorScheme = theme.isDark ? 'dark' : 'light';
  root.setAttribute('data-theme', theme.id);
}
