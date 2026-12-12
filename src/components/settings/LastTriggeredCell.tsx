"use client";

import { useTranslation } from "@/i18n/LocaleProvider";
import { formatRelativeTime } from "@/lib/format";

/**
 * Mốc "lần chạy gần nhất" của một lịch.
 *
 * Card lịch cào và card lịch bình luận cùng hiển thị đúng một kiểu: thời gian
 * tương đối, màu phụ. Card nào cũng tự viết lại đoạn này thì sớm muộn hai
 * card sẽ hiện hai kiểu khác nhau cho cùng một dữ liệu.
 */
export default function LastTriggeredCell({ value }: { value: string | null }) {
  const { t } = useTranslation();

  if (!value) {
    return <span className="cell-meta">{t("crawlScheduleNotSet")}</span>;
  }

  return (
    <span className="cell-meta tabular-nums" title={new Date(value).toLocaleString()}>
      {formatRelativeTime(value, t)}
    </span>
  );
}
