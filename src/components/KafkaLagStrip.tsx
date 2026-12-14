"use client";

import { RadarChartOutlined, WarningFilled } from "@ant-design/icons";
import { Progress, Tooltip } from "antd";
import { useMemo } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import { useKafkaLag } from "@/hooks/useJobs";
import { useTranslation } from "@/i18n/LocaleProvider";
import { PlatformIcon, platformLabel } from "@/lib/platform";
import type { KafkaLagEntry } from "@/lib/types";

const KAFKA_LAG_PLATFORMS = new Set(["facebook", "threads", "tiktok", "youtube"]);

// Trên ngưỡng này, một hàng đợi bị coi là "không rút được" thay vì một đợt
// dồn bình thường - hàng cào/ingest lúc ổn định chỉ 0-100, nên 1k nghĩa là
// consumer chết hoặc kẹt (vd lake_writer chưa restart sau deploy).
export const KAFKA_LAG_ALERT = 1_000;

/**
 * Mốc "đang ổn" để vẽ thanh tiến trình tương đối. Trên thang tuyến tính tới
 * 1k, một hàng đang ổn (0-100 tin nhắn) chỉ chiếm 10% bề rộng - nhìn sẽ như
 * đang không có gì. Thang sqrt giữ phần "lớn" đọc được mà vẫn thấy rõ hàng
 * đang chạy bình thường.
 */
function lagPercent(lag: number): number {
  if (lag <= 0) {
    return 0;
  }
  return Math.min(100, Math.round(Math.sqrt(lag / KAFKA_LAG_ALERT) * 100));
}

/*** Nền tảng của một hàng Kafka, hoặc `null` khi hàng đó không thuộc nền tảng nào. ***/
function kafkaLagPlatform(label: string): string | null {
  if (KAFKA_LAG_PLATFORMS.has(label)) {
    return label;
  }
  return null;
}

/*** Nhãn người đọc của một hàng Kafka (tên topic thô được dịch lại). ***/
export function kafkaLagLabel(t: ReturnType<typeof useTranslation>["t"], label: string): string {
  if (label === "ingest_posts") {
    return t("kafkaLagIngestPosts");
  }
  if (label === "ingest_comments") {
    return t("kafkaLagIngestComments");
  }
  if (label === "lake_posts") {
    return t("kafkaLagLakePosts");
  }
  if (label === "lake_comments") {
    return t("kafkaLagLakeComments");
  }
  if (KAFKA_LAG_PLATFORMS.has(label)) {
    return t("kafkaLagCrawl", { platform: platformLabel(label) });
  }
  return label;
}

/**
 * Tông màu và màu thanh của một hàng: lỗi đọc không được là trung tính,
 * tắc hàng đợi là đỏ, còn hàng đợi đang có tin nhắn là hổ phách.
 */
function lagTone(row: KafkaLagEntry): StatusTone {
  if (row.error) {
    return "neutral";
  }
  if (hasNoConsumer(row)) {
    return "neutral";
  }
  if ((row.lag ?? 0) >= KAFKA_LAG_ALERT) {
    return "danger";
  }
  if ((row.lag ?? 0) > 0) {
    return "warning";
  }
  return "ok";
}

/** Màu thanh tiến trình, lấy từ token ngữ nghĩa (không dùng mã màu cứng). */
function lagBarColor(tone: StatusTone): string {
  if (tone === "danger") {
    return "var(--danger)";
  }
  if (tone === "warning") {
    return "var(--warn)";
  }
  if (tone === "ok") {
    return "var(--ok)";
  }
  return "var(--muted)";
}

/*** Hàng đợi không có consumer nào trong group (nền tảng đang tắt): tin nhắn chờ chứ không phải tắc. ***/
function hasNoConsumer(row: KafkaLagEntry): boolean {
  if (row.error) {
    return false;
  }
  return row.members === 0;
}

/*** Hàng đợi bị coi là tắc: có consumer (hoặc không biết) mà tin nhắn vẫn dồn quá ngưỡng. ***/
function isStuck(row: KafkaLagEntry): boolean {
  if (row.error) {
    return false;
  }
  if (hasNoConsumer(row)) {
    return false;
  }
  return (row.lag ?? 0) >= KAFKA_LAG_ALERT;
}

/*** Tông màu tổng của cả dải: có hàng tắc là đỏ, còn tồn đọng là hổ phách. ***/
function globalTone(stuck: number, totalLag: number): StatusTone {
  if (stuck > 0) {
    return "danger";
  }
  if (totalLag > 0) {
    return "warning";
  }
  return "ok";
}

