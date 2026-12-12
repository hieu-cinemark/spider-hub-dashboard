"use client";

import { Progress } from "antd";
import Link from "next/link";
import StatusBadge from "@/components/ui/StatusBadge";
import { useTranslation } from "@/i18n/LocaleProvider";
import { PlatformIcon, platformLabel } from "@/lib/platform";
import { platformChartColor } from "@/lib/chartSeries";
import type { AccountPoolSummary } from "@/lib/accountPool";
import { useColorTheme } from "@/theme/ThemeProvider";

/**
 * Ba vòng đo sức khoẻ pool tài khoản, một vòng mỗi nền tảng: số tài khoản
 * dùng được trên tổng số, và các nhóm có vấn đề ngay bên dưới.
 */
export default function AccountPoolGauges({ summaries }: { summaries: AccountPoolSummary[] }) {
  const { t } = useTranslation();
  const { theme } = useColorTheme();
  const isDark = theme === "dark";

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {summaries.map((row) => {
        const percent = row.total > 0 ? Math.round((row.ready / row.total) * 100) : 0;

        return (
          <Link
            key={row.platform}
            href="/settings"
            className="flex min-w-0 flex-col items-center gap-2 rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--card)] p-4 text-inherit no-underline transition-colors hover:border-[var(--accent)]"
          >
            <Progress
              type="dashboard"
              percent={percent}
              size={116}
              strokeWidth={10}
              strokeColor={platformChartColor(row.platform, isDark)}
              format={() => (
                <div className="flex flex-col items-center leading-tight">
                  <span className="text-[26px] font-semibold tabular-nums text-[var(--ink)]">
                    {row.ready.toLocaleString()}
                    <span className="text-sm font-medium text-[var(--muted)]">/{row.total.toLocaleString()}</span>
                  </span>
                  <span className="micro-label">{t("accountPoolReady")}</span>
                </div>
              )}
            />
            <div className="flex min-w-0 items-center gap-1.5 text-[13px] font-semibold text-[var(--ink)]">
              <PlatformIcon platform={row.platform} />
              <span className="truncate-1" title={platformLabel(row.platform)}>
                {platformLabel(row.platform)}
              </span>
            </div>
            <div className="flex min-h-[22px] flex-wrap justify-center gap-1">
              {row.dead > 0 ? (
                <StatusBadge tone="danger">{t("accountPoolDead", { n: row.dead })}</StatusBadge>
              ) : null}
              {row.checkpoint > 0 ? (
                <StatusBadge tone="warning">{t("accountPoolCheckpoint", { n: row.checkpoint })}</StatusBadge>
              ) : null}
              {row.cooldown > 0 ? (
                <StatusBadge tone="warning">{t("accountPoolCooldown", { n: row.cooldown })}</StatusBadge>
              ) : null}
              {row.disabled > 0 ? (
                <StatusBadge tone="neutral">{t("accountPoolDisabled", { n: row.disabled })}</StatusBadge>
              ) : null}
            </div>
          </Link>
        );
      })}
    </div>
  );
}
