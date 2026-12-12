"use client";

import { Table, type TableProps } from "antd";
import type { ReactNode } from "react";
import MobileTable, { type ResponsiveColumnType } from "@/components/MobileTable";
import { useIsMobile } from "@/hooks/useMediaQuery";

/**
 * Độ rộng tối thiểu của cột hành động (px). Nhỏ hơn ngưỡng này thì nút
 * icon bị bóp méo, còn nút có chữ thì xuống dòng.
 */
const ACTION_COLUMN_MIN_WIDTH = 104;

/**
 * Các khoá được coi là cột hành động. Có bảng cũ dùng `action` (số ít) và
 * có bảng để `title: ""` với cột cuối cùng; nhận cả ba để bảng nào cũng
 * được ghim cột hành động, không phải sửa tên khoá ở từng file.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function isActionColumn(column: ResponsiveColumnType<Record<string, any>>, index: number, total: number): boolean {
  if (column.key === "actions" || column.key === "action") {
    return true;
  }
  const isLast = index === total - 1;
  return isLast && column.title === "" && typeof column.render === "function";
}

/** Mô tả cách hiển thị bảng dạng thẻ trên màn hình dưới 768px. */
export interface DataTableMobile<T> {
  /** Tiêu đề thẻ; thường là cụm nút hành động của dòng. */
  title?: (record: T) => ReactNode;
  /** Nội dung khi không có dòng nào; mặc định dùng `locale.emptyText`. */
  empty?: ReactNode;
  /** Nút "tải thêm" cho dữ liệu phân trang theo keyset. */
  loadMore?: {
    hasMore: boolean;
    loading: boolean;
    onLoadMore: () => void;
    label: string;
  };
  /** Bỏ kiểu thẻ, luôn dùng bảng kể cả trên mobile (dùng cho pane log). */
  disabled?: boolean;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface DataTableProps<T extends Record<string, any>>
  extends Omit<TableProps<T>, "columns" | "size" | "scroll"> {
  columns: ResponsiveColumnType<T>[];
  /** Độ rộng tối thiểu cột hành động, ghi đè mặc định. */
  actionColumnWidth?: number;
  /** Bật/tắt ghim header (thân bảng tự cuộn). Mặc định chỉ bật khi bảng không phân trang:
   *  bảng đã chia trang mà còn cuộn trong thì dòng cuối bị cắt ngang, trông như lỗi. */
  stickyHeader?: boolean;
  /** Cách hiển thị trên mobile; mặc định dùng MobileTable. */
  mobile?: DataTableMobile<T>;
  /** Ghi đè cấu hình cuộn; `x` luôn được giữ ở "max-content". */
  scroll?: TableProps<T>["scroll"];
}

/**
 * Chuẩn hoá danh sách cột cho mọi bảng trong app.
 *
 * Hai việc được làm tự động ở đây thay vì lặp lại ở từng bảng:
 * 1. Cột `key === "actions"` được đưa xuống cuối và ghim sang phải, để nút
 *    hành động luôn nhìn thấy khi bảng cuộn ngang trên màn hẹp.
 * 2. Cột đó được đảm bảo đủ rộng; bảng không khai width thì ước lượng theo
 *    nội dung để `scroll.x = max-content` tính đúng.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function normalizeColumns<T extends Record<string, any>>(
  columns: ResponsiveColumnType<T>[],
  actionWidth: number,
): ResponsiveColumnType<T>[] {
  const actionIndex = columns.findIndex((column, index) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return isActionColumn(column as ResponsiveColumnType<Record<string, any>>, index, columns.length);
  });

  if (actionIndex === -1) {
    return columns;
  }

  const actionColumn = columns[actionIndex] as ResponsiveColumnType<T>;
  const rest = columns.filter((_, index) => index !== actionIndex);
  const declaredWidth = typeof actionColumn.width === "number" ? actionColumn.width : 0;

  return [
    ...rest,
    {
      ...actionColumn,
      fixed: actionColumn.fixed ?? "right",
      align: actionColumn.align ?? "right",
      width: Math.max(declaredWidth, actionWidth),
      // Cột ghim cần nền đục, nếu không nội dung bên dưới lộ qua khi cuộn.
      className: ["data-table-actions", actionColumn.className].filter(Boolean).join(" "),
    },
  ];
}

/**
 * Bảng dữ liệu dùng chung của dashboard.
 *
 * Mặc định: cỡ `small`, cuộn ngang `max-content`, header ghim, cột hành
 * động ghim phải. Trên mobile (dưới 768px) cùng một định nghĩa cột được
 * đổ ra dạng thẻ qua `MobileTable`, nên không màn nào mất cột hay mất nút.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export default function DataTable<T extends Record<string, any>>({
  columns,
  actionColumnWidth = ACTION_COLUMN_MIN_WIDTH,
  stickyHeader,
  mobile,
  scroll,
  ...tableProps
}: DataTableProps<T>) {
  const isMobile = useIsMobile();
  const normalized = normalizeColumns(columns, actionColumnWidth);
  let useStickyHeader = tableProps.pagination === false;
  if (stickyHeader !== undefined) {
    useStickyHeader = stickyHeader;
  }

  if (isMobile && mobile?.disabled !== true) {
    return (
      <MobileTable<T>
        columns={normalized}
        dataSource={[...(tableProps.dataSource ?? [])]}
        rowKey={tableProps.rowKey as string | ((record: T) => string | number)}
        loading={Boolean(tableProps.loading)}
        title={mobile?.title}
        empty={mobile?.empty ?? (tableProps.locale?.emptyText as ReactNode)}
        pagination={toCardPagination(tableProps.pagination)}
            rowSelection={selectToCard<T>(tableProps.rowSelection, tableProps.rowKey)}
        loadMore={mobile?.loadMore}
      />
    );
  }

  return (
    <Table<T>
      size="small"
      className={`data-table ${useStickyHeader ? "data-table-sticky" : ""} ${tableProps.className ?? ""}`}
      {...tableProps}
      scroll={mergeScroll(scroll)}
      columns={normalized}
    />
  );
}

/**
 * Gộp `scroll` do nơi gọi truyền vào với mặc định `x: "max-content"`.
 * `max-content` (không phải một số cứng) là điều kiện để bảng không bao
 * giờ rộng quá khung chứa, chỉ cuộn khi thật sự cần.
 */
function mergeScroll(scroll: TableProps<unknown>["scroll"]): TableProps<unknown>["scroll"] {
  return {
    x: "max-content",
    ...scroll,
  };
}

/**
 * Đổi cấu hình phân trang của Table sang dạng MobileTable cần.
 * Trả `undefined` khi bảng không phân trang.
 */
function toCardPagination(
  pagination: TableProps<unknown>["pagination"],
): { current: number; pageSize: number; total: number; onChange: (page: number) => void; showTotal?: (total: number) => string } | undefined {
  if (!pagination) {
    return undefined;
  }
  const current = pagination.current ?? 1;
  const pageSize = pagination.pageSize ?? 10;
  const total = pagination.total ?? 0;
  const showTotal = pagination.showTotal;
  return {
    current,
    pageSize,
    total,
    onChange: (page: number) => pagination.onChange?.(page, pageSize),
    showTotal: showTotal ? (value: number) => String(showTotal(value, [0, 0])) : undefined,
  };
}

/**
 * Đổi cấu hình chọn dòng của Table sang dạng MobileTable cần.
 * Trả `undefined` khi bảng không có cột chọn.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function selectToCard<T extends Record<string, any>>(
  selection: TableProps<T>["rowSelection"],
  rowKey: TableProps<T>["rowKey"],
): { selectedRowKeys: (string | number)[]; onChange: (keys: (string | number)[]) => void; selectionKey: (record: T) => string | number } | undefined {
  if (!selection) {
    return undefined;
  }
  return {
    selectedRowKeys: (selection.selectedRowKeys ?? []) as (string | number)[],
    onChange: (keys: (string | number)[]) => {
      selection.onChange?.(keys, [], { type: "multiple" });
    },
    // Thẻ chọn dòng phải dùng đúng khoá mà `selectedRowKeys` đang giữ,
    // không phải khoá hiển thị của thẻ - nếu lệch, tick sẽ sang dòng khác.
    selectionKey: (record: T): string | number => {
      if (typeof rowKey === "function") {
        return String(rowKey(record));
      }
      const value = record[rowKey as string];
      if (typeof value === "number") {
        return value;
      }
      return String(value ?? "");
    },
  };
}
