import {
  type AppAppearance,
  type AppAppearancePreference,
  DEFAULT_APP_APPEARANCE,
  DEFAULT_TRANSPARENT_WINDOW,
  selectedThemePalette,
} from "@openbot/contracts/app-appearance";
import { type BrowserWindow, nativeTheme } from "electron";

const LIGHT_WINDOW_BACKGROUND = "#fefefe";

const GLASS_VIBRANCY = "under-window";

const NATIVE_FRAME_FOLLOWS_THEME = process.platform === "win32";

const MAC_SIDEBAR_VIBRANCY = process.platform === "darwin";

let current: AppAppearancePreference = {
  appearance: DEFAULT_APP_APPEARANCE,
  transparentWindow: DEFAULT_TRANSPARENT_WINDOW,
  palette: null,
  palettes: [],
  chatBackgroundLight: null,
  chatBackgroundDark: null,
  interfaceFont: null,
  codeFont: null,
};
const listeners = new Set<() => void>();

export function setWindowAppearance(preference: AppAppearancePreference): void {
  current = { ...preference };
  const appearance = selectedThemePalette(preference)?.scheme ?? preference.appearance;
  nativeTheme.themeSource =
    preference.transparentWindow || MAC_SIDEBAR_VIBRANCY || NATIVE_FRAME_FOLLOWS_THEME ? appearance : "system";
  for (const listener of listeners) listener();
}

export function windowBackgroundColor(darkColor: string): string {
  const palette = selectedThemePalette(current);
  if (palette !== null) return palette.colors.canvas.slice(0, 7);
  const dark = current.appearance === "system" ? nativeTheme.shouldUseDarkColors : current.appearance === "dark";
  return dark ? darkColor : LIGHT_WINDOW_BACKGROUND;
}

export function followAppearance(window: BrowserWindow, darkColor: string): void {
  const update = () => {
    if (!window.isDestroyed()) window.setBackgroundColor(windowBackgroundColor(darkColor));
  };
  follow(window, update);
}

export function setInitialNativeFrameTheme(appearance: AppAppearance): void {
  if (NATIVE_FRAME_FOLLOWS_THEME) nativeTheme.themeSource = appearance;
}

export function setInitialWindowGlass(transparentWindow: boolean): void {
  current = { ...current, transparentWindow };
}

export interface WindowGlassOptions {
  sidebarVibrancy?: boolean;
}

function usesWindowGlass(options?: WindowGlassOptions): boolean {
  return current.transparentWindow || (MAC_SIDEBAR_VIBRANCY && options?.sidebarVibrancy === true);
}

export function glassWindowOptions(
  darkColor: string,
  options?: WindowGlassOptions,
): { vibrancy: typeof GLASS_VIBRANCY; visualEffectState: "followWindow" } | { backgroundColor: string } {
  return usesWindowGlass(options)
    ? { vibrancy: GLASS_VIBRANCY, visualEffectState: "followWindow" }
    : { backgroundColor: windowBackgroundColor(darkColor) };
}

export function followWindowGlass(window: BrowserWindow, darkColor: string, options?: WindowGlassOptions): void {
  let glass = usesWindowGlass(options);
  let lastBackground = "";
  const update = () => {
    if (window.isDestroyed()) return;
    const nextGlass = usesWindowGlass(options);
    if (nextGlass !== glass) {
      glass = nextGlass;
      window.setVibrancy(glass ? GLASS_VIBRANCY : null);
    }
    const nextBackground = glass ? "#00000000" : windowBackgroundColor(darkColor);
    if (nextBackground !== lastBackground) {
      lastBackground = nextBackground;
      window.setBackgroundColor(nextBackground);
    }
  };
  update();
  follow(window, update);
}

function follow(window: BrowserWindow, update: () => void): void {
  nativeTheme.on("updated", update);
  listeners.add(update);
  window.once("closed", () => {
    nativeTheme.off("updated", update);
    listeners.delete(update);
  });
}
