"use client";

import { CheckCircleFilled, WarningFilled } from "@ant-design/icons";
import { Alert, Button } from "antd";
import Link from "next/link";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import { useCrawlHealth } from "@/hooks/useCrawlHealth";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatErrorCount, formatWarningCount } from "@/lib/format";
import { formatLogClock } from "@/lib/logParser";
import { platformLabel } from "@/lib/platform";
import { formatVnClock } from "@/lib/vnTime";

/*** Link tới trang log đã lọc sẵn theo mức độ và nền tảng. ***/
function logsHref(platform?: string): string {
  const params = new URLSearchParams({ log: "spider-hub", level: "error" });
  if (platform) {
    params.set("q", platform);
  }
  return `/logs?${params.toString()}`;
}

/**
 * Banner sức khoẻ cào: khi có lỗi/cảnh báo thì hiện cảnh báo kèm chip theo
 * nền tảng và nút mở log; khi mọi thứ ổn thì ở Tổng quan chỉ là một dòng
 * gọn màu --ok (ở từng nền tảng thì không hiện, biểu đồ đã nói rõ).
 */
export default function CrawlHealthBanner({ platform }: { platform?: string }) {
  const { t } = useTranslation();
  const { health, dataUpdatedAt } = useCrawlHealth();

  const scoped = platform ? health.byPlatform[platform] : null;
  const errorCount = platform ? (scoped?.errors ?? 0) : health.errorCount;
  const warningCount = platform ? (scoped?.warnings ?? 0) : health.warningCount;
  const isError = errorCount > 0;

  /**
   * Dòng gọn "hệ thống vẫn khoẻ" kèm thời điểm kiểm tra gần nhất. Chỉ hiện ở
   * Tổng quan; trả `null` khi đang xem một nền tảng cụ thể.
   */
  function healthyLine() {
    if (platform) {
      return null;
    }
    return (
      <div className="crawl-status-ok">
        <CheckCircleFilled aria-hidden />
        <span className="truncate-1">{t("crawlAllHealthy")}</span>
        {dataUpdatedAt > 0 ? (
          <span className="crawl-status-ok-time">
            {t("crawlAllHealthyCheckedAt", {
              time: formatVnClock(dataUpdatedAt),
            })}
          </span>
        ) : null}
      </div>
    );
  }

  if (errorCount === 0 && warningCount === 0) {
    return healthyLine();
  }

  const lastMessage = platform ? (scoped?.lastError ?? null) : (health.lastError?.message ?? null);
  const lastClock = platform ? null : formatLogClock(health.lastError?.timestamp ?? null);

  const title = isError
    ? t(platform ? "crawlErrorsForPlatform" : "crawlErrorsRecent", {
        n: errorCount,
        platform: platform ? platformLabel(platform) : "",
      })
    : t(platform ? "crawlWarningsForPlatform" : "crawlWarningsRecent", {
        n: warningCount,
        platform: platform ? platformLabel(platform) : "",
      });

  const description = lastClock && lastMessage ? `${lastClock} · ${lastMessage}` : lastMessage;

  return (
    <Alert
      type={isError ? "error" : "warning"}
      showIcon
      icon={<WarningFilled />}
      className={isError ? "crawl-alert-error" : "crawl-alert-warning"}
      title={<span className="font-semibold">{title}</span>}
      description={
        <div className="flex flex-col gap-2">
          {description ? (
            <span className="break-words" title={description}>
              {description}
            </span>
          ) : null}
          {platform ? null : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
              {Object.entries(health.byPlatform)
                .filter(([, row]) => row.errors > 0 || row.warnings > 0)
                .map(([name, row], index) => {
                  const tone: StatusTone = row.errors > 0 ? "danger" : "warning";
                  const label =
                    row.errors > 0
                      ? formatErrorCount(row.errors, t)
                      : formatWarningCount(row.warnings, t);
                  return (
                    <span key={name} className="inline-flex items-center gap-2">
                      {index > 0 ? (
                        <span className="text-[var(--muted)]" aria-hidden>
                          |
                        </span>
                      ) : null}
                      <Link href={logsHref(name)} className="no-underline">
                        <StatusBadge tone={tone} title={`${platformLabel(name)} · ${label}`}>
                          {`${platformLabel(name)} · ${label}`}
                        </StatusBadge>
                      </Link>
                    </span>
                  );
                })}
            </div>
          )}
        </div>
      }
      action={
        <Button size="small" href={logsHref(platform)} danger={isError}>
          {t("viewLogs")}
        </Button>
      }
    />
  );
}
