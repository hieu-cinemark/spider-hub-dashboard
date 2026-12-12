"use client";

import { DownOutlined } from "@ant-design/icons";
import { Button, Dropdown } from "antd";
import type { ReactNode } from "react";

/**
 * Tiêu đề một khối trong trang.
 *
 * Dạng `// TÊN KHỐI` viết hoa, giãn chữ - cùng ngôn ngữ với tiêu đề card,
 * để người dùng quét trang theo các khối có tên thay vì đoán từ nội dung.
 */
function SectionTitle({ title }: { title: ReactNode }) {
  return <span className="card-comment-title">{title}</span>;
}

/**
 * Tiêu đề khối kèm mô tả ngắn và chỗ đặt hành động.
 *
 * `desc` là chữ thường màu mờ, cắt một dòng; mô tả dài nên nằm trong
 * Tooltip của chính nơi gọi.
 */
export default function SectionHeader({
  title,
  desc,
  actions,
}: {
  title: ReactNode;
  desc?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[var(--line)] pb-2">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <SectionTitle title={title} />
        {desc ? <span className="min-w-0 truncate-1 text-[11.5px] text-[var(--muted)]">{desc}</span> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

/** Menu "thêm hành động" cấp khối. */
export function SectionActions({
  items,
  label,
}: {
  items: { key: string; label: ReactNode; onClick?: () => void; danger?: boolean }[];
  label: string;
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        items: items.map((item) => ({
          key: item.key,
          label: item.label,
          danger: item.danger,
          onClick: item.onClick,
        })),
      }}
    >
      <Button size="small" icon={<DownOutlined />} aria-label={label} />
    </Dropdown>
  );
}
