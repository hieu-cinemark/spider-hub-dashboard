"use client";

import { useTranslation } from "@/i18n/LocaleProvider";
import { SUPPORTED_LOCALES, type Locale } from "@/i18n/translations";

const LOCALE_LABEL: Record<Locale, string> = { en: "EN", vi: "VI" };

/**
 * Nút chuyển ngôn ngữ EN / VI.
 *
 * Trước đây bản "dark" dùng nền trắng và chữ hex cứng - chỉ đọc được khi đặt
 * trên nền sáng. Nay cả hai biến thể dùng token (--card / --ink / --muted),
 * nên nút đọc đúng ở cả thanh bên tối lẫn trang đăng nhập sáng.
 */
export default function LocaleSwitcher({ variant = "dark" }: { variant?: "dark" | "light" }) {
  const { locale, setLocale, t } = useTranslation();
  const isLight = variant === "light";

  return (
    <div
      className={`flex items-center gap-0.5 rounded-full border border-[var(--line)] p-0.5 ${
        isLight ? "bg-[var(--paper-deep)]" : "bg-[var(--card)]"
      }`}
      role="group"
      aria-label={t("language")}
    >
      {SUPPORTED_LOCALES.map((option) => {
        const active = option === locale;
        return (
          <button
            key={option}
            type="button"
            onClick={() => setLocale(option)}
            aria-pressed={active}
            className={`cursor-pointer rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide transition-colors ${
              active
                ? "bg-[var(--accent)] text-[var(--paper)]"
                : "text-[var(--muted)] hover:text-[var(--ink)]"
            }`}
          >
            {LOCALE_LABEL[option]}
          </button>
        );
      })}
    </div>
  );
}
