"use client";

import { Tooltip } from "antd";
import type { ReactNode } from "react";

/**
 * Nghĩa cố định của từng màu trong toàn app:
 *   ok      xanh phosphor - đang chạy, ổn định
 *   warning hổ phách       - cảnh báo, chậm, sắp cạn
 *   danger  đỏ             - lỗi, thất bại
 *   info    cyan           - thông tin trung tính
 *   neutral xám xanh       - không có trạng thái / không rõ
 *   running xanh phosphor  - đang chạy (biến thể của ok, có nhịp động)
 * Không thêm tông nào khác ngoài danh sách này.
 */
export type StatusTone = "ok" | "warning" | "danger" | "info" | "neutral" | "running";

/** Màu chữ của từng tông - lấy từ token, không hardcode mã màu. */
const TONE_COLOR: Record<StatusTone, string> = {
  ok: "var(--ok)",
  warning: "var(--warn)",
  danger: "var(--danger)",
  info: "var(--info)",
  running: "var(--accent)",
  neutral: "var(--muted)",
};

/** Nhãn mặc định dạng `[ OK ]`, `[WARN]`, `[FAIL]`, `[IDLE]`. */
const TONE_LABEL: Record<StatusTone, string> = {
  ok: "[ OK ]",
  warning: "[WARN]",
  danger: "[FAIL]",
  info: "[INFO]",
  running: "[ RUN]",
  neutral: "[IDLE]",
};

/**
 * Một nhãn trạng thái kiểu terminal.
 *
 * Chỉ chữ và màu - không nền đặc, không icon. Nhãn `[ OK ]` đọc được ngay
 * khi mắt đang lướt một bảng dài, và không tranh chỗ với dữ liệu trong ô.
 * Màu chữ luôn đạt tương phản AA trên mọi bề mặt của app (xem bảng
 * tương phản đã tính trong globals.css); vì vậy nhãn không dùng nền tô
 * để tránh trường hợp chữ xanh trên nền xanh.
 */
export default function StatusBadge({
  tone = "neutral",
  children,
  icon,
  title,
  className = "",
}: {
  tone?: StatusTone;
  /** Chữ thay cho nhãn mặc định; bỏ trống thì dùng nhãn của tông. */
  children?: ReactNode;
  /** Ký hiệu thay cho chữ (hiếm dùng - vd vòng xoay khi đang dừng job). */
  icon?: ReactNode;
  /** Tooltip giải thích - dùng khi nhãn ngắn không đủ nghĩa. */
  title?: ReactNode;
  className?: string;
}) {
  const body = (
    <span
      className={`term-status inline-flex ${className}`}
      style={{ color: TONE_COLOR[tone] }}
      data-tone={tone}
    >
      {icon}
      {children ?? (icon ? null : TONE_LABEL[tone])}
    </span>
  );
  return title ? <Tooltip title={title}>{body}</Tooltip> : body;
}

/** Một điểm màu + chữ - nhãn nhẹ hơn cả `[ OK ]`, dùng khi cần tiết chế. */
export function StatusDot({
  tone = "neutral",
  children,
  title,
}: {
  tone?: StatusTone;
  children: ReactNode;
  title?: ReactNode;
}) {
  const color = TONE_COLOR[tone];
  const body = (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] font-medium" style={{ color }}>
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
      <span className="truncate-1">{children}</span>
    </span>
  );
  return title ? <Tooltip title={title}>{body}</Tooltip> : body;
}

/** Mốc thời gian kiểu "lần cuối lúc..." - cùng một dấu mọi nơi. */
export function TimeMeta({ children, title }: { children: ReactNode; title?: ReactNode }) {
  const body = (
    <span className="inline-flex min-w-0 items-center gap-1.5 text-[12px] tabular-nums text-[var(--muted)]">
      <span aria-hidden className="text-[var(--ink-soft)]">
        @
      </span>
      <span className="truncate-1">{children}</span>
    </span>
  );
  return title ? <Tooltip title={title}>{body}</Tooltip> : body;
}

/**
 * Ánh xạ màu tag antd (mà các helper trạng thái đã trả về) sang tông
 * của app, để nhãn dựng bằng component này và nhãn dựng bằng Tag không
 * bao giờ nói hai điều khác nhau.
 */
export function toneFromTagColor(color: string | undefined): StatusTone {
  switch (color) {
    case "error":
    case "red":
    case "volcano":
    case "magenta":
      return "danger";
    case "warning":
    case "gold":
    case "orange":
      return "warning";
    case "success":
    case "green":
      return "ok";
    case "processing":
      return "running";
    case "blue":
    case "cyan":
      return "info";
    default:
      return "neutral";
  }
}
