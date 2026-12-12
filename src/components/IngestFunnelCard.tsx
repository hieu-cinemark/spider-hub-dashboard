"use client";

import { FunnelPlotOutlined } from "@ant-design/icons";
import { Tooltip } from "antd";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { ChartCardSkeleton } from "@/components/PageSkeleton";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import { useIngestFunnel } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import { translations, type TranslationKey } from "@/i18n/translations";
import { PlatformIcon, platformLabel } from "@/lib/platform";
import type { IngestFunnel } from "@/lib/types";

/**
 * Màu ba đoạn của phễu, lấy từ token ngữ nghĩa: bài mới dùng màu nhấn,
 * bài cập nhật dùng màu thông tin, bài bị lọc dùng màu phụ.
 */
const SEGMENT_COLOR = {
  new: "var(--ok)",
  updated: "var(--info)",
  dropped: "var(--muted)",
} as const;

/*** Tổng số bài bị bộ lọc loại ra, cộng từ mọi lý do. ***/
function sumDropped(row: IngestFunnel): number {
  return Object.values(row.dropped).reduce((sum, count) => sum + count, 0);
}

/**
 * Một nền tảng trong phễu: thanh tỉ lệ ba đoạn, số liệu từng đoạn và các
 * lý do bị lọc kèm số bài.
 */
function FunnelRow({ row }: { row: IngestFunnel }) {
  const { t } = useTranslation();
  const dropped = sumDropped(row);
  // received có thể lệch một chút so với new+updated (khác múi giờ ở rìa cửa
  // sổ) - lấy mốc lớn hơn để thanh tỉ lệ không bao giờ tràn.
  const total = Math.max(row.received, row.new + row.updated + dropped, 1);
  const segments = [
    {
      key: "new" as const,
      label: t("funnelNew"),
      count: row.new,
    },
    {
      key: "updated" as const,
      label: t("funnelUpdated"),
      count: row.updated,
    },
    {
      key: "dropped" as const,
      label: t("funnelDropped"),
      count: dropped,
    },
  ];
  const reasons = Object.entries(row.dropped).sort((a, b) => b[1] - a[1]);

  /*** Nhãn của một lý do lọc; lý do mới chưa có nhãn thì hiện tên thô. ***/
  function reasonLabel(reason: string): string {
    const key = `dropReason_${reason}`;
    if (key in translations.en) {
      return t(key as TranslationKey);
    }
    return reason;
  }

  return (
    <div className="flex flex-col gap-3 rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--card)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[var(--ink)]">
          <PlatformIcon platform={row.platform} /> {platformLabel(row.platform)}
        </span>
        <span className="text-[11.5px] text-[var(--muted)]">
          {t("funnelReceived")}{" "}
          <span className="text-[15px] font-semibold tabular-nums text-[var(--ink)]">
            {row.received.toLocaleString()}
          </span>
        </span>
      </div>

      <div className="flex h-2.5 w-full overflow-hidden rounded-sm bg-[var(--paper-deep)]">
        {segments.map((segment) => {
          if (segment.count <= 0) {
            return null;
          }
          return (
            <Tooltip key={segment.key} title={`${segment.label}: ${segment.count.toLocaleString()}`}>
              <div
                style={{
                  width: `${(segment.count / total) * 100}%`,
                  background: SEGMENT_COLOR[segment.key],
                }}
              />
            </Tooltip>
          );
        })}
      </div>

      <div className="grid grid-cols-3 gap-2">
        {segments.map((segment) => (
          <div key={segment.key} className="min-w-0">
            <div className="flex items-center gap-1 text-[10.5px] font-semibold tracking-wide text-[var(--muted)] uppercase">
              <span
                className="h-2 w-2 shrink-0 rounded-sm"
                style={{ background: SEGMENT_COLOR[segment.key] }}
                aria-hidden
              />
              <span className="truncate-1" title={segment.label}>
                {segment.label}
              </span>
            </div>
            <div className="mt-0.5 text-[16px] font-semibold tabular-nums text-[var(--ink)]">
              {segment.count.toLocaleString()}
              <span className="ml-1 text-[11px] font-medium text-[var(--muted)]">
                {Math.round((segment.count / total) * 100)}%
              </span>
            </div>
          </div>
        ))}
      </div>

      {reasons.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {reasons.map(([reason, count]) => (
            <span
              key={reason}
              className="rounded-sm border border-[var(--line)] px-1.5 py-0.5 text-[11px] tabular-nums text-[var(--muted)]"
              title={`${reasonLabel(reason)} · ${count.toLocaleString()}`}
            >
              {reasonLabel(reason)} · {count.toLocaleString()}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Card phễu ingest: mỗi bài thu được rơi vào đúng một nhóm - lưu mới (chỉ
 * nhóm này làm tổng bài tăng), cập nhật bài đã có, hoặc bị lọc bỏ trước khi
 * lưu. Trả lời câu "cào về N bài mà tổng chỉ tăng M?".
 */
export default function IngestFunnelCard({ hours }: { hours: number }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useIngestFunnel(hours);
  const rows = (data ?? []).filter((row) => row.received + row.new + row.updated > 0);

  return (
    <DashboardCard
      title={
        <CardHeading
          icon={<FunnelPlotOutlined />}
          title={t("funnelTitle", { hours })}
          desc={`${t("funnelDesc")} · ${t("funnelHint")}`}
        />
      }
    >
      {isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : isLoading && !data ? (
        <ChartCardSkeleton height={160} />
      ) : rows.length === 0 ? (
        <EmptyState compact description={t("funnelEmpty")} />
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <FunnelRow key={row.platform} row={row} />
          ))}
        </div>
      )}
    </DashboardCard>
  );
}
