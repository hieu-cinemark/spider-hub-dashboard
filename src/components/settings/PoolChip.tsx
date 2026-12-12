"use client";

import { WarningOutlined } from "@ant-design/icons";
import StatusBadge from "@/components/ui/StatusBadge";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { ProxyPool } from "@/lib/types";

/*** Tìm pool theo id; id có thể là số hoặc chuỗi nên so sánh bằng chuỗi. ***/
export function findPool(pools: ProxyPool[] | undefined, poolId: string | number | null | undefined): ProxyPool | null {
  if (poolId === null || poolId === undefined) {
    return null;
  }
  for (const pool of pools ?? []) {
    if (String(pool.id) === String(poolId)) {
      return pool;
    }
  }
  return null;
}

/***
  Ô "Pool" của một dòng: tên pool, hoặc nhãn cảnh báo khi chưa có pool.
  Tài khoản không có pool sẽ không chạy nên nhãn cảnh báo phải nổi bật.
***/
export default function PoolChip({
  poolId,
  pools,
  warnWhenMissing = true,
}: {
  poolId: string | number | null | undefined;
  pools: ProxyPool[] | undefined;
  warnWhenMissing?: boolean;
}) {
  const { t } = useTranslation();
  const pool = findPool(pools, poolId);

  if (pool) {
    return <StatusBadge tone="info">{pool.name}</StatusBadge>;
  }

  // Có pool_id nhưng chưa tải được danh sách pool (hoặc pool vừa bị xoá).
  if (poolId !== null && poolId !== undefined) {
    return <StatusBadge tone="neutral">{String(poolId)}</StatusBadge>;
  }

  if (!warnWhenMissing) {
    return <span className="cell-meta">—</span>;
  }

  return (
    <StatusBadge tone="warning" icon={<WarningOutlined />} title={t("poolMissingHint")}>
      {t("poolMissingBadge")}
    </StatusBadge>
  );
}
