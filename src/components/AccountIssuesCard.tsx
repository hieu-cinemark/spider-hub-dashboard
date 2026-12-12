"use client";

import { RightOutlined, WarningOutlined } from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import Link from "next/link";
import { useMemo } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { type ResponsiveColumnType } from "@/components/MobileTable";
import PlatformBadge from "@/components/PlatformBadge";
import DataTable from "@/components/ui/DataTable";
import EmptyState from "@/components/ui/EmptyState";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import { accountBucket } from "@/lib/accountPool";
import { formatRelativeTime } from "@/lib/format";
import type { Account } from "@/lib/types";

const MAX_ROWS = 6;
// Khớp pool của spider-hub: vài lần lỗi liên tiếp thường đứng trước một
// checkpoint hoặc một lần bị đăng xuất, nên đáng hiện sớm.
const FAILURE_STREAK = 3;

type Issue = {
  account: Account;
  /** Ngoại lệ: số lần lỗi liên tiếp, không phải một khoá dịch. */
  failures: number | null;
  /** Khoá dịch của nhãn; `null` khi nhãn dựng từ `failures`. */
  labelKey: TranslationKey | null;
  tone: StatusTone;
  rank: number;
};

/**
 * Xác định một tài khoản có vấn đề gì và mức ưu tiên hiển thị của nó.
 * Trả `null` khi tài khoản đang khoẻ.
 */
function issueOf(account: Account): Issue | null {
  const bucket = accountBucket(account);

  if (bucket === "checkpoint") {
    return {
      account,
      failures: null,
      labelKey: "poolStatusCheckpoint",
      tone: "warning",
      rank: 0,
    };
  }
  if (bucket === "dead") {
    return {
      account,
      failures: null,
      labelKey: "checkStatusDead",
      tone: "danger",
      rank: 1,
    };
  }
  if (bucket === "cooldown") {
    return {
      account,
      failures: null,
      labelKey: "poolStatusCooldown",
      tone: "warning",
      rank: 3,
    };
  }
  if (account.enabled && (account.consecutive_failures ?? 0) >= FAILURE_STREAK) {
    return {
      account,
      failures: account.consecutive_failures ?? 0,
      labelKey: null,
      tone: "danger",
      rank: 2,
    };
  }

  return null;
}

/**
 * Card "tài khoản có vấn đề" trên Tổng quan: vài dòng đầu theo mức ưu tiên,
 * bấm vào là mở đúng tài khoản đó trong Cài đặt.
 */
export default function AccountIssuesCard({ accounts, loading }: { accounts: Account[]; loading: boolean }) {
  const { t } = useTranslation();
  const issues = useMemo(
    () =>
      accounts
        .map(issueOf)
        .filter((row): row is Issue => row !== null)
        .sort(
          (a, b) =>
            a.rank - b.rank ||
            (b.account.last_used_at ?? "").localeCompare(a.account.last_used_at ?? ""),
        ),
    [accounts],
  );
  const shown = issues.slice(0, MAX_ROWS);

  /**
   * Mô tả vấn đề của một tài khoản: số lần lỗi liên tiếp đi kèm nhãn trạng
   * thái, các trường hợp còn lại dùng nhãn dịch sẵn.
   */
  function issueLabel(row: Issue): string {
    if (row.labelKey === null) {
      return t("accountIssueFailures", { n: row.failures ?? 0 });
    }
    return t(row.labelKey);
  }

  const columns: ResponsiveColumnType<Issue>[] = [
    {
      title: t("platform"),
      key: "platform",
      width: 72,
      mobileHidden: true,
      render: (_: unknown, row: Issue) => (
        <PlatformBadge platform={row.account.platform} size={20} showLabel={false} />
      ),
    },
    {
      title: t("columnAccountId"),
      key: "account",
      mobilePrimary: true,
      render: (_: unknown, row: Issue) => (
        <Link
          href={`/settings?tab=accounts&q=${encodeURIComponent(row.account.account_id)}`}
          className="flex min-w-0 flex-col gap-0.5 text-inherit no-underline"
        >
          <span className="cell-primary break-words" title={row.account.account_id}>
            {row.account.account_id}
          </span>
          <span className="cell-meta break-words" title={row.account.email ?? undefined}>
            {row.account.email || "—"}
          </span>
        </Link>
      ),
    },
    {
      title: t("columnIssue"),
      key: "issue",
      width: 170,
      render: (_: unknown, row: Issue) => {
        const badge = <StatusBadge tone={row.tone}>{issueLabel(row)}</StatusBadge>;
        if (row.account.last_check_note) {
          return <Tooltip title={row.account.last_check_note}>{badge}</Tooltip>;
        }
        return badge;
      },
    },
    {
      title: t("columnLastUsed"),
      key: "used",
      width: 130,
      render: (_: unknown, row: Issue) => (
        <span className="cell-meta whitespace-nowrap">{formatRelativeTime(row.account.last_used_at, t)}</span>
      ),
    },
  ];

  const issuesCount = issues.length;

  return (
    <DashboardCard
      className="h-full"
      loading={loading}
      title={
        <CardHeading
          icon={<WarningOutlined />}
          title={`${t("accountIssuesTitle")}${issuesCount ? ` (${issuesCount})` : ""}`}
          desc={t("accountIssuesDesc")}
        />
      }
      extra={
        <Button size="small" href="/settings?tab=accounts" icon={<RightOutlined />} iconPlacement="end">
          {t("openInSettings")}
        </Button>
      }
    >
      {issuesCount === 0 ? (
        <EmptyState compact description={t("accountIssuesEmpty")} />
      ) : (
        <>
          <DataTable<Issue>
            rowKey={(row) => String(row.account.id)}
            dataSource={shown}
            pagination={false}
            locale={{ emptyText: <EmptyState compact description={t("accountIssuesEmpty")} /> }}
            mobile={{
              empty: <EmptyState compact description={t("accountIssuesEmpty")} />,
            }}
            columns={columns}
          />
          {issuesCount > MAX_ROWS ? (
            <div className="mt-2 text-right text-[11.5px] text-[var(--muted)]">
              {t("accountIssuesMore", { n: issuesCount - MAX_ROWS })}
            </div>
          ) : null}
        </>
      )}
    </DashboardCard>
  );
}
