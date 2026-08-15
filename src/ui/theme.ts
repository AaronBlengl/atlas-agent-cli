import chalk from 'chalk';

export type ThemeName = 'atlas' | 'dark' | 'cyberpunk' | 'monochrome';

export interface ThemePalette {
  name: ThemeName;
  user: (text: string) => string;
  assistant: (text: string) => string;
  tool: (text: string) => string;
  mode: (text: string) => string;
  success: (text: string) => string;
  error: (text: string) => string;
}

const PALETTES: Record<ThemeName, ThemePalette> = {
  atlas: {
    name: 'atlas',
    user: (text) => chalk.bold.green(text),
    assistant: (text) => chalk.cyan(text),
    tool: (text) => chalk.yellow(text),
    mode: (text) => chalk.bold.magenta(text),
    success: (text) => chalk.green(text),
    error: (text) => chalk.red(text),
  },
  dark: {
    name: 'dark',
    user: (text) => chalk.bold.hex('#F59E0B')(text),
    assistant: (text) => chalk.hex('#3B82F6')(text),
    tool: (text) => chalk.hex('#10B981')(text),
    mode: (text) => chalk.bold.hex('#8B5CF6')(text),
    success: (text) => chalk.hex('#10B981')(text),
    error: (text) => chalk.hex('#EF4444')(text),
  },
  cyberpunk: {
    name: 'cyberpunk',
    user: (text) => chalk.bold.hex('#EC4899')(text),
    assistant: (text) => chalk.hex('#06B6D4')(text),
    tool: (text) => chalk.hex('#FACC15')(text),
    mode: (text) => chalk.bold.hex('#A855F7')(text),
    success: (text) => chalk.hex('#22C55E')(text),
    error: (text) => chalk.hex('#F43F5E')(text),
  },
  monochrome: {
    name: 'monochrome',
    user: (text) => chalk.bold.white(text),
    assistant: (text) => chalk.white(text),
    tool: (text) => chalk.gray(text),
    mode: (text) => chalk.bold.underline(text),
    success: (text) => chalk.white(text),
    error: (text) => chalk.bold.red(text),
  },
};

let currentTheme: ThemePalette = PALETTES.atlas;

export function setTheme(name: ThemeName): boolean {
  if (PALETTES[name]) {
    currentTheme = PALETTES[name];
    return true;
  }
  return false;
}

export function getTheme(): ThemePalette {
  return currentTheme;
}

export function listThemes(): ThemeName[] {
  return Object.keys(PALETTES) as ThemeName[];
}
