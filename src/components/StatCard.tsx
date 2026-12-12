"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import DashboardCard from "@/components/DashboardCard";
import { SkelBlock } from "@/components/PageSkeleton";

/**
 * Một ô số liệu (KPI) kiểu bàn điều khiển.
 *
 * Nhãn nhỏ viết hoa ở trên, số lớn dạng mono + tabular-nums ở dưới - số
 * không nhảy cột khi giá trị đổi. Màu là ngữ nghĩa, không trang trí: chỉ
 * cảnh báo/lỗi mới được tô, số bình thường dùng màu chữ chính.
 */
export default function StatCard({
  title,
  value,
  suffix,
  icon,
  loading,
  tone,
  delta,
  hint,
  href,
}: {
  title: string;
  value: number | string;
  suffix?: string;
  icon?: ReactNode;
  loading?: boolean;
  tone?: "danger" | "warning" | "ok";
  delta?: ReactNode;
  hint?: ReactNode;
  href?: string;
}) {
  const accent =
    tone === "danger"
      ? "var(--danger)"
      : tone === "warning"
        ? "var(--warn)"
        : tone === "ok"
          ? "var(--accent-deep)"
          : "var(--ink)";

  const card = (
    <DashboardCard className={`h-full w-full ${href ? "cursor-pointer" : ""}`}>
      <div className="flex h-full min-w-0 flex-col justify-between gap-2">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="micro-label truncate-1" title={title}>
            {title}
          </span>
          {icon ? (
            <span className="shrink-0 text-[12px] text-[var(--muted)]" aria-hidden>
              {icon}
            </span>
          ) : null}
        </div>
        <div className="min-w-0">
          {loading ? (
            <>
              <SkelBlock className="h-6 w-20" />
              <SkelBlock className="mt-2 h-2.5 w-14" />
            </>
          ) : (
            <>
              <div className="flex min-w-0 items-baseline gap-1.5">
                <span
                  className="font-mono text-[24px] leading-none font-semibold tracking-tight tabular-nums"
                  style={{ color: accent }}
                >
                  {typeof value === "number" ? value.toLocaleString() : value}
                </span>
                {suffix ? <span className="text-[11.5px] font-medium text-[var(--muted)]">{suffix}</span> : null}
              </div>
              {delta ? <div className="mt-1.5">{delta}</div> : null}
              {hint ? (
                <div
                  className="mt-1 text-[11px] leading-snug"
                  style={{
                    color:
                      tone === "danger"
                        ? "var(--danger)"
                        : tone === "warning"
                          ? "var(--warn)"
                          : "var(--muted)",
                  }}
                >
                  {hint}
                </div>
              ) : null}
            </>
          )}
        </div>
      </div>
    </DashboardCard>
  );

  if (!href || loading) {
    return card;
  }
  return (
    <Link href={href} className="block h-full text-inherit no-underline">
      {card}
    </Link>
  );
}