/**
 * Dải backlog Kafka: số tin nhắn thật chưa xử lý của từng hàng đợi, hàng
 * tắc nhất đứng đầu - để một consumer chết là thứ đọc thấy ngay.
 */
export default function KafkaLagStrip() {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useKafkaLag();

  // Ứ đọng nhiều nhất lên đầu, để một consumer bị kẹt là thứ đọc thấy trước.
  const rows: KafkaLagEntry[] = useMemo(
    () => [...(data ?? [])].sort((a, b) => (b.lag ?? -1) - (a.lag ?? -1)),
    [data],
  );

  const totalLag = rows.reduce((sum, row) => sum + (row.lag ?? 0), 0);
  const stuck = rows.filter((row) => isStuck(row)).length;
  const idle = rows.filter((row) => hasNoConsumer(row) && (row.lag ?? 0) > 0).length;
  const totalTone = globalTone(stuck, totalLag);

  return (
    <DashboardCard
      loading={isLoading}
      title={<CardHeading icon={<RadarChartOutlined />} title={t("kafkaLagTitle")} desc={t("kafkaLagDesc")} />}
      extra={
        rows.length > 0 ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge tone={totalTone}>{t("kafkaLagTotal", { n: totalLag.toLocaleString() })}</StatusBadge>
            {stuck > 0 ? <StatusBadge tone="danger">{t("kafkaLagStuckCount", { n: stuck })}</StatusBadge> : null}
            {idle > 0 ? <StatusBadge tone="neutral">{t("kafkaLagIdleCount", { n: idle })}</StatusBadge> : null}
          </div>
        ) : undefined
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
      ) : rows.length === 0 ? (
        <EmptyState compact description={t("kafkaLagUnavailable")} />
      ) : (
        <div className="flex flex-col gap-1.5">
          {rows.map((row) => {
            const lag = row.lag ?? 0;
            const alert = isStuck(row);
            const paused = hasNoConsumer(row) && lag > 0;
            const platform = kafkaLagPlatform(row.label);
            const percent = lagPercent(lag);
            const tone = lagTone(row);
            const barColor = lagBarColor(tone);

            const rowNode = (
              <div
                className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1 rounded-[var(--radius-control)] px-2 py-1.5 transition-colors hover:bg-[var(--paper-deep)] sm:grid-cols-[minmax(0,200px)_minmax(0,1fr)_minmax(0,300px)]"
                style={alert ? { background: "color-mix(in srgb, var(--danger) 8%, transparent)" } : undefined}
              >
                <div className="flex min-w-0 items-center gap-2">
                  {platform ? <PlatformIcon platform={platform} style={{ fontSize: 14 }} /> : null}
                  {alert ? <WarningFilled className="shrink-0 text-[var(--danger)]" /> : null}
                  <span className="min-w-0 break-words text-[13px] text-[var(--ink-soft)]" title={kafkaLagLabel(t, row.label)}>
                    {kafkaLagLabel(t, row.label)}
                  </span>
                </div>
                <div
                  className="col-span-2 min-w-0 self-center sm:col-span-1"
                  title={`${lag.toLocaleString()} · ${row.topic} · ${row.group_id}`}
                >
                  <Progress
                    percent={percent}
                    size="small"
                    showInfo={false}
                    strokeColor={barColor}
                    railColor="var(--paper-deep)"
                    className="!m-0"
                  />
                </div>
                <div className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-1">
                  <span className="min-w-0 break-all text-right text-[11px] text-[var(--muted)]" title={`${row.topic} · ${row.group_id}`}>
                    {row.topic} · {row.group_id}
                  </span>
                  {paused ? <StatusBadge tone="neutral">{t("kafkaLagNoConsumerBadge")}</StatusBadge> : null}
                  <StatusBadge tone={tone} className="tabular-nums">
                    {row.error ? t("kafkaLagUnavailable") : lag.toLocaleString()}
                  </StatusBadge>
                </div>
              </div>
            );

            if (paused) {
              return (
                <Tooltip key={row.label} title={t("kafkaLagNoConsumer")}>
                  {rowNode}
                </Tooltip>
              );
            }
            if (alert) {
              return (
                <Tooltip key={row.label} title={t("kafkaLagHigh")}>
                  {rowNode}
                </Tooltip>
              );
            }
            return <div key={row.label}>{rowNode}</div>;
          })}
        </div>
      )}
    </DashboardCard>
  );
}
