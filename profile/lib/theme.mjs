export const THEMES = {
  light: {
    mode: 'light',
    bg: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    muted: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    avatarEmpty: '#F1E2DD',
    avatarShades: [
      '#F9CFC9',
      '#F5ABA3',
      '#F0857B',
      '#E9564F',
      '#E1141A',
      '#B50E14',
      '#7C080C',
    ],
  },
  dark: {
    mode: 'dark',
    bg: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    muted: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    avatarEmpty: '#24100F',
    avatarShades: [
      '#4D0C10',
      '#771016',
      '#A3131A',
      '#CF151B',
      '#E93237',
      '#FF5A5E',
      '#FF9A9C',
    ],
  },
};

export function getTheme(mode = 'light') {
  return THEMES[mode] || THEMES.light;
}
