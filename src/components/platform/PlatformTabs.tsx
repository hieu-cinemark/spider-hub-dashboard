"use client";

import { AppstoreOutlined, ReloadOutlined } from "@ant-design/icons";
import { Alert, App, Button, Tabs, Tooltip, Typography } from "antd";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import CrawlHealthBanner from "@/components/CrawlHealthBanner";
import { useCrawlHealth } from "@/hooks/useCrawlHealth";
import { useQueryParam } from "@/hooks/useQueryParam";
import { usePlatformStats } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import StatusBadge from "@/components/ui/StatusBadge";
import { PLATFORM_META, PlatformIcon, platformLabel } from "@/lib/platform";
import AllPlatformsOverview from "./AllPlatformsOverview";
import PlatformDetail from "./PlatformDetail";
import TikTokPlatformView from "./TikTokPlatformView";
import { formatVnClock } from "@/lib/vnTime";

/**
 * Trang nền tảng: một tab "Tổng quan" cho toàn hệ thống và một tab cho từng
 * nền tảng (TikTok có thêm sub-tab Omar).
 */
export default function PlatformTabs() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useQueryParam("tab", "all");
  const { message } = App.useApp();
  const { data: stats, error, dataUpdatedAt } = usePlatformStats();
  const [refreshing, setRefreshing] = useState(false);
  const { health } = useCrawlHealth();

  const platforms = Array.from(
    new Set([...Object.keys(PLATFORM_META), ...(stats ?? []).map((s) => s.platform)]),
  );

  /**
   * Nạp lại toàn bộ query đang hiển thị (bỏ qua staleTime) và báo kết quả:
   * số liệu, biểu đồ, phễu, hàng đợi/Kafka/ops, tài khoản, chuông cảnh báo
   * và bảng từ khoá của tab đang mở.
   */
  async function refreshAll() {
    setRefreshing(true);
    const startedAt = Date.now();
    try {
      // refetchQueries không bao giờ reject (throwOnError mặc định false) - một
      // panel lỗi hiện ra như query có error rơi sau mốc startedAt.
      await queryClient.refetchQueries({ type: "active" }, { cancelRefetch: true });
      const failed = queryClient
        .getQueryCache()
        .findAll({ type: "active" })
        .some((query) => query.state.status === "error" && query.state.errorUpdatedAt >= startedAt);
      if (failed) {
        message.warning({ content: t("refreshAllFailed"), key: "refresh-all" });
      } else {
        message.success({ content: t("refreshDone"), key: "refresh-all", duration: 1.5 });
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <>
      {error && <Alert type="error" showIcon title={t("couldNotReachApi")} description={error.message} className="mb-4" />}
      <Tabs
        className="ui-tabs"
        activeKey={activeTab}
        onChange={setActiveTab}
        tabBarExtraContent={
          <div className="flex items-center gap-2">
            {dataUpdatedAt > 0 && (
              <Tooltip title={new Date(dataUpdatedAt).toLocaleString()}>
                <Typography.Text className="text-[11.5px] font-medium tabular-nums text-[var(--ink-soft)]">
                  {t("statsUpdatedAt", {
                    time: formatVnClock(dataUpdatedAt),
                  })}
                </Typography.Text>
              </Tooltip>
            )}
            <Button size="small" icon={<ReloadOutlined spin={refreshing} />} disabled={refreshing} onClick={refreshAll}>
              {t("refresh")}
            </Button>
          </div>
        }
        items={[
          {
            key: "all",
            label: (
              <span className="inline-flex items-center gap-2">
                <AppstoreOutlined /> {t("allTab")}
              </span>
            ),
            children: <AllPlatformsOverview />,
          },
          ...platforms.map((platform) => {
            const issues = health.byPlatform[platform];
            const errorCount = issues?.errors ?? 0;
            return {
              key: platform,
              label: (
                <span className="inline-flex min-w-0 items-center gap-2">
                  <PlatformIcon platform={platform} />
                  <span className="truncate-1" title={platformLabel(platform)}>
                    {platformLabel(platform)}
                  </span>
                  {errorCount > 0 ? (
                    <StatusBadge tone="danger">{`[${errorCount > 99 ? "99+" : errorCount}]`}</StatusBadge>
                  ) : null}
                  {errorCount === 0 && (issues?.warnings ?? 0) > 0 ? <StatusBadge tone="warning" /> : null}
                </span>
              ),
              children: (
                <div className="flex flex-col gap-4">
                  <CrawlHealthBanner platform={platform} />
                  {platform === "tiktok" ? (
                    <TikTokPlatformView />
                  ) : (
                    <PlatformDetail platform={platform} />
                  )}
                </div>
              ),
            };
          }),
        ]}
      />
    </>
  );
}
