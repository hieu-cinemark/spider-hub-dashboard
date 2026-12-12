"use client";

import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ImportOutlined,
  KeyOutlined,
  LoadingOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  StopOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Alert, App, Button, Input, Select } from "antd";
import { useEffect, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import CrawlTriggerForm from "@/components/platform/CrawlTriggerForm";
import SourcePagesCard from "@/components/platform/SourcePagesCard";
import { useJobStatus } from "@/hooks/useJobStatus";
import { useRefreshTokenStream } from "@/hooks/useRefreshTokenStream";
import { useAccountMutations, useAccounts } from "@/hooks/useSettings";
import { useTokenStatus } from "@/hooks/useTokenStatus";
import { useTriggerCrawl } from "@/hooks/useTriggerCrawl";
import { useTranslation } from "@/i18n/LocaleProvider";
import { PLATFORMS_WITH_TOKEN_REFRESH, QUERY_KEYS } from "@/lib/constants";
import { platformLabel } from "@/lib/platform";

/*** Đổi số giây còn lại thành chuỗi ngắn kiểu "2h 15m" hoặc "37m". ***/
function formatTtl(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes}m`;
  }
  return `${minutes}m`;
}

export default function PlatformActions({ platform }: { platform: string }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const hasTokenRefresh = (PLATFORMS_WITH_TOKEN_REFRESH as readonly string[]).includes(platform);
  const isTiktok = platform === "tiktok";
  const { importCookies, restoreSession, stopCrawl } = useTriggerCrawl(platform);
  const { data: jobStatus } = useJobStatus(platform);
  const { data: tokenStatus, isLoading: tokenLoading } = useTokenStatus(platform, hasTokenRefresh);

  const stream = useRefreshTokenStream(platform, hasTokenRefresh);
  const isRefreshing = stream.status === "running";
  const canCancelRefresh = jobStatus?.running && jobStatus.type === "refresh_token";

  const { data: accounts } = useAccounts();
  const { totpCode } = useAccountMutations();

  // Khôi phục/nạp phiên chỉ cho chọn tài khoản mà pool còn dùng được.
  const platformAccounts = (accounts ?? []).filter((a) => a.platform === platform && a.enabled);
  const [importAccountId, setImportAccountId] = useState<number | undefined>(undefined);
  const [cookiesText, setCookiesText] = useState("");
  // Stream refresh chỉ báo lần chạy cuối của nền tảng, không nói là của tài
  // khoản nào - nên nhớ ở đây để đổi tài khoản không còn hiện "refresh failed"
  // của tài khoản khác. "any" = kết quả đã có từ lúc mở trang (chưa biết tài
  // khoản): giữ hiện cho tới khi người dùng đổi ô chọn.
  const [resultFor, setResultFor] = useState<number | "any">("any");
  /*** Đổi tài khoản đang chọn; kết quả cũ của tài khoản khác thì bỏ đi. ***/
  function selectAccount(id: number | undefined) {
    if (resultFor === "any") {
      setResultFor(importAccountId ?? -1);
    }
    setImportAccountId(id);
  }

  /*** Giữ tài khoản đang chọn nếu còn dùng được, nếu thiếu thì chọn tài khoản cần khôi phục hoặc tài khoản đầu tiên. ***/
  if (!platformAccounts.some((account) => account.id === importAccountId)) {
    const expired = tokenStatus?.account;
    const matching = expired
      ? platformAccounts.find((account) => account.account_id === expired || account.email === expired)
      : undefined;
    const fallbackId = (matching ?? platformAccounts[0])?.id;
    if (fallbackId !== importAccountId) {
      setImportAccountId(fallbackId);
    }
  }

  // After a refresh finishes, re-check token + accounts (TikTok identity
  // lands in platform_accounts, not Redis session_cache).
  useEffect(() => {
    if (stream.status !== "success" && stream.status !== "failed") {
      return;
    }
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.tokenStatus(platform) });
    void queryClient.invalidateQueries({ queryKey: QUERY_KEYS.settingsAccounts });
  }, [stream.status, platform, queryClient]);

  const runStatus = resultFor === "any" || resultFor === importAccountId ? stream.status : "idle";
  const tokenValid = Boolean(tokenStatus?.valid);
  const needsRepair = !tokenLoading && tokenStatus != null && !tokenValid;

  const accountLabel = tokenStatus?.account
    ? t("accountLabel", { account: tokenStatus.account })
    : undefined;
  // Khi đang refresh, hiện tên tài khoản mà JOB đó nhắm tới (theo job status),
  // không phải phiên đang hoạt động của nền tảng - hai thứ này khác nhau khi
  // khôi phục một tài khoản khác, và nhãn cũ đọc như "vẫn giữ phiên cũ".
  const refreshingAccount = (canCancelRefresh && jobStatus?.account) || tokenStatus?.account;
  const refreshingLabel = refreshingAccount ? t("accountLabel", { account: refreshingAccount }) : undefined;
  /**
   * Nhãn "phiên của tài khoản X, còn hạn Y": với TikTok không có mốc hết hạn
   * (phiên dựa trên cookie) nên chỉ hiện tên tài khoản.
   */
  function validAccountLabel(): string | undefined {
    if (tokenStatus?.account == null) {
      return undefined;
    }
    const account = t("accountLabel", { account: tokenStatus.account });
    if (isTiktok || tokenStatus.expires_in_seconds == null) {
      return account;
    }
    return `${account}${t("expiresIn", { ttl: formatTtl(tokenStatus.expires_in_seconds) })}`;
  }

  const validAccount = validAccountLabel();
  // Lần refresh lỗi chỉ đáng làm tiêu đề khi phiên thật sự hỏng: khi token đã
  // hợp lệ trở lại (vd consumer tự khởi tạo lại bằng tài khoản khác) thì giữ
  // lỗi cũ ở dòng phụ.
  const failedAt = stream.finishedAt
    ? ` (${new Date(stream.finishedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`
    : "";
  /**
   * Mô tả của ô phiên hợp lệ: kèm ghi chú lần refresh lỗi trước đó nếu có,
   * để lỗi cũ vẫn đọc được ở dòng phụ.
   */
  function validDescription(): ReactNode {
    if (runStatus !== "failed") {
      return validAccount;
    }
    return (
      <span>
        {validAccount}
        <span className="mt-1 block text-[11.5px] text-[var(--muted)]">
          {t("lastRefreshFailedNote", { at: failedAt })}
        </span>
      </span>
    );
  }

  // Chỉ một trạng thái — không bao giờ hiện "đã refresh" cạnh "cần token mới".
  let statusNode: ReactNode = null;
  if (tokenLoading && !tokenStatus) {
    statusNode = <div className="skel-block h-12 w-full rounded-xl" />;
  } else if (isRefreshing) {
    statusNode = (
      <Alert
        type="info"
        showIcon
        icon={<LoadingOutlined spin />}
        className="!mb-0"
        title={t("refreshingEllipsis")}
        description={refreshingLabel}
        action={
          canCancelRefresh ? (
            <Button size="small" danger icon={<StopOutlined />} onClick={() => stopCrawl.mutate()}>
              {t("cancelRefreshToken")}
            </Button>
          ) : undefined
        }
      />
    );
  } else if (runStatus === "failed" && !tokenValid) {
    statusNode = (
      <Alert
        type="error"
        showIcon
        icon={<CloseCircleOutlined />}
        className="crawl-alert-error !mb-0"
        title={t("refreshFailed")}
        description={t("sessionRefreshFailedHint")}
      />
    );
  } else if (runStatus === "success" && needsRepair) {
    statusNode = (
      <Alert
        type="warning"
        showIcon
        icon={<WarningOutlined />}
        className="crawl-alert-warning !mb-0"
        title={t("sessionRefreshStillInvalid", { platform: platformLabel(platform) })}
        description={
          accountLabel ? (
            <span>
              {accountLabel}
              <span className="mt-1 block">{t("sessionRefreshStillInvalidHint")}</span>
            </span>
          ) : (
            t("sessionRefreshStillInvalidHint")
          )
        }
      />
    );
  } else if (needsRepair) {
    statusNode = (
      <Alert
        type="error"
        showIcon
        className="crawl-alert-error !mb-0"
        title={t(isTiktok ? "sessionExpiredTikTok" : "sessionExpired", { platform: platformLabel(platform) })}
        description={accountLabel}
      />
    );
  } else if (tokenValid) {
    statusNode = (
      <Alert
        type="success"
        showIcon
        icon={<CheckCircleOutlined />}
        className="!mb-0"
        title={t(isTiktok ? "sessionValidTikTok" : "sessionValid", { platform: platformLabel(platform) })}
        description={validDescription()}
      />
    );
  }

  /*** Khôi phục phiên đã lưu cho tài khoản đang chọn. ***/
  function restoreSelectedSession() {
    if (importAccountId === undefined) {
      return;
    }
    setResultFor(importAccountId);
    restoreSession.mutate(importAccountId);
  }

  /*** Xin mã 2FA hiện tại của tài khoản đang chọn. ***/
  function requestTotpCode() {
    if (importAccountId === undefined) {
      return;
    }
    totpCode.mutate(importAccountId, {
      onError: () => message.error(t("toastTotpCodeFailed")),
    });
  }

  /*** Nạp cookie người dùng vừa dán cho tài khoản đang chọn. ***/
  function importTypedCookies() {
    if (importAccountId === undefined) {
      return;
    }
    setResultFor(importAccountId);
    importCookies.mutate(
      {
        accountId: importAccountId,
        cookies: cookiesText.trim(),
      },
      { onSuccess: () => setCookiesText("") },
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className={`grid items-stretch gap-4 ${hasTokenRefresh ? "lg:grid-cols-2" : ""}`}>
        <div className="flex flex-col gap-4">
          <DashboardCard
            className="h-full"
            title={<CardHeading icon={<PlayCircleOutlined />} title={t("runACrawl")} />}
          >
            <CrawlTriggerForm platform={platform} />
          </DashboardCard>
        </div>

        {hasTokenRefresh && (
          <DashboardCard className="h-full" title={<CardHeading icon={<KeyOutlined />} title={t("token")} />}>
            <div className="flex min-h-0 flex-1 flex-col gap-4">
              {statusNode}

              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold tracking-wide text-[var(--muted)]">
                  {t("importCookiesAccountPlaceholder")}
                </span>
                <Select
                  className="w-full"
                  size="large"
                  placeholder={t("importCookiesAccountPlaceholder")}
                  value={importAccountId}
                  onChange={selectAccount}
                  notFoundContent={t("noEnabledAccountsForPlatform")}
                  options={platformAccounts.map((a) => ({
                    value: a.id,
                    label: a.email ? `${a.account_id} (${a.email})` : a.account_id,
                  }))}
                />
              </div>

              <div className="inset-panel flex flex-col gap-3 p-4">
                <div>
                  <div className="text-[13px] font-semibold uppercase tracking-wide text-[var(--accent)]">
                    1 · {t("restoreSavedSessionAction")}
                  </div>
                  <p className="mt-1 mb-0 text-sm leading-relaxed text-[var(--muted)]">
                    {t(isTiktok ? "restoreSavedSessionDescTikTok" : "restoreSavedSessionDesc")}
                  </p>
                </div>
                <Button
                  type="primary"
                  size="large"
                  icon={<ReloadOutlined />}
                  disabled={importAccountId === undefined || isRefreshing}
                  loading={restoreSession.isPending}
                  onClick={restoreSelectedSession}
                >
                  {t("restoreSavedSessionAction")}
                </Button>
              </div>

              <div className="flex flex-col gap-3 rounded-xl border border-dashed border-[var(--line)] p-4">
                <div>
                  <div className="text-[13px] font-semibold uppercase tracking-wide text-[var(--muted)]">
                    2 · {t("importCookiesTitle")}
                  </div>
                  <p className="mt-1 mb-0 text-sm leading-relaxed text-[var(--muted)]">
                    {t(isTiktok ? "importCookiesDescTikTok" : "importCookiesDesc")}
                  </p>
                </div>
                {!isTiktok && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      icon={<KeyOutlined />}
                      disabled={importAccountId === undefined}
                      loading={totpCode.isPending}
                      onClick={requestTotpCode}
                    >
                      {t("get2faCodeAction")}
                    </Button>
                    {totpCode.data && (
                      <span className="rounded-lg bg-[var(--paper-deep)] px-2.5 py-1 font-mono text-sm tabular-nums">
                        {totpCode.data.code} · {t("totpCodeExpiresIn", { n: totpCode.data.expires_in_seconds })}
                      </span>
                    )}
                  </div>
                )}
                <Input.TextArea
                  rows={4}
                  className="font-mono text-xs"
                  placeholder={t(isTiktok ? "importCookiesPlaceholderTikTok" : "importCookiesPlaceholder")}
                  value={cookiesText}
                  onChange={(e) => setCookiesText(e.target.value)}
                />
                <Button
                  icon={<ImportOutlined />}
                  disabled={importAccountId === undefined || !cookiesText.trim() || isRefreshing}
                  loading={importCookies.isPending}
                  onClick={importTypedCookies}
                >
                  {t("importCookiesAction")}
                </Button>
              </div>
            </div>
          </DashboardCard>
        )}
      </div>
      {platform === "facebook" && <SourcePagesCard />}
    </div>
  );
}
