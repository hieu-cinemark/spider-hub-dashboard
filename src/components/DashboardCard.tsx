"use client";

import { Card, type CardProps } from "antd";
import type { ReactNode } from "react";
import Hint, { SHORT_DESC_MAX } from "./Hint";

/**
 * Tiêu đề card kiểu comment trong code: `// QUEUE`.
 *
 * Chỉ một dòng chữ nhỏ, viết hoa, giãn chữ - không icon trang trí, không
 * nền. Mô tả dài chuyển vào Hint để tiêu đề card không bị ngợp.
 */
export function CardHeading({ title, desc, icon }: { title: string; desc?: string; icon?: ReactNode }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5">
      {icon ? (
        <span className="shrink-0 text-[11px] text-[var(--accent-deep)]" aria-hidden>
          {icon}
        </span>
      ) : null}
      <span className="card-comment-title truncate-1">{title}</span>
      {desc && desc.length > SHORT_DESC_MAX ? <Hint text={desc} /> : null}
    </div>
  );
}

/**
 * Khung card duy nhất của app.
 *
 * Bề mặt chỉ sáng hơn nền một nấc, viền 1px xanh lá xám mờ, không bóng
 * đổ. `dash-card` mang các override cho phần thân/header của antd Card.
 */
export default function DashboardCard({ className, ...props }: CardProps) {
  return <Card className={`dash-card ${className ?? ""}`} {...props} />;
}
