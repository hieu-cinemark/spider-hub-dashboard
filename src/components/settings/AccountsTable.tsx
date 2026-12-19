"use client";

import {
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  HeartOutlined,
  InfoCircleOutlined,
  KeyOutlined,
  LockOutlined,
  PlusOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { App, Button, Input, Modal, Select, Switch, Tooltip } from "antd";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { TableRowsSkeleton } from "@/components/PageSkeleton";
import PlatformBadge from "@/components/PlatformBadge";
import TableActions, { type TableAction } from "@/components/TableActions";
import CopyButton from "@/components/ui/CopyButton";
import DataTable from "@/components/ui/DataTable";
import { ErrorState, LoadingState } from "@/components/ui/EmptyState";
import StatusBadge, { toneFromTagColor } from "@/components/ui/StatusBadge";
import AccountDetailDrawer from "@/components/settings/AccountDetailDrawer";
import PoolChip, { findPool } from "@/components/settings/PoolChip";
import NurtureJobBanner from "@/components/settings/NurtureJobBanner";
import PlatformFilter, { ALL_PLATFORM_QUERY } from "@/components/PlatformFilter";
import { usePagedList } from "@/hooks/usePagedList";
import { useQueryRecord } from "@/hooks/useQueryParam";
import { useAccountMutations, useAccounts, usePools } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { TRIGGERABLE_PLATFORMS } from "@/lib/constants";
import { api } from "@/lib/api";
import { poolStatusInfo } from "@/lib/poolStatus";
import { checkStatusLabelKey, checkStatusTagColor } from "@/lib/accountHealth";
import { formatRelativeTime } from "@/lib/format";
import type { Account, AccountInput } from "@/lib/types";
import { formatVnDateTime } from "@/lib/vnTime";

// Thông tin đăng nhập được cache theo từng tài khoản, để đóng modal của tài
// khoản này không thể để lại bí mật của tài khoản khác, và để xoá được cache
// theo đúng khoá khi đóng modal hoặc đăng xuất.
const credentialsQueryKey = (accountId: number) => ["settings", "account-credentials", accountId] as const;

/*** Một dòng nhãn + giá trị đã che, có nút hiện/ẩn cho giá trị dài như cookie. ***/
function MaskedRow({ label, value }: { label: string; value: string }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="py-1.5">
      <div className="mb-0.5 flex items-center justify-between gap-2">
        <span className="micro-label">{label}</span>
        {value ? (
          // Nhãn của nút chính là tên trường: "hiện/ẩn Cookie" đọc được ngay
          // cả khi có nhiều dòng trong cùng một modal.
          <Tooltip title={label}>
            <Button
              type="text"
              size="small"
              aria-label={label}
              aria-pressed={visible}
              icon={visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
              onClick={() => setVisible((current) => !current)}
            />
          </Tooltip>
        ) : null}
      </div>
      {value ? (
        <div className="font-mono text-xs leading-relaxed break-all text-[var(--ink)]">
          {visible ? value : "•".repeat(Math.min(value.length, 24))}
        </div>
      ) : (
        <span className="cell-meta">—</span>
      )}
    </div>
  );
}

/**
 * Modal hiển thị thông tin đăng nhập của một tài khoản.
 *
 * Dùng Modal chứ không phải Popover: một Popover mở bằng click trong bảng
 * dày (80+ dòng) có thể để hai popover của hai dòng cùng mở và chồng lên
 * nhau, trông như lỗi giao diện. Modal là singleton theo cấu trúc.
 *
 * Bí mật không nằm trong danh sách tài khoản (cinemark-api che đi) - chỉ
 * được tải khi modal mở và bị xoá khỏi cache ngay khi đóng.
 */
function CredentialsModal({ account, isTikTok }: { account: Account; isTikTok: boolean }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();

  /*** Đóng modal và xoá bí mật khỏi cache ngay, không chờ bộ thu gom. ***/
  function close() {
    queryClient.removeQueries({ queryKey: credentialsQueryKey(account.id) });
    setOpen(false);
  }

  return (
    <>
      <Tooltip title={t("viewCredentialsAction")}>
        <Button
          size="small"
          icon={<LockOutlined />}
          aria-label={t("viewCredentialsAction")}
          onClick={() => setOpen(true)}
        />
      </Tooltip>
      <Modal
        open={open}
        onCancel={close}
        footer={null}
        title={t("columnCredentials")}
        width={440}
        centered
        destroyOnHidden
      >
        {open ? <CredentialsPanel account={account} isTikTok={isTikTok} /> : null}
      </Modal>
    </>
  );
}

/**
 * Nội dung modal thông tin đăng nhập.
 *
 * Query chỉ sống khi panel này được mount: đặt `useQuery` ở component ngoài
 * (như trước đây) sẽ giữ observer trong mọi dòng bảng kể cả khi modal đã
 * đóng - `enabled: false` chỉ dừng việc gọi mạng, không giải phóng cache.
 */
function CredentialsPanel({ account, isTikTok }: { account: Account; isTikTok: boolean }) {
  const { t } = useTranslation();
  const { data: creds, isLoading, error } = useQuery({
    queryKey: credentialsQueryKey(account.id),
    queryFn: ({ signal }) => api.accountCredentials(account.id, signal),
    gcTime: 0,
    staleTime: 0,
    retry: false,
  });

  if (error) {
    return <ErrorState message={t("credentialsLoadFailed")} />;
  }
  if (isLoading || !creds) {
    return <LoadingState rows={3} height={30} />;
  }

  return (
    <div className="flex flex-col gap-1">
      {isTikTok ? null : (
        <>
          <MaskedRow label={t("columnPassword")} value={creds.password} />
          <MaskedRow label={t("column2fa")} value={creds.totp_secret} />
          <MaskedRow label={t("columnEmailPassword")} value={creds.email_password} />
        </>
      )}
      <MaskedRow label={t("columnCookie")} value={creds.cookie} />
      <MaskedRow label={isTikTok ? t("odinId") : t("tokenReserved")} value={creds.token} />
    </div>
  );
}

/*** Nhãn trạng thái của tài khoản trong pool, kèm ghi chú AI nếu có. ***/
function AccountPoolTag({ account }: { account: Account }) {
  const { t } = useTranslation();
  const info = poolStatusInfo("account", account.pool_status, account.cooldown_until, account.enabled);
  const tag = <StatusBadge tone={toneFromTagColor(info.tagColor)}>{t(info.labelKey)}</StatusBadge>;

  if (info.labelKey === "poolStatusCooldown" && account.cooldown_until) {
    const until = formatVnDateTime(account.cooldown_until);
    return <Tooltip title={t("cooldownUntilTooltip", { time: until })}>{tag}</Tooltip>;
  }
  if (!account.last_check_note) {
    return tag;
  }

  // Chẩn đoán của AI từ lần bị tắt cứng gần nhất - icon báo "còn chữ để đọc
  // khi hover", điều mà một nhãn màu trơn không nói được.
  return (
    <Tooltip title={account.last_check_note}>
      <span className="inline-flex items-center gap-1">
        {tag}
        <InfoCircleOutlined className="text-[var(--muted)]" aria-hidden />
      </span>
    </Tooltip>
  );
}

const ACCOUNTS_QUERY = { platform: ALL_PLATFORM_QUERY, q: "", status: "all", pool: "all" };

// Ba modal này nặng (form cookie, import bằng AI, nuôi tài khoản) và chỉ mở
// khi người dùng bấm - nạp động để trang Settings mở ra không phải tải cả ba.
const AccountFormModal = dynamic(() => import("@/components/settings/AccountFormModal"), { ssr: false });
const ImportWithAiModal = dynamic(() => import("@/components/settings/ImportWithAiModal"), { ssr: false });
const NurtureAccountsModal = dynamic(() => import("@/components/settings/NurtureAccountsModal"), { ssr: false });

type AccountStatusFilter = "all" | "active" | "disabled" | "checkpoint" | "cooldown" | "dead";

/*** Lọc một tài khoản theo trạng thái sức khoẻ đang chọn. ***/
function matchesAccountStatus(account: Account, status: AccountStatusFilter): boolean {
  if (status === "all") {
    return true;
  }
  const cooling = account.cooldown_until != null && new Date(account.cooldown_until).getTime() > Date.now();
  if (status === "disabled") {
    return !account.enabled;
  }
  if (status === "checkpoint") {
    return account.pool_status === "checkpoint";
  }
  if (status === "cooldown") {
    return account.enabled && cooling;
  }
  if (status === "dead") {
    return account.last_check_status === "dead";
  }
  if (status === "active") {
    return account.enabled && account.pool_status !== "checkpoint" && !cooling;
  }
  return true;
}

export default function AccountsTable() {
  const { t } = useTranslation();
  const { modal } = App.useApp();
  const { data: accounts, isLoading, error, refetch } = useAccounts();
  const { data: pools } = usePools();
  const { create, update, remove, check, nurture, setEnabled, bulkRemove } = useAccountMutations();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [query, setQuery] = useQueryRecord(ACCOUNTS_QUERY);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [detail, setDetail] = useState<Account | null>(null);

  const search = query.q;
  const platformFilter = query.platform === ALL_PLATFORM_QUERY ? null : query.platform;
  const statusFilter = (["all", "active", "disabled", "checkpoint", "cooldown", "dead"] as const).includes(
    query.status as AccountStatusFilter,
  )
    ? (query.status as AccountStatusFilter)
    : "all";

  // "all" = mọi pool, "none" = chưa có pool, còn lại là id của một pool.
  const poolFilter = query.pool;
  const accountsWithoutPool = useMemo(() => {
    let count = 0;
    for (const account of accounts ?? []) {
      if (account.pool_id === null || account.pool_id === undefined) {
        count += 1;
      }
    }
    return count;
  }, [accounts]);

  const platformCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const account of accounts ?? []) {
      if (!matchesAccountStatus(account, statusFilter)) {
        continue;
      }
      counts[account.platform] = (counts[account.platform] ?? 0) + 1;
    }
    return counts;
  }, [accounts, statusFilter]);

  const filteredAccounts = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (accounts ?? []).filter((account) => {
      if (platformFilter && account.platform !== platformFilter) {
        return false;
      }
      if (!matchesAccountStatus(account, statusFilter)) {
        return false;
      }
      if (poolFilter === "none" && account.pool_id !== null && account.pool_id !== undefined) {
        return false;
      }
      if (poolFilter !== "all" && poolFilter !== "none" && String(account.pool_id) !== poolFilter) {
        return false;
      }
      if (!needle) {
        return true;
      }
      return (
        account.account_id.toLowerCase().includes(needle) ||
        (account.email ?? "").toLowerCase().includes(needle) ||
        account.platform.toLowerCase().includes(needle)
      );
    });
  }, [accounts, search, platformFilter, statusFilter, poolFilter]);

  // Chỉ liệt kê pool của nền tảng đang lọc (hoặc tất cả khi chưa lọc).
  const poolFilterOptions = [
    { value: "all", label: t("poolFilterAll") },
    { value: "none", label: t("poolFilterNone") },
  ];
  for (const pool of pools ?? []) {
    if (platformFilter && pool.platform !== platformFilter) {
      continue;
    }
    poolFilterOptions.push({ value: String(pool.id), label: pool.name });
  }
  const unknownPoolSelected = poolFilter !== "all" && poolFilter !== "none" && !findPool(pools, poolFilter);
  if (unknownPoolSelected) {
    poolFilterOptions.push({ value: poolFilter, label: poolFilter });
  }

  const accountsPaging = usePagedList(filteredAccounts, `${search}|${platformFilter ?? ""}|${statusFilter}|${poolFilter}`);
  const paging = accountsPaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Mở form thêm tài khoản mới. ***/
  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  /*** Mở form sửa một tài khoản có sẵn. ***/
  function openEdit(account: Account) {
    setEditing(account);
    setModalOpen(true);
  }

  /*** Lưu form: tạo mới hay cập nhật tuỳ đang sửa tài khoản nào. ***/
  function handleSubmit(input: AccountInput) {
    const mutation = editing
      ? update.mutateAsync({ id: editing.id, input })
      : create.mutateAsync(input);
    mutation.then(() => setModalOpen(false));
  }

  /*** Hỏi xác nhận rồi xoá các tài khoản đang chọn. ***/
  function confirmBulkRemove() {
    modal.confirm({
      title: t("bulkRemoveConfirm", { n: selectedIds.length }),
      okText: t("bulkRemoveAction"),
      okButtonProps: { danger: true },
      onOk: () => bulkRemove.mutate(selectedIds.map(Number), { onSuccess: () => setSelectedIds([]) }),
    });
  }

  /*** Bật/tắt tài khoản; bật lại tài khoản checkpoint thì hỏi trước. ***/
  function toggleEnabled(record: Account, enabled: boolean) {
    // Bật lại tài khoản đang checkpoint cũng gỡ trạng thái đó (backend) - chỉ
    // nên làm khi đã gỡ checkpoint bằng trình duyệt thật, nên hỏi lại trước.
    if (enabled && record.pool_status === "checkpoint") {
      modal.confirm({
        title: t("enableCheckpointAccountConfirm"),
        content: t("enableCheckpointAccountHint"),
        okText: t("enableAccountAction"),
        onOk: () => setEnabled.mutate({ id: record.id, enabled }),
      });
      return;
    }
    setEnabled.mutate({ id: record.id, enabled });
  }

  // Hành động của một dòng, tất cả đi qua TableActions để cùng một kiểu hiển
  // thị: công tắc bật/tắt luôn hiện ngoài, các hành động còn lại vào dropdown,
  // hành động phá huỷ nằm cuối và tô đỏ.
  const rowActions = (record: Account): TableAction[] => {
    const toggleLabel = t(record.enabled ? "disableAccountAction" : "enableAccountAction");
    return [
      {
        key: "enabled",
        label: toggleLabel,
        element: (
          <Switch
            size="small"
            checked={record.enabled}
            aria-label={toggleLabel}
            loading={setEnabled.isPending && setEnabled.variables?.id === record.id}
            onChange={(checked) => toggleEnabled(record, checked)}
          />
        ),
      },
      {
        key: "check",
        label: t("checkAccountAction"),
        icon: <SafetyCertificateOutlined />,
        disabled: check.isPending && check.variables === record.id,
        onClick: () => check.mutate(record.id),
      },
      {
        key: "details",
        label: t("viewDetails"),
        icon: <InfoCircleOutlined />,
        onClick: () => setDetail(record),
      },
      {
        key: "edit",
        label: t("edit"),
        icon: <EditOutlined />,
        onClick: () => openEdit(record),
      },
      ...(record.platform === "threads"
        ? [
            {
              key: "nurture",
              label: t("nurtureThisAccount"),
              icon: <HeartOutlined />,
              onClick: () => nurture.mutate({ account_id: record.id }),
            },
          ]
        : []),
      {
        key: "delete",
        label: t("remove"),
        icon: <DeleteOutlined />,
        danger: true,
        confirm: {
          title: t("removeAccountConfirm"),
          onConfirm: () => remove.mutate(record.id),
        },
      },
    ];
  };

  const rowActionsNode = (record: Account) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("columnAccountId"),
      key: "account",
      mobilePrimary: true,
      width: 260,
      render: (_: unknown, record: Account) => (
        <div className="flex max-w-[240px] min-w-0 items-center gap-2.5">
          <PlatformBadge platform={record.platform} size={22} showLabel={false} />
          <div className="min-w-0">
            <div className="flex min-w-0 items-center gap-1.5">
              <Tooltip title={record.account_id}>
                <span className="truncate-1 font-mono text-[13px] font-medium text-[var(--ink)]">
                  {record.account_id}
                </span>
              </Tooltip>
              <CopyButton value={record.account_id} />
            </div>
            <div className="cell-meta truncate-1" title={record.email || undefined}>
              {record.email || "—"}
            </div>
          </div>
        </div>
      ),
    },
    {
      title: t("columnPoolStatus"),
      key: "health",
      width: 150,
      render: (_: unknown, record: Account) => <AccountPoolTag account={record} />,
    },
    {
      title: t("columnPool"),
      key: "pool",
      width: 200,
      render: (_: unknown, record: Account) => <PoolChip poolId={record.pool_id} pools={pools} />,
    },
    {
      title: t("columnSession"),
      key: "session",
      width: 160,
      render: (_: unknown, record: Account) => (
        <Tooltip
          title={
            record.last_checked_at
              ? t("sessionCheckedAt", { time: formatVnDateTime(record.last_checked_at) })
              : undefined
          }
        >
          <div className="flex min-w-0 flex-col items-start gap-0.5">
            <StatusBadge tone={toneFromTagColor(checkStatusTagColor(record.last_check_status))}>
              {t(checkStatusLabelKey(record.last_check_status))}
            </StatusBadge>
            {record.last_checked_at && record.last_check_status ? (
              <span className="cell-meta tabular-nums">{formatRelativeTime(record.last_checked_at, t)}</span>
            ) : null}
          </div>
        </Tooltip>
      ),
    },
    {
      title: t("columnCredentials"),
      key: "credentials",
      width: 96,
      align: "center" as const,
      mobileHidden: true,
      render: (_: unknown, record: Account) => (
        <CredentialsModal account={record} isTikTok={record.platform === "tiktok"} />
      ),
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, record: Account) => rowActionsNode(record),
    },
  ];

  // Trạng thái của phần thân bảng: lỗi mạng, lần tải đầu, rồi mới tới dữ liệu.
  const tableBody = error ? (
    <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
  ) : isLoading && !accounts ? (
    <TableRowsSkeleton rows={8} />
  ) : (
    <DataTable<Account>
      rowKey={(record) => String(record.id)}
      dataSource={filteredAccounts}
      pagination={paging}
      loading={isLoading}
      rowSelection={{
        selectedRowKeys: selectedIds,
        onChange: (keys) => setSelectedIds(keys.map(String)),
      }}
      locale={{
        emptyText: (
          <span className="cell-meta">
            {accounts?.length ? t("noMatchingLines") : t("accountsEmpty")}
          </span>
        ),
      }}
      mobile={{
        title: (record) => rowActionsNode(record),
        empty: (
          <span className="cell-meta">
            {accounts?.length ? t("noMatchingLines") : t("accountsEmpty")}
          </span>
        ),
      }}
      columns={columns}
    />
  );

  return (
    <DashboardCard
      title={<CardHeading icon={<KeyOutlined />} title={t("authCredentialsTitle")} desc={t("authCredentialsDesc")} />}
      extra={
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          {!platformFilter || platformFilter === "threads" ? (
            <NurtureAccountsModal
              loading={nurture.isPending && nurture.variables?.account_id == null}
              onSubmit={(input) => nurture.mutateAsync(input)}
            />
          ) : null}
          <ImportWithAiModal defaultTarget="accounts" />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            {t("addAccount")}
          </Button>
        </div>
      }
    >
      {accountsWithoutPool > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <StatusBadge tone="warning" icon={<WarningOutlined />}>
            {t("accountsNoPoolCount", { n: accountsWithoutPool })}
          </StatusBadge>
          <Button size="small" type="link" onClick={() => setQuery({ pool: "none" })}>
            {t("poolShowAccountsWithout")}
          </Button>
        </div>
      ) : null}
      <NurtureJobBanner />
      <div className="filter-bar mb-4">
        <Input
          allowClear
          prefix={<SearchOutlined className="text-[var(--muted)]" />}
          placeholder={t("searchAccountsPlaceholder")}
          aria-label={t("searchAccountsPlaceholder")}
          value={search}
          onChange={(event) => setQuery({ q: event.target.value })}
          className="min-w-[180px] flex-1"
          style={{ maxWidth: 320 }}
        />
        <Select
          value={statusFilter}
          onChange={(next: AccountStatusFilter) => setQuery({ status: next })}
          style={{ minWidth: 168 }}
          options={[
            { value: "all", label: t("accountFilterAllStatuses") },
            { value: "active", label: t("accountFilterActive") },
            { value: "disabled", label: t("accountFilterDisabled") },
            { value: "checkpoint", label: t("accountFilterCheckpoint") },
            { value: "cooldown", label: t("accountFilterCooldown") },
            { value: "dead", label: t("checkStatusDead") },
          ]}
          aria-label={t("accountFilterStatus")}
        />
        <Select
          value={poolFilter}
          onChange={(next: string) => setQuery({ pool: next })}
          style={{ minWidth: 168 }}
          showSearch={{ optionFilterProp: "label" }}
          options={poolFilterOptions}
          aria-label={t("poolFilterLabel")}
        />
        <PlatformFilter
          value={query.platform}
          platforms={TRIGGERABLE_PLATFORMS}
          counts={platformCounts}
          onChange={(next) => setQuery({ platform: next })}
        />
      </div>
      {selectedIds.length > 0 ? (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-[10px] border border-[var(--line)] bg-[var(--paper-deep)] px-3 py-2">
          <span className="micro-label text-[var(--accent-deep)]">
            {t("selectedCountLabel", { n: selectedIds.length })}
          </span>
          {/* Không bật/tắt hàng loạt - dùng công tắc bật/tắt từng dòng. */}
          <Button size="small" danger loading={bulkRemove.isPending} onClick={confirmBulkRemove}>
            {t("bulkRemoveAction")}
          </Button>
        </div>
      ) : null}
      {tableBody}
      <AccountFormModal
        open={modalOpen}
        account={editing}
        loading={create.isPending || update.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
      <AccountDetailDrawer account={detail} onClose={() => setDetail(null)} />
    </DashboardCard>
  );
}
