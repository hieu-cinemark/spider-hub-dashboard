"use client";

import { ClockCircleOutlined, CloseOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Switch, TimePicker, Tooltip } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import PlatformBadge from "@/components/PlatformBadge";
import LastTriggeredCell from "@/components/settings/LastTriggeredCell";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import { usePagedList } from "@/hooks/usePagedList";
import {
  useCrawlSchedule,
  useDiscoverySettings,
  useSetCrawlSchedule,
  useSetDiscoveryEnabled,
} from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { TRIGGERABLE_PLATFORMS } from "@/lib/constants";
import type { CrawlSchedule } from "@/lib/types";

const NURTURE_SCHEDULE_PLATFORMS = new Set(["threads", "tiktok"]);
const TIME_FORMAT = "HH:mm";
const DEFAULT_RUN_TIME = "07:00";
const MAX_RUNS_PER_DAY = 8;
const MIN_GAP_MINUTES = 60;

/*** Đổi "HH:mm" thành số phút tính từ 0h. ***/
function toMinutes(hm: string): number {
  return Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
}

/*** Đổi số phút tính từ 0h về chuỗi "HH:mm". ***/
function toClockText(minutes: number): string {
  const hours = String(Math.floor(minutes / 60)).padStart(2, "0");
  const mins = String(minutes % 60).padStart(2, "0");
  return `${hours}:${mins}`;
}

/**
 * Mốc giờ trống kế tiếp cho nút "+": 6 giờ sau lần chạy cuối, rồi đẩy dần
 * cho tới khi cách mọi lần chạy khác ít nhất MIN_GAP_MINUTES.
 */
function nextRunTime(times: string[]): string {
  let candidate = (toMinutes(times[times.length - 1] ?? DEFAULT_RUN_TIME) + 360) % 1440;

  for (let step = 0; step < 24; step++) {
    const farEnoughFromEveryRun = times.every((time) => {
      const distance = Math.abs(toMinutes(time) - candidate);
      return Math.min(distance, 1440 - distance) >= MIN_GAP_MINUTES;
    });
    if (farEnoughFromEveryRun) {
      break;
    }
    candidate = (candidate + 60) % 1440;
  }

  return toClockText(candidate);
}

/**
 * Một dòng cho mỗi nền tảng có thể kích hoạt, kể cả khi chưa có bản ghi lịch
 * trong cơ sở dữ liệu - nền tảng chưa lưu lịch lần nào thì hiện "chưa đặt
 * lịch", chứ không ẩn đi (ẩn đi làm card trông như bị thiếu).
 */
function rowFor(platform: string, schedules: CrawlSchedule[] | undefined): CrawlSchedule {
  const found = schedules?.find((schedule) => schedule.platform === platform);
  return {
    platform,
    run_time: found?.run_time ?? DEFAULT_RUN_TIME,
    run_times: found?.run_times?.length ? found.run_times : [found?.run_time ?? DEFAULT_RUN_TIME],
    enabled: found?.enabled ?? false,
    nurture_before: found?.nurture_before ?? false,
    nurture_after: found?.nurture_after ?? false,
    last_triggered_date: found?.last_triggered_date ?? null,
    updated_at: found?.updated_at ?? "",
  };
}

/**
 * Sửa danh sách giờ chạy trong một ô bảng.
 *
 * 1-3 lần chạy mỗi ngày: một TimePicker cho mỗi lần, nút "+" thêm một lần
 * (6 giờ sau lần cuối), nút "x" xoá một lần. API từ chối các lần cách nhau
 * dưới MIN_GAP_MINUTES và hiện lỗi; ô chọn sẽ nhảy về giá trị đã lưu.
 */
function RunTimesEditor({ record, onSave }: { record: CrawlSchedule; onSave: (runTimes: string[]) => void }) {
  const { t } = useTranslation();
  const times = record.run_times ?? [record.run_time];

  /*** Gộp trùng, sắp xếp rồi đẩy lên server. ***/
  function save(next: string[]) {
    onSave([...new Set(next)].sort());
  }

  return (
    <div className="flex flex-col gap-1">
      {times.map((time, index) => (
        <div key={`${time}-${index}`} className="flex items-center gap-1">
          <TimePicker
            size="small"
            format={TIME_FORMAT}
            value={dayjs(time, TIME_FORMAT)}
            allowClear={false}
            aria-label={t("columnRunTime")}
            onChange={(value: Dayjs | null) => {
              if (!value) {
                return;
              }
              save(times.map((existing, at) => (at === index ? value.format(TIME_FORMAT) : existing)));
            }}
          />
          {times.length > 1 ? (
            <Tooltip title={t("removeRunTime")}>
              <Button
                size="small"
                type="text"
                icon={<CloseOutlined />}
                aria-label={t("removeRunTime")}
                onClick={() => save(times.filter((_, at) => at !== index))}
              />
            </Tooltip>
          ) : null}
        </div>
      ))}
      {times.length < MAX_RUNS_PER_DAY ? (
        <Tooltip title={t("runTimesHint")}>
          <Button
            size="small"
            type="dashed"
            icon={<PlusOutlined />}
            className="self-start"
            onClick={() => save([...times, nextRunTime(times)])}
          >
            {t("addRunTime")}
          </Button>
        </Tooltip>
      ) : null}
    </div>
  );
}

/**
 * Sửa công tắc "làm nóng phiên trước/sau khi cào" cho một dòng.
 *
 * Facebook không có bước làm nóng nên ô này để trống; các nền tảng còn lại
 * đều có hai công tắc, tắt nếu backend không hỗ trợ.
 */
