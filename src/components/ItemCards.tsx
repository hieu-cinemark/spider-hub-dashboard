"use client";

import { Button, Pagination } from "antd";
import type { ReactNode } from "react";
import EmptyState from "@/components/ui/EmptyState";
import { MobileCardSkeletonList } from "@/components/PageSkeleton";

/**
 * Danh sách thẻ dùng chung cho màn hình hẹp: cùng bộ đếm trang và nút
 * "tải thêm" với các bảng desktop, chỉ khác cách bày.
 */
export function ItemCardList<T>({
  items,
  loading,
  empty,
  rowKey,
  pagination,
  loadMore,
  children,
}: {
  items: T[];
  loading?: boolean;
  empty?: ReactNode;
  rowKey: (item: T) => string;
  // Phân trang số trên một mảng đã nạp đủ ở client (danh sách quản trị nhỏ:
  // phim/từ khoá/proxy/tài khoản - xem các nơi gọi usePagedList). Không dùng
  // cho bài/bình luận - xem `loadMore` bên dưới.
  pagination?: {
    current: number;
    pageSize: number;
    total: number;
    onChange: (page: number) => void;
    showTotal?: (total: number) => string;
  };
  // "Tải thêm" cho dữ liệu server phân trang theo keyset (bài/bình luận) - xem
  // chú thích của usePosts/useAllComments (keyset không nhảy tới "trang N"
  // được, chỉ nối thêm khúc tiếp theo). Loại trừ với `pagination` ở trên;
  // nơi gọi chỉ dùng một trong hai.
  loadMore?: {
    hasMore: boolean;
    loading: boolean;
    onLoadMore: () => void;
    label: string;
  };
  children: (item: T) => ReactNode;
}) {
  const pageItems =
    pagination && pagination.total === items.length
      ? items.slice((pagination.current - 1) * pagination.pageSize, pagination.current * pagination.pageSize)
      : items;

  if (loading) {
    return <MobileCardSkeletonList />;
  }

  if (!items.length) {
    return <div className="py-6">{empty ?? <EmptyState compact description="—" />}</div>;
  }

  return (
    <div className="flex flex-col gap-3">
      {pageItems.map((item) => (
        <div key={rowKey(item)} className="min-w-0">
          {children(item)}
        </div>
      ))}
      {pagination ? (
        <div className="flex justify-end pt-1">
          <Pagination
            current={pagination.current}
            pageSize={pagination.pageSize}
            total={pagination.total}
            onChange={pagination.onChange}
            showTotal={pagination.showTotal}
            showSizeChanger={false}
            hideOnSinglePage={false}
            size="small"
          />
        </div>
      ) : null}
      {loadMore?.hasMore ? (
        <div className="flex justify-center pt-1">
          <Button loading={loadMore.loading} onClick={loadMore.onLoadMore} size="small">
            {loadMore.label}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Một thẻ nội dung trong danh sách mobile: khung viền mảnh, không bóng,
 * có thể bấm được nếu truyền `onClick`.
 */
export function ItemCard({
  children,
  onClick,
  className,
}: {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  if (onClick) {
    return (
      <div
        onClick={onClick}
        role="button"
        tabIndex={0}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onClick();
          }
        }}
        className={`cursor-pointer rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--card)] p-4 transition-colors hover:border-[var(--accent)] ${className ?? ""}`}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`rounded-[var(--radius-card)] border border-[var(--line)] bg-[var(--card)] p-4 ${className ?? ""}`}
    >
      {children}
    </div>
  );
}

/*** Một dòng nhãn + giá trị trong thẻ nội dung. ***/
export function ItemField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-t border-[var(--line)] py-2.5 first:border-t-0 first:pt-0 last:pb-0">
      <div className="micro-label mb-1.5" title={label}>
        {label}
      </div>
      <div className="min-w-0 text-[13.5px] leading-snug text-[var(--ink)]">{children}</div>
    </div>
  );
}
