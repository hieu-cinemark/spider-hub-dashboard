"use client";

import { Empty, Skeleton } from "antd";
import type { ReactNode } from "react";
import { useTranslation } from "@/i18n/LocaleProvider";

/**
 * Trạng thái rỗng: một dòng giải thích, không trang trí.
 *
 * Dùng `image={Empty.PRESENTED_IMAGE_SIMPLE}` để biểu tượng rỗng không
 * chiếm nửa màn hình - trong một bàn điều khiển, ô rỗng phải nhỏ hơn dữ
 * liệu thật, không lớn hơn.
 */
export function EmptyState({
  description,
  action,
  compact = false,
}: {
  description: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) {
  return (
    <div className={`flex flex-col items-center justify-center gap-2 ${compact ? "py-4" : "py-8"}`}>
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<span className="text-[12px]">{description}</span>} />
      {action}
    </div>
  );
}

export default EmptyState;

/** Khung chờ dùng chung - các dải xám nhấp nháy nhẹ, không spinner. */
export function LoadingState({ rows = 4, height = 36 }: { rows?: number; height?: number }) {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-live="polite">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="skel-block" style={{ height, opacity: 1 - index * 0.12 }} />
      ))}
    </div>
  );
}

/**
 * Trạng thái lỗi: một dòng lỗi + nút thử lại.
 *
 * Nút dùng `border` 1px thay vì nền đặc, để lỗi không thành một khối màu
 * đỏ lớn tranh chỗ với dữ liệu.
 */
export function ErrorState({
  message,
  onRetry,
  retryLabel,
}: {
  message: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  const { t } = useTranslation();
  const resolvedLabel = retryLabel ?? t("retry");

  return (
    <div className="flex flex-col items-center justify-center gap-2 py-6 text-center" role="alert">
      <p className="m-0 flex max-w-md items-start gap-1.5 font-mono text-[12px] leading-relaxed text-[var(--danger)]">
        <span className="term-status term-status--danger shrink-0">[FAIL]</span>
        <span className="min-w-0 text-left">{message}</span>
      </p>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="rounded border border-[var(--line-strong)] bg-transparent px-2.5 py-1 font-mono text-[11.5px] font-semibold text-[var(--ink)] transition-colors hover:border-[var(--accent)] hover:text-[var(--accent-deep)]"
        >
          {resolvedLabel}
        </button>
      ) : null}
    </div>
  );
}

/** Khung chờ cho một card biểu đồ. */
export function ChartSkeleton({ height = 260 }: { height?: number }) {
  return (
    <div className="flex w-full flex-col justify-end gap-2" style={{ height }} aria-busy="true">
      <Skeleton active paragraph={{ rows: 0 }} title={false} />
      <div className="skel-block w-full" style={{ height: height - 40, borderRadius: 4 }} />
    </div>
  );
}