function WarmupCell({
  record,
  loading,
  onPersist,
}: {
  record: CrawlSchedule;
  loading: boolean;
  onPersist: (patch: Partial<CrawlSchedule>) => void;
}) {
  const { t } = useTranslation();
  if (record.platform === "facebook") {
    return null;
  }

  const allowed = NURTURE_SCHEDULE_PLATFORMS.has(record.platform);
  const beforeHint = allowed ? t("nurtureBeforeCrawlHint") : t("nurtureScheduleUnsupported");
  const afterHint = allowed ? t("nurtureAfterCrawlHint") : t("nurtureScheduleUnsupported");

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
      <Tooltip title={beforeHint}>
        <span className="inline-flex items-center gap-1.5">
          <span className="micro-label">{t("nurtureWarmupBeforeShort")}</span>
          <Switch
            size="small"
            disabled={!allowed}
            checked={allowed && record.nurture_before}
            aria-label={t("nurtureWarmupBeforeShort")}
            loading={loading}
            onChange={(checked) => onPersist({ nurture_before: checked })}
          />
        </span>
      </Tooltip>
      <Tooltip title={afterHint}>
        <span className="inline-flex items-center gap-1.5">
          <span className="micro-label">{t("nurtureWarmupAfterShort")}</span>
          <Switch
            size="small"
            disabled={!allowed}
            checked={allowed && record.nurture_after}
            aria-label={t("nurtureWarmupAfterShort")}
            loading={loading}
            onChange={(checked) => onPersist({ nurture_after: checked })}
          />
        </span>
      </Tooltip>
    </div>
  );
}

export default function CrawlScheduleCard() {
  const { t } = useTranslation();
  const { data: schedules, isLoading, error, refetch } = useCrawlSchedule();
  const setSchedule = useSetCrawlSchedule();

  const rows = TRIGGERABLE_PLATFORMS.map((platform) => rowFor(platform, schedules));
  const schedulePaging = usePagedList(rows);
  const paging = schedulePaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Ghép bản sửa vào bản ghi rồi lưu lịch của nền tảng đó. ***/
  function persist(record: CrawlSchedule, patch: Partial<CrawlSchedule>) {
    setSchedule.mutate({
      platform: record.platform,
      input: {
        run_times: patch.run_times ?? record.run_times ?? [record.run_time],
        enabled: patch.enabled ?? record.enabled,
        nurture_before: patch.nurture_before ?? record.nurture_before,
        nurture_after: patch.nurture_after ?? record.nurture_after,
      },
    });
  }

  /*** Dòng này có đang lưu dở không - dùng để hiện trạng thái loading đúng ô. ***/
  function isRowSaving(record: CrawlSchedule): boolean {
    return setSchedule.isPending && setSchedule.variables?.platform === record.platform;
  }

  const columns = [
    {
      title: t("platform"),
      dataIndex: "platform",
      width: 160,
      mobilePrimary: true,
      render: (platform: string) => <PlatformBadge platform={platform} size={22} />,
    },
    {
      title: t("columnRunTime"),
      key: "run_time",
      width: 200,
      render: (_: unknown, record: CrawlSchedule) => (
        <RunTimesEditor record={record} onSave={(runTimes) => persist(record, { run_times: runTimes })} />
      ),
    },
    {
      title: t("enabled"),
      key: "enabled",
      align: "center" as const,
      width: 80,
      render: (_: unknown, record: CrawlSchedule) => (
        <Switch
          size="small"
          checked={record.enabled}
          aria-label={t("enabled")}
          loading={isRowSaving(record)}
          onChange={(checked) => persist(record, { enabled: checked })}
        />
      ),
    },
    {
      title: t("columnSessionWarmup"),
      key: "warmup",
      width: 210,
      render: (_: unknown, record: CrawlSchedule) => (
        <WarmupCell
          record={record}
          loading={isRowSaving(record)}
          onPersist={(patch) => persist(record, patch)}
        />
      ),
    },
    {
      title: t("columnLastTriggered"),
      key: "last_triggered_date",
      width: 160,
      render: (_: unknown, record: CrawlSchedule) => <LastTriggeredCell value={record.last_triggered_date} />,
    },
  ];

  return (
    <DashboardCard
      title={<CardHeading icon={<ClockCircleOutlined />} title={t("crawlScheduleTitle")} desc={t("crawlScheduleDesc")} />}
    >
      <DiscoveryToggle />
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : (
        <DataTable<CrawlSchedule>
          loading={isLoading}
          rowKey="platform"
          dataSource={rows}
          pagination={paging}
          columns={columns}
        />
      )}
    </DashboardCard>
  );
}

/**
 * Công tắc "AI tự thêm nguồn cào".
 *
 * Tắt thì scheduler không chạy hashtag/query discovery và không duyệt trang
 * nguồn gợi ý - chỉ cào các từ khoá / trang đang có.
 */
function DiscoveryToggle() {
  const { t } = useTranslation();
  const { data, isLoading } = useDiscoverySettings();
  const setEnabled = useSetDiscoveryEnabled();

  return (
    <div className="mb-3 flex items-start justify-between gap-3 rounded-[10px] border border-[var(--line)] bg-[var(--paper-deep)] px-3 py-2">
      <div className="min-w-0">
        <div className="cell-primary">{t("discoveryToggleTitle")}</div>
        <div className="cell-meta">{t("discoveryToggleDesc")}</div>
      </div>
      <Switch
        checked={data?.enabled ?? true}
        aria-label={t("discoveryToggleTitle")}
        loading={isLoading || setEnabled.isPending}
        onChange={(checked) => setEnabled.mutate(checked)}
      />
    </div>
  );
}
