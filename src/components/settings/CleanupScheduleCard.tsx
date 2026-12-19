"use client";

import { DeleteOutlined, PlayCircleOutlined, ScheduleOutlined } from "@ant-design/icons";
import { Alert, Button, InputNumber, Switch, TimePicker, Tooltip } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { usePagedList } from "@/hooks/usePagedList";
import { useCleanupHistory, useCleanupSettings, useRunCleanup, useSetCleanupSettings } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatRelativeTime } from "@/lib/format";
import type { CleanupRunSummary, CleanupSettings } from "@/lib/types";
import { formatVnDateTime } from "@/lib/vnTime";

const TIME_FORMAT = "HH:mm";

const GRACE_PRESETS_H = [12, 24, 48, 72, 168];

// Khoá dòng của bảng cấu hình: bảng chỉ có đúng một dòng, nên khoá là hằng
// số. (Bản cũ dựng khoá bằng Object.keys(row).join("|") - đổi một trường là
// đổi khoá, và React coi như một dòng khác.)
const SETTINGS_ROW_KEY = "cleanup-settings";

/*** Số liệu dạng chuỗi, giữ "—" cho giá trị chưa có. ***/
function shortNumber(value: number | null | undefined): string {
  if (value == null) {
    return "—";
  }
  return value.toLocaleString();
}

