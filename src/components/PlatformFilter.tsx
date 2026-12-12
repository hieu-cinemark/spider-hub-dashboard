"use client";

import { AppstoreOutlined } from "@ant-design/icons";
import FilterChip from "@/components/ui/FilterChip";
import { PlatformIcon, platformAccentColor, platformLabel } from "@/lib/platform";
import { useTranslation } from "@/i18n/LocaleProvider";

export const ALL_PLATFORM_QUERY = "all";

/**
 * Hàng lọc theo nền tảng.
 *
 * Mỗi chip mang màu nhận diện của nền tảng đó nên cả hàng vừa là bộ lọc vừa
 * là chú giải: nhìn một cái là biết đang xem nền tảng nào, chip đang chọn
 * nổi bật mà không cần đọc chữ. Trên điện thoại cả hàng cuộn ngang trong
 * chính nó, không đẩy trang rộng ra.
 */
export default function PlatformFilter({
  value,
  onChange,
  platforms,
  counts,
}: {
  value: string;
  onChange: (next: string) => void;
  platforms: readonly string[];
  counts?: Record<string, number>;
}) {
  const { t } = useTranslation();
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + n, 0) : undefined;

  return (
    <div className="filter-bar-scroll w-full min-w-0 md:w-auto">
      <FilterChip
        active={value === ALL_PLATFORM_QUERY}
        icon={<AppstoreOutlined />}
        label={t("allPlatformsFilter")}
        count={total}
        accent="var(--accent-2)"
        onClick={() => onChange(ALL_PLATFORM_QUERY)}
      />
      {platforms.map((platform) => (
        <FilterChip
          key={platform}
          active={value === platform}
          icon={<PlatformIcon platform={platform} />}
          label={platformLabel(platform)}
          count={counts ? (counts[platform] ?? 0) : undefined}
          accent={platformAccentColor(platform)}
          onClick={() => onChange(platform)}
        />
      ))}
    </div>
  );
}
