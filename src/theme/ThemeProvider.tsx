"use client";

import {
  createContext,
  useCallback,
  useContext,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

export const THEME_STORAGE_KEY = "spider-hub-dashboard.theme";
/** Khoá lưu lựa chọn bật/tắt hiệu ứng nền (vệt quét màn hình, con trỏ). */
export const EFFECTS_STORAGE_KEY = "spider-hub-dashboard.effects";

export type ColorTheme = "light" | "dark";
export type EffectMode = "on" | "off";

const themeListeners = new Set<() => void>();
const effectListeners = new Set<() => void>();

/**
 * Báo cho mọi component đang nghe rằng lựa chọn đã đổi.
 * Dùng chung cho cả theme và hiệu ứng, chỉ khác tập listener.
 */
function notify(listeners: Set<() => void>): void {
  for (const listener of listeners) {
    listener();
  }
}

/*** Đăng ký một listener; trả về hàm huỷ đăng ký. ***/
function subscribeTo(listeners: Set<() => void>): (callback: () => void) => () => void {
  return (callback: () => void) => {
    listeners.add(callback);
    return () => {
      listeners.delete(callback);
    };
  };
}

/*** Đọc theme đã lưu; mặc định là "dark" - giao diện terminal tối. ***/
function readStoredTheme(): ColorTheme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "light" ? "light" : "dark";
  } catch {
    return "dark";
  }
}

/*** Đọc lựa chọn hiệu ứng; mặc định bật, nhưng tôn trọng prefers-reduced-motion. ***/
function readStoredEffects(): EffectMode {
  try {
    const stored = window.localStorage.getItem(EFFECTS_STORAGE_KEY);
    if (stored === "on" || stored === "off") {
      return stored;
    }
  } catch {
    return "off";
  }
  return prefersReducedMotion() ? "off" : "on";
}

/*** Máy có bật "giảm chuyển động" không; SSR coi như không. ***/
function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getThemeSnapshot(): ColorTheme {
  return readStoredTheme();
}

function getThemeServerSnapshot(): ColorTheme {
  return "dark";
}

function getEffectsSnapshot(): EffectMode {
  return readStoredEffects();
}

function getEffectsServerSnapshot(): EffectMode {
  return "on";
}

/**
 * Áp theme lên <html>: class `.dark` cho Tailwind, data-theme cho CSS
 * thuần, và color-scheme để thanh cuộn / control gốc của trình duyệt đi
 * theo đúng chế độ (nếu không, thanh cuộn vẫn sáng trên nền tối).
 */
function applyDomTheme(theme: ColorTheme): void {
  document.documentElement.classList.toggle("dark", theme === "dark");
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
}

/*** Áp lựa chọn hiệu ứng; `off` tắt mọi hoạt ảnh trang trí. ***/
function applyDomEffects(mode: EffectMode): void {
  document.documentElement.dataset.effects = mode;
}

function setStoredTheme(next: ColorTheme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    /* localStorage bị chặn - theme vẫn đổi trong phiên này */
  }
  applyDomTheme(next);
  notify(themeListeners);
}

function setStoredEffects(next: EffectMode): void {
  try {
    window.localStorage.setItem(EFFECTS_STORAGE_KEY, next);
  } catch {
    /* localStorage bị chặn - hiệu ứng vẫn đổi trong phiên này */
  }
  applyDomEffects(next);
  notify(effectListeners);
}

interface ThemeContextValue {
  theme: ColorTheme;
  setTheme: (theme: ColorTheme) => void;
  toggleTheme: () => void;
  effects: EffectMode;
  setEffects: (mode: EffectMode) => void;
  toggleEffects: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

/**
 * Nguồn duy nhất cho theme và hiệu ứng nền của app.
 *
 * Đọc localStorage qua `useSyncExternalStore` để bản render đầu tiên trên
 * client đã đúng chế độ (không nháy trắng rồi mới tối): server snapshot là
 * "dark" - đúng với mặc định - và client đồng bộ ngay sau khi hydrate.
 */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeTo(themeListeners), getThemeSnapshot, getThemeServerSnapshot);
  const effects = useSyncExternalStore(
    subscribeTo(effectListeners),
    getEffectsSnapshot,
    getEffectsServerSnapshot,
  );

  useLayoutEffect(() => {
    applyDomTheme(theme);
    applyDomEffects(effects);
  }, [theme, effects]);

  // Máy đang bật "giảm chuyển động" thì tắt hiệu ứng, kể cả khi đã lưu "on"
  // từ trước. Người dùng vẫn bật lại được bằng tay.
  useLayoutEffect(() => {
    if (!window.matchMedia) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => {
      if (query.matches && readStoredEffects() === "on") {
        setStoredEffects("off");
      }
    };
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  const toggleTheme = useCallback(() => {
    setStoredTheme(readStoredTheme() === "dark" ? "light" : "dark");
  }, []);

  const toggleEffects = useCallback(() => {
    setStoredEffects(readStoredEffects() === "on" ? "off" : "on");
  }, []);

  const value = useMemo(
    () => ({
      theme,
      setTheme: setStoredTheme,
      toggleTheme,
      effects,
      setEffects: setStoredEffects,
      toggleEffects,
    }),
    [theme, toggleTheme, effects, toggleEffects],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/*** Lấy theme hiện tại; ném lỗi nếu dùng ngoài ThemeProvider. ***/
export function useColorTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useColorTheme must be used within ThemeProvider");
  }
  return context;
}
