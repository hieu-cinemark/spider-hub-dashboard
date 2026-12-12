"use client";

import { CheckCircleOutlined, LoadingOutlined, StopOutlined } from "@ant-design/icons";
import { Button } from "antd";
import Link from "next/link";
import DashboardCard from "@/components/DashboardCard";
import PlatformBadge from "@/components/PlatformBadge";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import { useJobsSnapshot, useStopJob, useStopLiveQueue, useStoppingJobIds } from "@/hooks/useJobs";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import type { JobTask } from "@/lib/types";
import { platformLabel } from "@/lib/platform";

const STATUS_KEY: Record<string, TranslationKey> = {
  running: "crawlQueueRunning",
  queued: "crawlQueueWaiting",
  failed: "crawlQueueFailed",
  done: "jobStatusDone",
  skipped: "jobStatusSkipped",
};

/**
 * Tông màu của một trạng thái job. Đang chạy là màu nhấn (có nhịp động),
 * chờ là thông tin, còn lỗi/hoàn tất/bỏ qua đi theo nghĩa thông thường.
 */
const STATUS_TONE: Record<string, StatusTone> = {
  running: "running",
  queued: "info",
  failed: "danger",
  done: "ok",
  skipped: "neutral",
};

/**
 * Một job trong panel hàng đợi: nền tảng, tên job, trạng thái và nút dừng.
 * `dense` là bản gọn cho panel Tổng quan; board /jobs dùng bản đầy đủ.
 */
