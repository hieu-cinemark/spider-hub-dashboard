"use client";

import { CloudServerOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import TableActions, { type TableAction } from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { usePagedList } from "@/hooks/usePagedList";
import { useDeleteProxyProvider, useProxyProviders, useSetProxyProvider } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatRelativeTime } from "@/lib/format";
import type { ProxyProvider, ProxyProviderInput } from "@/lib/types";
import ProxyProviderFormModal from "./ProxyProviderFormModal";

/*** Nhãn cho biết khoá API đã được lưu trong cơ sở dữ liệu hay chưa. ***/
function TokenTag({ provider }: { provider: ProxyProvider }) {
  const { t } = useTranslation();
  if (!provider.token_set) {
    return <StatusBadge tone="warning">{t("proxyProviderTokenMissing")}</StatusBadge>;
  }
  return <StatusBadge tone="ok">{t("proxyProviderTokenInDb")}</StatusBadge>;
}

/*** Lần dùng gần nhất: thời điểm tương đối + kết quả, hoặc "chưa dùng". ***/
function UsageCell({ provider }: { provider: ProxyProvider }) {
  const { t } = useTranslation();
  if (!provider.last_used_at) {
    return <span className="cell-meta">{t("proxyProviderNeverUsed")}</span>;
  }

  const succeeded = Boolean(provider.last_status?.startsWith("ok"));
  if (succeeded) {
    return (
      <div className="flex min-w-0 flex-col items-start gap-0.5">
        <span className="cell-meta tabular-nums">{formatRelativeTime(provider.last_used_at, t)}</span>
        <StatusBadge tone="ok" />
      </div>
    );
  }

  return (
    <div className="flex min-w-0 flex-col items-start gap-0.5">
      <span className="cell-meta tabular-nums">{formatRelativeTime(provider.last_used_at, t)}</span>
      <StatusBadge tone="danger" title={provider.last_status ?? undefined}>
        {provider.last_status ?? t("proxyProviderNeverUsed")}
      </StatusBadge>
    </div>
  );
}

export default function ProxyProvidersCard() {
  const { t } = useTranslation();
  const { data: providers, isLoading, error, refetch } = useProxyProviders();
  const setProvider = useSetProxyProvider();
  const deleteProvider = useDeleteProxyProvider();
  const [editing, setEditing] = useState<ProxyProvider | null>(null);
  const [adding, setAdding] = useState(false);

  const rows = providers ?? [];
  const paging = usePagedList(rows).paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Lưu một nhà cung cấp proxy rồi đóng form khi thành công. ***/
  function submit(key: string, input: ProxyProviderInput) {
    setProvider.mutate(
      { key, input },
      {
        onSuccess: () => {
          setEditing(null);
          setAdding(false);
        },
      },
    );
  }

  const rowActions = (record: ProxyProvider): TableAction[] => [
    {
      key: "edit",
      label: t("edit"),
      icon: <EditOutlined />,
      onClick: () => setEditing(record),
    },
    {
      key: "delete",
      label: t("remove"),
      icon: <DeleteOutlined />,
      danger: true,
      confirm: {
        title: t("proxyProviderDeleteConfirm"),
        onConfirm: () => deleteProvider.mutate(record.key),
      },
    },
  ];

  const rowActionsNode = (record: ProxyProvider) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("proxyProviderKey"),
      dataIndex: "key",
      width: 200,
      mobilePrimary: true,
      render: (key: string) => (
        <code className="truncate-1 font-mono text-[12.5px] text-[var(--ink)]" title={key}>
          {key}
        </code>
      ),
    },
    {
      title: t("proxyProviderApiUrl"),
      dataIndex: "api_url",
      render: (value: string) =>
        value ? (
          <span className="cell-secondary block truncate-1" title={value}>
            {value}
          </span>
        ) : (
          <span className="cell-meta">—</span>
        ),
    },
    {
      title: t("proxyProviderProxies"),
      key: "proxy_count",
      width: 120,
      align: "right" as const,
      render: (_: unknown, record: ProxyProvider) => (
        <span className="font-mono tabular-nums text-[var(--ink)]">{record.proxy_count ?? 0}</span>
      ),
    },
    {
      title: t("proxyProviderToken"),
      key: "token",
      width: 200,
      render: (_: unknown, record: ProxyProvider) => <TokenTag provider={record} />,
    },
    {
      title: t("columnLastTriggered"),
      key: "last_used_at",
      width: 200,
      render: (_: unknown, record: ProxyProvider) => <UsageCell provider={record} />,
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, record: ProxyProvider) => rowActionsNode(record),
    },
  ];

  const emptyText = <span className="cell-meta">{rows.length ? t("noMatchingLines") : t("proxyProvidersEmpty")}</span>;

  return (
    <DashboardCard
      title={
        <CardHeading icon={<CloudServerOutlined />} title={t("proxyProvidersTitle")} desc={t("proxyProvidersDesc")} />
      }
      extra={
        <Button icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          {t("addProxyProvider")}
        </Button>
      }
    >
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : (
        <DataTable<ProxyProvider>
          loading={isLoading}
          rowKey="key"
          dataSource={rows}
          pagination={paging}
          locale={{ emptyText }}
          mobile={{ title: (record) => rowActionsNode(record), empty: emptyText }}
          columns={columns}
        />
      )}

      <ProxyProviderFormModal
        open={adding || Boolean(editing)}
        provider={editing}
        loading={setProvider.isPending}
        onCancel={() => {
          setEditing(null);
          setAdding(false);
        }}
        onSubmit={submit}
      />
    </DashboardCard>
  );
}
