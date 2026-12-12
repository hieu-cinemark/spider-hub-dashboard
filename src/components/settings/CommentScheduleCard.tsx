"use client";

import { CommentOutlined } from "@ant-design/icons";
import { InputNumber, Switch, TimePicker } from "antd";
import dayjs, { type Dayjs } from "dayjs";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import PlatformBadge from "@/components/PlatformBadge";
import LastTriggeredCell from "@/components/settings/LastTriggeredCell";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import { usePagedList } from "@/hooks/usePagedList";
import { useCommentSchedule, useSetCommentSchedule } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { COMMENT_SUPPORTED_PLATFORMS } from "@/lib/constants";
import type { CommentSchedule } from "@/lib/types";

const TIME_FORMAT = "HH:mm";
const DEFAULT_RUN_TIME = "08:00";
// Số bài nóng mỗi phim (cinemark-api kẹp trong 3-100; Threads tối đa 50).
const DEFAULT_TOP_N = 15;

/**
 * Một dòng cho mỗi nền tảng có spider bình luận, kể cả khi chưa có bản ghi
 * comment_crawl_schedules - cùng lý do với CrawlScheduleCard: "chưa cấu hình"
 * khác với "bị hỏng", và ẩn dòng đi thì không phân biệt được hai trường hợp.
 */
function rowFor(platform: string, schedules: CommentSchedule[] | undefined): CommentSchedule {
  const found = schedules?.find((schedule) => schedule.platform === platform);
  return {
    platform,
    run_time: found?.run_time ?? DEFAULT_RUN_TIME,
    enabled: found?.enabled ?? false,
    top_n: found?.top_n ?? DEFAULT_TOP_N,
    last_triggered_date: found?.last_triggered_date ?? null,
    updated_at: found?.updated_at ?? "",
  };
}

export default function CommentScheduleCard() {
  const { t } = useTranslation();
  const { data: schedules, isLoading, error, refetch } = useCommentSchedule();
  const setSchedule = useSetCommentSchedule();

  const rows = COMMENT_SUPPORTED_PLATFORMS.map((platform) => rowFor(platform, schedules));
  const schedulePaging = usePagedList(rows);
  const paging = schedulePaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Ghép bản sửa vào bản ghi rồi lưu lịch bình luận của nền tảng đó. ***/
  function persist(record: CommentSchedule, patch: Partial<CommentSchedule>) {
    setSchedule.mutate({
      platform: record.platform,
      input: {
        run_time: patch.run_time ?? record.run_time,
        enabled: patch.enabled ?? record.enabled,
        top_n: patch.top_n ?? record.top_n,
      },
    });
  }

  /*** Dòng này có đang lưu dở không - dùng để hiện trạng thái loading đúng ô. ***/
  function isRowSaving(record: CommentSchedule): boolean {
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
      width: 128,
      render: (_: unknown, record: CommentSchedule) => (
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
            persist(record, { run_time: value.format(TIME_FORMAT) });
          }}
        />
      ),
    },
    {
      title: t("columnCommentTopN"),
      key: "top_n",
      width: 140,
      align: "right" as const,
      render: (_: unknown, record: CommentSchedule) => (
        <InputNumber
          size="small"
          min={3}
          max={100}
          value={record.top_n}
          aria-label={t("columnCommentTopN")}
          className="font-mono"
          onChange={(value) => {
            if (value == null) {
              return;
            }
            persist(record, { top_n: Number(value) });
          }}
        />
      ),
    },
    {
      title: t("enabled"),
      key: "enabled",
      align: "center" as const,
      width: 88,
      render: (_: unknown, record: CommentSchedule) => (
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
      title: t("columnLastTriggered"),
      key: "last_triggered_date",
      width: 170,
      render: (_: unknown, record: CommentSchedule) => <LastTriggeredCell value={record.last_triggered_date} />,
    },
  ];

  return (
    <DashboardCard
      title={<CardHeading icon={<CommentOutlined />} title={t("commentScheduleTitle")} desc={t("commentScheduleDesc")} />}
    >
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : (
        <DataTable<CommentSchedule>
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
