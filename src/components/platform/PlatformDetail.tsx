"use client";

import { ClockCircleOutlined, CommentOutlined } from "@ant-design/icons";
import { Typography } from "antd";
import dynamic from "next/dynamic";
import { CountDelta } from "@/components/CountDelta";
import CrawlQueuePanel from "@/components/CrawlQueuePanel";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { ChartCardSkeleton, SkelBlock } from "@/components/PageSkeleton";
import StatCard from "@/components/StatCard";
import EmptyState from "@/components/ui/EmptyState";
import KeywordYieldCard from "@/components/platform/KeywordYieldCard";
import PlatformActions from "@/components/platform/PlatformActions";
import { useCrawlHealth } from "@/hooks/useCrawlHealth";
import { useCommentCounts, useCommentTimeseries, useTimeseries, usePlatformStats } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import { CHART_HEIGHT, STALE_CRAWL_MS, TRIGGERABLE_PLATFORMS } from "@/lib/constants";
import { formatErrorCount, formatRelativeTime, formatWarningCount } from "@/lib/format";
import { PlatformIcon, platformLabel, platformSource } from "@/lib/platform";

const TimeseriesChart = dynamic(() => import("@/components/TimeseriesChart"), { ssr: false });
const KeywordVolumeTable = dynamic(() => import("@/components/KeywordVolumeTable"), {
  ssr: false,
  loading: () => <ChartCardSkeleton height={280} />,
});

/*** Một lần cào bị coi là cũ khi lần cuối cào đã quá ngưỡng cảnh báo. ***/
function isStale(lastScrapedAt: string | null): boolean {
  if (!lastScrapedAt) {
    return true;
  }
  const then = new Date(lastScrapedAt).getTime();
  if (Number.isNaN(then)) {
    return false;
  }
  return Date.now() - then > STALE_CRAWL_MS;
}

/**
 * Trang chi tiết một nền tảng: ba ô số liệu, hàng đợi + công cụ cào, biểu
 * đồ khối lượng theo ngày, bảng từ khoá và (Facebook/Threads) hiệu quả từ
 * khoá.
 */
export default function PlatformDetail({ platform }: { platform: string }) {
  const { t } = useTranslation();
  const { data: stats, isLoading: statsLoading } = usePlatformStats();
  const { data: timeseries, isLoading: timeseriesLoading } = useTimeseries();
  const { data: commentCounts, isLoading: commentsLoading } = useCommentCounts();
  const { data: commentTimeseries } = useCommentTimeseries();
  const { health } = useCrawlHealth();

  const row = stats?.find((stat) => stat.platform === platform);
  const commentRow = commentCounts?.find((stat) => stat.platform === platform);
  const postSeries = (timeseries ?? []).filter((point) => point.platform === platform);
  const commentSeries = (commentTimeseries ?? []).filter((point) => point.platform === platform);
  const isTriggerable = (TRIGGERABLE_PLATFORMS as readonly string[]).includes(platform);
  const label = platformLabel(platform);
  const trendLoading = timeseriesLoading;
  const hasTrend = postSeries.length > 0 || commentSeries.length > 0;
  const issues = health.byPlatform[platform];
  const stale = isStale(row?.last_scraped_at ?? null);

  /**
   * Tông màu của ô "bài viết": lỗi nền tảng đứng trên cảnh báo, không có
   * vấn đề thì để mặc định (màu chữ chính).
   */
  function platformTone(): "danger" | "warning" | undefined {
    if (issues?.errors) {
      return "danger";
    }
    if (issues?.warnings) {
      return "warning";
    }
    return undefined;
  }

  /*** Gợi ý ngắn về vấn đề nền tảng, đặt dưới ô số liệu. ***/
  function platformHint(): string | undefined {
    if (issues?.errors) {
      return formatErrorCount(issues.errors, t);
    }
    if (issues?.warnings) {
      return formatWarningCount(issues.warnings, t);
    }
    return undefined;
  }

  /**
   * Dòng giải thích khi nền tảng không cào được từ dashboard: tách theo
   * loại nguồn dữ liệu (spider-hub hay hệ thống khác).
   */
  function notTriggerableHint(): string {
    if (platformSource(platform) === "spider-hub") {
      return t("notTriggerableSpiderHub", { platform: label });
    }
    return t("notTriggerableOther", { platform: label });
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in-up">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          title={t("platformPostsTitle", { platform: label })}
          value={row?.count ?? 0}
          icon={<PlatformIcon platform={platform} />}
          tone={platformTone()}
          loading={statsLoading}
          hint={platformHint()}
          href={
            issues?.errors
              ? `/logs?log=spider-hub&level=error&q=${platform}`
              : undefined
          }
          delta={<CountDelta current={row?.count_today ?? 0} previous={row?.count_prev ?? 0} />}
        />
        <StatCard
          title={t("platformCommentsTitle", { platform: label })}
          value={commentRow?.count ?? 0}
          icon={<CommentOutlined />}
          loading={commentsLoading}
          delta={
            <CountDelta current={commentRow?.count_today ?? 0} previous={commentRow?.count_prev ?? 0} />
          }
        />
        <StatCard
          title={t("columnLastScraped")}
          value={formatRelativeTime(row?.last_scraped_at ?? null, t)}
          icon={<ClockCircleOutlined />}
          loading={statsLoading}
          tone={stale ? "warning" : undefined}
          hint={stale ? t("crawlIssueStale") : undefined}
        />
      </div>

      {isTriggerable ? <CrawlQueuePanel platform={platform} /> : null}
      {isTriggerable ? <PlatformActions platform={platform} /> : null}

      {!isTriggerable ? (
        <Typography.Text type="secondary" className="text-xs">
          {notTriggerableHint()}
        </Typography.Text>
      ) : null}

      <DashboardCard
        title={
          <CardHeading
            icon={<CommentOutlined />}
            title={t("platformDailyVolumeTitle", { platform: label })}
          />
        }
      >
        <div className="flex w-full items-center justify-center" style={{ minHeight: CHART_HEIGHT }}>
          {trendLoading ? <SkelBlock className="w-full rounded-[var(--radius-card)]" style={{ height: CHART_HEIGHT }} /> : null}
          {!trendLoading && !hasTrend ? <EmptyState compact description={t("noPostsInWindow")} /> : null}
          {!trendLoading && hasTrend ? (
            <div className="w-full">
              <TimeseriesChart
                posts={postSeries}
                comments={commentSeries}
                postsLabel={t("chartPosts")}
                commentsLabel={t("chartComments")}
              />
            </div>
          ) : null}
        </div>
      </DashboardCard>

      <KeywordVolumeTable platform={platform} />
      {platform === "facebook" || platform === "threads" ? <KeywordYieldCard platform={platform} /> : null}
    </div>
  );
}
