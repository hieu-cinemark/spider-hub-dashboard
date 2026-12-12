"use client";

import { Select } from "antd";
import { useMemo } from "react";
import { useKeywordVolume } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";

/**
 * Ô chọn từ khoá.
 *
 * Danh sách từ khoá dài và được gom theo phim nên ô chọn cần chỗ - nhưng
 * trên điện thoại, một `min-width` cố định sẽ đẩy cả thanh lọc tràn ra
 * ngoài. Vì vậy bề rộng là linh hoạt: lấp chỗ trống trên desktop, xuống
 * nguyên hàng trên màn hẹp.
 */
export default function KeywordFilter({
  value,
  onChange,
  platform,
}: {
  value?: string;
  onChange: (next: string | undefined) => void;
  platform?: string;
}) {
  const { t } = useTranslation();
  const { data, isLoading } = useKeywordVolume(platform);

  /*** Gom từ khoá theo phim để ô chọn hiện thành các nhóm có tiêu đề. ***/
  const options = useMemo(() => {
    const groups = new Map<string, { label: string; options: { value: string; label: string }[] }>();
    for (const row of data ?? []) {
      const groupLabel = row.movie_title?.trim() || t("unknown");
      const existing = groups.get(groupLabel) ?? { label: groupLabel, options: [] };
      existing.options.push({
        value: row.keyword_id,
        label: `${row.keyword}${row.platform && !platform ? ` · ${row.platform}` : ""}`,
      });
      groups.set(groupLabel, existing);
    }
    return Array.from(groups.values());
  }, [data, platform, t]);

  return (
    <Select
      allowClear
      showSearch
      optionFilterProp="label"
      loading={isLoading}
      className="w-full min-w-0 flex-1 sm:max-w-[280px]"
      placeholder={t("filterByKeyword")}
      value={value || undefined}
      onChange={(next) => onChange(next || undefined)}
      options={options}
    />
  );
}