/*** Thời lượng một lần chạy dọn dẹp, "null" khi chưa xong. ***/
function durationSec(started: string, finished: string | null): string | null {
  if (!finished) {
    return null;
  }

  const ms = new Date(finished).getTime() - new Date(started).getTime();
  if (!Number.isFinite(ms) || ms < 0) {
    return null;
  }
  if (ms < 1000) {
    return "<1s";
  }

  const seconds = Math.round(ms / 1000);
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

/*** Ô "thời lượng" của một lần chạy: lỗi, đang chạy, hay số giây. ***/
function DurationCell({ row }: { row: CleanupRunSummary }) {
  const { t } = useTranslation();

  if (row.error) {
    return <StatusBadge tone="danger">{t("cleanupHistoryError")}</StatusBadge>;
  }

  const text = durationSec(row.started_at, row.finished_at);
  if (!text) {
    return <span className="cell-meta">{t("cleanupHistoryRunning")}</span>;
  }
  return <span className="font-mono text-[12.5px] tabular-nums text-[var(--ink)]">{text}</span>;
}

/*** Số đếm của một lần chạy dọn dẹp - mono, căn phải, không nhảy cột. ***/
function CountCell({ value }: { value: number | null }) {
  return <span className="font-mono text-[12.5px] tabular-nums text-[var(--ink)]">{shortNumber(value)}</span>;
}

export default function CleanupScheduleCard() {
  const { t } = useTranslation();
  const { data, isLoading, error, refetch } = useCleanupSettings();
  const setSettings = useSetCleanupSettings();
  const runNow = useRunCleanup();
  const { data: history, isLoading: historyLoading, error: historyError, refetch: refetchHistory } = useCleanupHistory(50);

  const values: CleanupSettings = data?.values ?? {
    run_time: "03:00",
    enabled: true,
    grace_hours: 24,
  };
  const running = data?.running ?? false;
  const lastRun = data?.last_run_summary ?? null;

  /*** Ghép bản sửa vào cấu hình rồi lưu. ***/
  function persist(patch: Partial<CleanupSettings>) {
    setSettings.mutate(patch);
  }

  const historyRows: CleanupRunSummary[] = history ?? [];
  const historyPaging = usePagedList(historyRows);
  const historyTablePaging = historyPaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  // Bảng cấu hình chỉ có một dòng: mỗi trường là một ô sửa được tại chỗ.
  const settingsColumns = [
    {
      title: t("columnRunTime"),
      key: "run_time",
      width: 128,
      mobilePrimary: true,
      render: (_: unknown, record: CleanupSettings) => (
        <TimePicker
          size="small"
          format={TIME_FORMAT}
          value={dayjs(record.run_time, TIME_FORMAT)}
          allowClear={false}
          aria-label={t("columnRunTime")}
          onChange={(value: Dayjs | null) => {
            if (!value) {
              return;
            }
            persist({ run_time: value.format(TIME_FORMAT) });
          }}
        />
      ),
    },
    {
      title: t("enabled"),
      key: "enabled",
      align: "center" as const,
      width: 88,
      render: (_: unknown, record: CleanupSettings) => (
        <Switch
          size="small"
          checked={record.enabled}
          aria-label={t("enabled")}
          loading={setSettings.isPending}
          onChange={(checked) => persist({ enabled: checked })}
        />
      ),
    },
    {
      // Nhãn có tooltip giải thích dài - đặt trong Tooltip thay vì nhồi cả câu
      // vào tiêu đề cột.
      title: (
        <Tooltip title={t("cleanupGraceHoursHint")}>
          <span>{t("cleanupGraceHours")}</span>
        </Tooltip>
      ),
      key: "grace_hours",
      width: 170,
      render: (_: unknown, record: CleanupSettings) => (
        <InputNumber
          size="small"
          min={0}
          max={720}
          value={record.grace_hours}
          aria-label={t("cleanupGraceHours")}
          className="font-mono"
          // Đơn vị là hậu tố của chính ô nhập, không phải addonAfter (antd 6
          // đã bỏ addonAfter và cảnh báo deprecated ở console).
          suffix={<span className="text-[11px] text-[var(--muted)]">h</span>}
          onChange={(value) => {
            if (value == null) {
              return;
            }
            persist({ grace_hours: Number(value) });
          }}
        />
      ),
    },
    {
      title: t("cleanupLastRun"),
      key: "last_run",
      width: 260,
      render: () => {
        if (!lastRun) {
          return <span className="cell-meta">{t("cleanupNeverRan")}</span>;
        }
        return (
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-2">
            <span className="cell-meta tabular-nums">{formatRelativeTime(lastRun.started_at, t)}</span>
            <span className="micro-label">
              {shortNumber(lastRun.posts_deleted)} {t("cleanupHistoryPosts")} ·{" "}
              {shortNumber(lastRun.comments_deleted)} {t("cleanupHistoryComments")}
            </span>
          </div>
        );
      },
    },
    {
      title: t("cleanupActions"),
      key: "actions",
      align: "right" as const,
      render: () => <RunNowButton running={running} loading={runNow.isPending} onClick={() => runNow.mutate()} />,
    },
  ];

  const historyColumns = [
    {
      title: t("cleanupHistoryStarted"),
      dataIndex: "started_at",
      width: 200,
      mobilePrimary: true,
      render: (value: string) => (
        <span className="cell-primary tabular-nums" title={formatVnDateTime(value)}>
          {formatRelativeTime(value, t)}
        </span>
      ),
    },
    {
      title: t("cleanupHistoryTrigger"),
      dataIndex: "triggered_by",
      width: 120,
      render: (value: "schedule" | "manual") => (
        <span className="cell-secondary">
          {value === "manual" ? t("cleanupHistoryTriggerManual") : t("cleanupHistoryTriggerSchedule")}
        </span>
      ),
    },
    {
      title: t("cleanupHistoryPosts"),
      dataIndex: "posts_deleted",
      align: "right" as const,
      width: 110,
      render: (value: number) => <CountCell value={value} />,
    },
    {
      title: t("cleanupHistoryComments"),
      dataIndex: "comments_deleted",
      align: "right" as const,
      width: 120,
      render: (value: number) => <CountCell value={value} />,
    },
    {
      title: t("cleanupHistorySnapshots"),
      dataIndex: "snapshots_deleted",
      align: "right" as const,
      width: 130,
      render: (value: number) => <CountCell value={value} />,
    },
    {
      title: t("cleanupHistoryRemaining"),
      dataIndex: "remaining_posts",
      align: "right" as const,
      width: 130,
      render: (value: number | null) => <CountCell value={value} />,
    },
    {
      title: t("cleanupHistoryDuration"),
      key: "duration",
      width: 130,
      render: (_: unknown, row: CleanupRunSummary) => <DurationCell row={row} />,
    },
  ];

  return (
    <DashboardCard
      title={
        <CardHeading icon={<ScheduleOutlined />} title={t("cleanupScheduleTitle")} desc={t("cleanupScheduleDesc")} />
      }
    >
      <div className="flex flex-col gap-4">
        {running ? (
          <Alert type="info" showIcon title={t("cleanupRunningAlert")} description={t("cleanupRunningAlertDesc")} />
        ) : null}

        {error ? (
          <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
        ) : (
          <DataTable<CleanupSettings>
            loading={isLoading}
            pagination={false}
            rowKey={() => SETTINGS_ROW_KEY}
            dataSource={[values]}
            columns={settingsColumns}
            mobile={{
              title: () => <RunNowButton running={running} loading={runNow.isPending} onClick={() => runNow.mutate()} />,
            }}
          />
        )}

        <div className="rounded-[10px] border border-[var(--line)] bg-[var(--paper-deep)] px-3 py-2 text-xs text-[var(--muted)]">
          <span className="micro-label">{t("cleanupPresets")}</span>
          <span className="ml-2 font-mono tabular-nums text-[var(--ink-soft)]">
            {t("cleanupGrace")} {GRACE_PRESETS_H.join(" / ")} h
          </span>
        </div>

        <div>
          <div className="mb-2 flex items-center gap-2">
            <DeleteOutlined className="text-[var(--muted)]" aria-hidden />
            <span className="micro-label">{t("cleanupHistoryTitle")}</span>
          </div>
          {historyError ? (
            <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetchHistory()} />
          ) : (
            <DataTable<CleanupRunSummary>
              loading={historyLoading}
              rowKey="id"
              dataSource={historyRows}
              pagination={historyTablePaging}
              columns={historyColumns}
              locale={{ emptyText: <span className="cell-meta">{t("cleanupHistoryEmpty")}</span> }}
              mobile={{ empty: <span className="cell-meta">{t("cleanupHistoryEmpty")}</span> }}
            />
          )}
        </div>
      </div>
    </DashboardCard>
  );
}

/**
 * Nút "Chạy ngay" của lần dọn dẹp.
 *
 * Dùng chung cho ô hành động trên bảng và tiêu đề thẻ trên điện thoại, để
 * hành động này luôn tới được ở mọi bề rộng màn hình.
 */
function RunNowButton({ running, loading, onClick }: { running: boolean; loading: boolean; onClick: () => void }) {
  const { t } = useTranslation();
  return (
    <Tooltip title={running ? t("cleanupRunBusyHint") : t("cleanupRunNowHint")}>
      <Button
        size="small"
        type="primary"
        icon={<PlayCircleOutlined />}
        loading={loading}
        disabled={running}
        onClick={onClick}
      >
        {t("cleanupRunNow")}
      </Button>
    </Tooltip>
  );
}
