"use client";

import type { ReactNode } from "react";

/**
 * Chip lọc dùng chung cho mọi thanh lọc trong app (nền tảng, cảm xúc,
 * chế độ xem...).
 *
 * Vì sao có component riêng: nút antd tô icon theo màu chữ của nút nên
 * mọi icon lọc trông như cùng một cục xám. Ở đây icon nằm trong một ô
 * vuông bo góc nhỏ có màu riêng, nhờ vậy thanh lọc đọc được bằng mắt
 * trong khi vẫn tiết chế màu.
 *
 * Hai trạng thái:
 *   - chưa chọn: nền trong, viền mảnh, nhãn màu phụ, icon có màu nhạt;
 *   - đang chọn: nền pha màu nhấn, viền màu nhấn, nhãn màu chính.
 * Không dùng bóng đổ - trạng thái chọn thể hiện bằng màu viền và nền.
 */
export default function FilterChip({
  active,
  icon,
  label,
  count,
  onClick,
  accent = "var(--accent)",
  title,
}: {
  active: boolean;
  icon?: ReactNode;
  label: ReactNode;
  count?: number | string;
  onClick: () => void;
  /** Màu nhấn của chip; mặc định là màu nhấn chung của app. */
  accent?: string;
  title?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-pressed={active}
      className={[
        "inline-flex shrink-0 items-center gap-1.5 rounded border px-2 py-1 font-mono text-[12px] font-semibold",
        "transition-colors duration-150",
        active
          ? "border-[color-mix(in_srgb,var(--accent)_45%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_14%,var(--card))] text-[var(--ink)]"
          : "border-[var(--line)] bg-transparent text-[var(--ink-soft)] hover:border-[var(--line-strong)] hover:text-[var(--ink)]",
      ].join(" ")}
    >
      {icon ? (
        <span className="inline-flex shrink-0 items-center text-[12px]" style={{ color: accent }} aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className="whitespace-nowrap">{label}</span>
      {count !== undefined && count !== null ? (
        <span className="rounded-sm px-1 text-[10.5px] font-bold tabular-nums text-[var(--muted)]">{count}</span>
      ) : null}
    </button>
  );
}
