"use client";

import { Select } from "antd";
import { useTranslation } from "@/i18n/LocaleProvider";
import { usePools } from "@/hooks/useSettings";
import type { ProxyPool } from "@/lib/types";

/***
  Trả id pool nếu nền tảng đúng một pool (để chọn sẵn khi tạo mới); không có hoặc nhiều hơn một thì trả null.
***/
export function findSinglePoolId(pools: ProxyPool[] | undefined, platform: string | undefined): string | null {
  let foundId: string | null = null;
  let foundCount = 0;
  for (const pool of pools ?? []) {
    if (pool.platform === platform) {
      foundId = String(pool.id);
      foundCount += 1;
    }
  }
  if (foundCount === 1) {
    return foundId;
  }
  return null;
}

/***
  Ô chọn pool dùng trong form tài khoản/proxy (đặt trong Form.Item).
  Chỉ liệt kê pool cùng nền tảng; để trống = không thuộc pool nào.
***/
export default function PoolSelect({
  platform,
  value,
  onChange,
}: {
  platform: string | undefined;
  value?: string | null;
  onChange?: (next: string | null) => void;
}) {
  const { t } = useTranslation();
  const { data: pools, isLoading } = usePools();

  const options = [];
  for (const pool of pools ?? []) {
    if (pool.platform === platform) {
      options.push({ value: String(pool.id), label: pool.name });
    }
  }

  return (
    <Select
      allowClear
      showSearch={{ optionFilterProp: "label" }}
      loading={isLoading}
      options={options}
      value={value ?? undefined}
      placeholder={t("poolSelectPlaceholder")}
      notFoundContent={t("poolSelectEmpty")}
      onChange={(next) => onChange?.(next ?? null)}
    />
  );
}
