"use client";

import { CheckOutlined, FundOutlined, StopOutlined } from "@ant-design/icons";
import { App, Button, Progress, Tooltip, Typography } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import TableActions from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import type { ResponsiveColumnType } from "@/components/MobileTable";
import { useTranslation } from "@/i18n/LocaleProvider";
import { api } from "@/lib/api";
import type { KeywordYield } from "@/lib/types";

/**
 * Hiệu quả từng từ khoá Facebook/Threads (cinemark-api
 * app/services/keyword_yield.py): % bài liên quan 14 ngày qua, từ khoá bị
 * tự tắt vì toàn ra rác (bật lại được), từ khoá kém chỉ được cào ít trang.
 */
export default function KeywordYieldCard({ platform }: { platform: string }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["keyword-yield", platform],
    queryFn: () => api.keywordYield(platform),
    staleTime: 5 * 60_000,
  });
  const toggle = useMutation({
    mutationFn: (row: KeywordYield) => api.setKeywordEnabled(platform, row.id, !row.enabled),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["keyword-yield", platform] });
      void queryClient.invalidateQueries({ queryKey: ["keywords", platform] });
    },
    onError: (err: Error) => message.error(err.message),
  });

  /**
   * Nhãn trạng thái của một từ khoá. Một từ khoá chỉ có đúng một trạng thái
   * nên trả về cả tông màu và chữ cùng lúc, tránh hai nơi nói hai kiểu.
   */
  function statusOf(row: KeywordYield): { tone: StatusTone; label: string } {
    if (row.auto_paused) {
      return {
        tone: "danger",
        label: t("keywordYieldAutoPaused"),
      };
    }
    if (!row.enabled) {
      return {
        tone: "neutral",
        label: t("keywordYieldOff"),
      };
    }
    if (row.ratio !== null && row.sample >= 150 && row.ratio < 0.4) {
      return {
        tone: "warning",
        label: t("keywordYieldLowPages"),
      };
    }
    return {
      tone: "ok",
      label: t("keywordYieldOn"),
    };
  }

  /**
   * Màu thanh tỉ lệ bài liên quan: đỏ khi gần như toàn rác, hổ phách khi
   * kém, xanh khi ổn. Lấy từ token, không dùng mã màu cứng.
   */
  function ratioColor(ratio: number): string {
    if (ratio < 0.1) {
      return "var(--danger)";
    }
    if (ratio < 0.4) {
      return "var(--warn)";
    }
    return "var(--ok)";
  }

  const items = query.data?.items ?? [];

  const columns: ResponsiveColumnType<KeywordYield>[] = [
    {
      title: t("keyword"),
      dataIndex: "keyword",
      mobilePrimary: true,
      render: (value: string) => (
        <span className="cell-primary break-words" title={value}>
          {value}
        </span>
      ),
    },
    {
      title: t("movie"),
      dataIndex: "movie_title",
      render: (value: string | null) => (
        <span className="cell-secondary break-words" title={value ?? undefined}>
          {value || "—"}
        </span>
      ),
    },
    {
      title: t("keywordYieldRatio"),
      key: "ratio",
      width: 180,
      render: (_: unknown, row: KeywordYield) => {
        if (row.ratio === null) {
          return <Typography.Text type="secondary">—</Typography.Text>;
        }
        const percent = Math.round(row.ratio * 100);
        return (
          <Tooltip
            title={t("keywordYieldRatioHint", {
              matched: row.matched ?? 0,
              dropped: row.dropped ?? 0,
              stored: row.stored ?? 0,
              relevant: row.relevant ?? 0,
            })}
          >
            <Progress percent={percent} size="small" strokeColor={ratioColor(row.ratio)} />
          </Tooltip>
        );
      },
    },
    {
      title: t("keywordYieldSample"),
      dataIndex: "sample",
      width: 90,
      align: "right",
      render: (value: number) => <span className="tabular-nums">{value.toLocaleString()}</span>,
    },
    {
      title: t("keywordYieldStatus"),
      key: "status",
      width: 150,
      // Trên điện thoại, nhãn trạng thái đã nằm ở đầu thẻ - không lặp lại.
      mobileHidden: true,
      render: (_: unknown, row: KeywordYield) => {
        const status = statusOf(row);
        return <StatusBadge tone={status.tone}>{status.label}</StatusBadge>;
      },
    },
    {
      title: t("actions"),
      key: "actions",
      width: 104,
      mobileHidden: true,
      render: (_: unknown, row: KeywordYield) => (
        <Button
          size="small"
          loading={toggle.isPending && toggle.variables?.id === row.id}
          onClick={() => toggle.mutate(row)}
        >
          {row.enabled ? t("keywordYieldDisable") : t("keywordYieldEnable")}
        </Button>
      ),
    },
  ];

  return (
    <DashboardCard
      title={
        <CardHeading icon={<FundOutlined />} title={t("keywordYieldTitle")} desc={t("keywordYieldDesc")} />
      }
    >
      {query.isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : (
        <DataTable<KeywordYield>
          rowKey="id"
          loading={query.isLoading}
          dataSource={items}
          pagination={{ pageSize: 15, showSizeChanger: false }}
          columns={columns}
          mobile={{
            title: (row) => (
              <div className="flex shrink-0 items-center gap-2">
                <StatusBadge tone={statusOf(row).tone}>{statusOf(row).label}</StatusBadge>
                <TableActions
                  actions={[
                    {
                      key: "toggle",
                      label: row.enabled ? t("keywordYieldDisable") : t("keywordYieldEnable"),
                      icon: row.enabled ? <StopOutlined /> : <CheckOutlined />,
                      onClick: () => toggle.mutate(row),
                      disabled: toggle.isPending && toggle.variables?.id === row.id,
                    },
                  ]}
                />
              </div>
            ),
            empty: <EmptyState compact description={t("keywordTreeEmpty")} />,
          }}
          locale={{ emptyText: <EmptyState compact description={t("keywordTreeEmpty")} /> }}
        />
      )}
    </DashboardCard>
  );
}