function QueueItem({
  row,
  dense = false,
  stopping,
  onStop,
}: {
  row: JobTask;
  dense?: boolean;
  stopping: boolean;
  onStop: () => void;
}) {
  const { t } = useTranslation();
  const tone = stopping ? "warning" : (STATUS_TONE[row.status] ?? "neutral");
  const label = stopping ? t("crawlQueueStopping") : t(STATUS_KEY[row.status] ?? "crawlQueueWaiting");

  /** Nền và viền của hàng theo trạng thái - dùng token, không dùng mã màu. */
  function rowSurface(): string {
    if (row.status === "failed") {
      return "border-[color-mix(in_srgb,var(--danger)_32%,var(--line))] bg-[color-mix(in_srgb,var(--danger)_7%,var(--card))]";
    }
    if (row.status === "running") {
      return "border-[color-mix(in_srgb,var(--accent)_32%,var(--line))] bg-[color-mix(in_srgb,var(--accent)_7%,var(--card))]";
    }
    return "border-[var(--line)] bg-[var(--paper-deep)]";
  }

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border px-3 ${
        dense ? "py-1.5" : "py-2"
      } ${rowSurface()}`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <PlatformBadge platform={row.platform} size={dense ? 18 : 22} />
        <div className="flex min-w-0 flex-col">
          <span className="truncate-1 text-[13px] font-medium text-[var(--ink)]" title={row.label || row.type}>
            {row.label || row.type}
          </span>
          {!dense ? (
            <span className="truncate-1 text-[11.5px] text-[var(--muted)]" title={row.type}>
              {row.type}
            </span>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <StatusBadge
          tone={tone}
          icon={row.status === "running" || stopping ? <LoadingOutlined spin /> : undefined}
        >
          {label}
        </StatusBadge>
        <Button
          size="small"
          danger
          icon={<StopOutlined />}
          loading={stopping}
          disabled={stopping || !row.id}
          onClick={onStop}
          aria-label={t("stopCrawl")}
        >
          {t("stopCrawl")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Panel hàng đợi cào: job đang chạy và đang chờ của một nền tảng (hoặc tất
 * cả). Bản `compact` dành cho Tổng quan, chỉ hiện các job đang chạy kèm một
 * dòng tổng hợp cho phần đang chờ.
 */
export default function CrawlQueuePanel({ platform, compact = false }: { platform?: string; compact?: boolean }) {
  const { t } = useTranslation();
  const { data } = useJobsSnapshot();
  const stop = useStopJob();
  const stopAll = useStopLiveQueue();
  const running = (data?.running ?? []).filter((row) => (platform ? row.platform === platform : true));
  const queued = (data?.queued ?? []).filter((row) => (platform ? row.platform === platform : true));
  const rows = [...running, ...queued];
  const { isStopping, markStopping } = useStoppingJobIds(rows.map((row) => row.id).filter(Boolean));

  /*** Dừng một job: đánh dấu ngay trên UI rồi mới gửi lệnh. ***/
  function handleStop(row: JobTask) {
    if (!row.id) {
      return;
    }
    markStopping(row.id);
    stop.mutate({ platform: row.platform, id: row.id });
  }

  const queuedByPlatform = queued.reduce<Record<string, number>>((acc, row) => {
    acc[row.platform] = (acc[row.platform] ?? 0) + 1;
    return acc;
  }, {});
  const livePlatforms = [...new Set(rows.map((row) => row.platform))];

  /*** Dòng tóm tắt số job đang chờ, kèm phân bố theo nền tảng. ***/
  function waitingSummary(): string {
    return t("crawlQueueWaitingSummary", {
      n: queued.length,
      detail: Object.entries(queuedByPlatform)
        .map(([name, count]) => `${platformLabel(name)} ${count}`)
        .join(" · "),
    });
  }

  if (rows.length === 0) {
    if (!compact) {
      return null;
    }
    // Bản compact là khối "Hoạt động thu thập" ở Tổng quan. Hàng đợi rỗng
    // cũng là một trạng thái thật, không phải "không có gì" - nên hiện một
    // dòng lặng lẽ thay vì một card trống.
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--card)] px-4 py-3">
        <span className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--muted)]">
          <CheckCircleOutlined className="text-[var(--ok)]" aria-hidden />
          <span className="truncate-1" title={t("opsQueueIdle")}>{t("opsQueueIdle")}</span>
        </span>
        <Link href="/jobs" className="text-[12.5px] font-medium text-[var(--accent)] hover:underline">
          {t("crawlQueueViewAll")}
        </Link>
      </div>
    );
  }

  const stopAllButton = (
    <Button
      danger
      size="small"
      icon={<StopOutlined />}
      loading={stopAll.isPending}
      onClick={() => stopAll.mutate(livePlatforms)}
    >
      {livePlatforms.length > 1 ? t("stopAllQueues") : t("stopQueue")}
    </Button>
  );

  const title = (
    <span className="flex min-w-0 flex-wrap items-center gap-2">
      <span className="queue-live-dot" aria-hidden />
      <Link href="/jobs" className="text-[var(--ink)] hover:text-[var(--accent)]">
        {t("crawlQueueTitle")}
      </Link>
      <StatusBadge tone="running">{t("crawlQueueCount", { n: rows.length })}</StatusBadge>
      {running.length > 0 ? (
        <StatusBadge tone="running">{t("crawlQueueRunningCount", { n: running.length })}</StatusBadge>
      ) : null}
      {queued.length > 0 ? (
        <StatusBadge tone="info">{t("crawlQueueWaitingCount", { n: queued.length })}</StatusBadge>
      ) : null}
    </span>
  );

  if (compact) {
    return (
      <DashboardCard extra={stopAllButton} title={title}>
        <div className="flex flex-col gap-2">
          {running.map((row) => (
            <QueueItem
              key={`${row.platform}:${row.id || row.label}:running`}
              row={row}
              dense
              stopping={Boolean(row.id) && isStopping(row.id as string)}
              onStop={() => handleStop(row)}
            />
          ))}
          {queued.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--paper-deep)] px-3 py-2">
              <span className="min-w-0 truncate-1 text-[12.5px] text-[var(--ink-soft)]" title={waitingSummary()}>
                {waitingSummary()}
              </span>
              <Link href="/jobs" className="text-sm font-medium text-[var(--accent)] hover:underline">
                {t("crawlQueueViewAll")}
              </Link>
            </div>
          ) : null}
        </div>
      </DashboardCard>
    );
  }

  return (
    <DashboardCard extra={stopAllButton} title={title}>
      <div className="flex flex-col gap-2">
        {rows.map((row) => (
          <QueueItem
            key={`${row.platform}:${row.id || row.label}:${row.status}`}
            row={row}
            stopping={Boolean(row.id) && isStopping(row.id as string)}
            onStop={() => handleStop(row)}
          />
        ))}
      </div>
    </DashboardCard>
  );
}
