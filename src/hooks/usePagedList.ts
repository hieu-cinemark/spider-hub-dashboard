"use client";

import { useMemo, useState } from "react";
import { TABLE_PAGE_SIZE } from "@/lib/constants";

/*** Cắt danh sách theo trang và về trang đầu khi đổi bộ lọc hoặc kích thước trang. ***/
export function usePagedList<T>(items: T[], resetKey = "", pageSize = TABLE_PAGE_SIZE) {
  const [selection, setSelection] = useState({ page: 1, resetKey, pageSize });
  if (selection.resetKey !== resetKey || selection.pageSize !== pageSize) {
    setSelection({ page: 1, resetKey, pageSize });
  }
  const setPage = (page: number) => setSelection({ page, resetKey, pageSize });

  const total = items.length;
  const current = Math.min(selection.page, Math.max(1, Math.ceil(total / pageSize) || 1));
  const paged = useMemo(
    () => items.slice((current - 1) * pageSize, current * pageSize),
    [items, current, pageSize],
  );

  function paging(showTotal: (n: number) => string) {
    return {
      current,
      pageSize,
      total,
      onChange: setPage,
      showSizeChanger: false as const,
      hideOnSinglePage: false as const,
      showTotal: (n: number) => showTotal(n),
      responsive: true,
    };
  }

  return { page: current, setPage, paged, total, pageSize, paging };
}
