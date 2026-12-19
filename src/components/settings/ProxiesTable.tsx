"use client";

import {
  DeleteOutlined,
  EditOutlined,
  EyeInvisibleOutlined,
  EyeOutlined,
  GlobalOutlined,
  InfoCircleOutlined,
  PlusOutlined,
} from "@ant-design/icons";
import { Button, Select, Switch, Tooltip } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { TableRowsSkeleton } from "@/components/PageSkeleton";
import PlatformBadge from "@/components/PlatformBadge";
import TableActions, { type TableAction } from "@/components/TableActions";
import CopyButton from "@/components/ui/CopyButton";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge, { toneFromTagColor } from "@/components/ui/StatusBadge";
import ImportWithAiModal from "@/components/settings/ImportWithAiModal";
import PoolChip from "@/components/settings/PoolChip";
import ProxyDetailDrawer from "@/components/settings/ProxyDetailDrawer";
import ProxyFormModal from "@/components/settings/ProxyFormModal";
import { usePagedList } from "@/hooks/usePagedList";
import { useProxies, useProxyMutations, usePools } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import { poolStatusInfo } from "@/lib/poolStatus";
import type { Proxy, ProxyInput, ProxyIpType } from "@/lib/types";
import { formatVnDateTime } from "@/lib/vnTime";

const IP_TYPE_INFO = {
  static: { labelKey: "ipTypeStatic", tone: "ok" as const },
  rotating: { labelKey: "ipTypeRotating", tone: "info" as const },
  unknown: { labelKey: "ipTypeUnknown", tone: "neutral" as const },
} as const satisfies Record<ProxyIpType, { labelKey: TranslationKey; tone: "ok" | "info" | "neutral" }>;

/*** Mật khẩu proxy đã che, có nút hiện/ẩn tại chỗ. ***/
function MaskedText({ value }: { value: string }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  if (!value) {
    return <span className="cell-meta">—</span>;
  }

  return (
    <span className="inline-flex items-center gap-1 font-mono text-xs">
      <span className="break-all">{visible ? value : "•".repeat(Math.min(value.length, 12))}</span>
      <Tooltip title={t("columnPassword")}>
        <Button
          type="text"
          size="small"
          aria-label={t("columnPassword")}
          aria-pressed={visible}
          icon={visible ? <EyeInvisibleOutlined /> : <EyeOutlined />}
          onClick={() => setVisible((current) => !current)}
        />
      </Tooltip>
    </span>
  );
}

/**
 * Rút gọn địa chỉ proxy thành host:port.
 *
 * Địa chỉ đầy đủ có thể chứa thông tin đăng nhập và query string dài. Bảng chỉ
 * hiện host:port; giá trị đầy đủ vẫn nằm trong tooltip của dòng, trong drawer
 * chi tiết và ở nút copy - không bao giờ bị mất âm thầm.
 */
function shortProxyLabel(url: string): string {
  try {
    const parsed = new URL(url.includes("://") ? url : `http://${url}`);
    return parsed.host;
  } catch {
    return url;
  }
}

/*** Nhãn trạng thái pool của proxy, kèm thời điểm hết cooldown nếu đang chờ. ***/
function ProxyPoolTag({ proxy }: { proxy: Proxy }) {
  const { t } = useTranslation();
  const info = poolStatusInfo("proxy", proxy.pool_status, proxy.cooldown_until, proxy.enabled);
  const tag = <StatusBadge tone={toneFromTagColor(info.tagColor)}>{t(info.labelKey)}</StatusBadge>;

  if (info.labelKey === "poolStatusCooldown" && proxy.cooldown_until) {
    const until = formatVnDateTime(proxy.cooldown_until);
    return <Tooltip title={t("cooldownUntilTooltip", { time: until })}>{tag}</Tooltip>;
  }
  return tag;
}

export default function ProxiesTable() {
  const { t } = useTranslation();
  const { data: proxies, isLoading, error, refetch } = useProxies();
  const { create, update, remove } = useProxyMutations();
  const { data: pools } = usePools();
  const [poolFilter, setPoolFilter] = useState("all");
  const filteredProxies = (proxies ?? []).filter((proxy) => {
    if (poolFilter === "all") {
      return true;
    }
    if (poolFilter === "none") {
      return proxy.pool_id === null || proxy.pool_id === undefined;
    }
    return String(proxy.pool_id) === poolFilter;
  });
  const poolFilterOptions = [
    { value: "all", label: t("poolFilterAll") },
    { value: "none", label: t("poolFilterNone") },
  ];
  for (const pool of pools ?? []) {
    poolFilterOptions.push({ value: String(pool.id), label: `${pool.name} (${pool.platform})` });
  }
  const proxyPaging = usePagedList(filteredProxies, poolFilter);
  const paging = proxyPaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Proxy | null>(null);
  const [detail, setDetail] = useState<Proxy | null>(null);

  /*** Mở form thêm proxy mới. ***/
  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  /*** Mở form sửa một proxy có sẵn. ***/
  function openEdit(proxy: Proxy) {
    setEditing(proxy);
    setModalOpen(true);
  }

  /*** Lưu form: tạo mới hay cập nhật tuỳ đang sửa proxy nào. ***/
  function handleSubmit(input: ProxyInput) {
    const mutation = editing
      ? update.mutateAsync({ id: editing.id, input })
      : create.mutateAsync(input);
    mutation.then(() => setModalOpen(false));
  }

  // Cùng một bộ hành động cho bảng trên máy tính và thẻ trên điện thoại - nếu
  // tách riêng, bản mobile rất dễ thiếu nút (bản cũ thiếu hẳn nút xoá).
  const rowActions = (record: Proxy): TableAction[] => [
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
    {
      key: "delete",
      label: t("remove"),
      icon: <DeleteOutlined />,
      danger: true,
      confirm: {
        title: t("removeProxyConfirm"),
        onConfirm: () => remove.mutate(record.id),
      },
    },
  ];

  const rowActionsNode = (record: Proxy) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("platform"),
      dataIndex: "platform",
      width: 96,
      mobileHidden: true,
      render: (platform: string) => (
        <PlatformBadge
          platform={platform}
          label={platform === "public" ? t("publicOnlyProxy") : undefined}
          size={22}
          showLabel={false}
        />
      ),
    },
    {
      title: t("columnProxy"),
      dataIndex: "proxy_url",
      width: 240,
      mobilePrimary: true,
      render: (value: string) => (
        <Tooltip title={<span className="font-mono break-all">{value}</span>} styles={{ root: { maxWidth: 420 } }}>
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <span className="truncate-1 font-mono text-xs">{shortProxyLabel(value)}</span>
            <CopyButton value={value} />
          </span>
        </Tooltip>
      ),
    },
    {
      title: t("columnIpType"),
      dataIndex: "ip_type",
      width: 110,
      render: (value: ProxyIpType) => {
        const info = IP_TYPE_INFO[value] ?? IP_TYPE_INFO.unknown;
        return <StatusBadge tone={info.tone}>{t(info.labelKey)}</StatusBadge>;
      },
    },
    {
      title: t("columnAuth"),
      key: "auth",
      width: 168,
      render: (_: unknown, record: Proxy) => (
        <div className="min-w-0 leading-tight">
          <div className="cell-secondary truncate-1" title={record.username || undefined}>
            {record.username || "—"}
          </div>
          <MaskedText value={record.password} />
        </div>
      ),
    },
    {
      title: t("columnPool"),
      key: "pool",
      width: 200,
      render: (_: unknown, record: Proxy) => (
        // Proxy dùng chung (public/all) không thuộc nền tảng nào nên không có pool.
        <PoolChip poolId={record.pool_id} pools={pools} warnWhenMissing={record.platform !== "public" && record.platform !== "all"} />
      ),
    },
    {
      title: t("columnPoolStatus"),
      key: "pool_status",
      width: 130,
      render: (_: unknown, record: Proxy) => <ProxyPoolTag proxy={record} />,
    },
    {
      title: t("proxyProviderSource"),
      key: "provider",
      width: 168,
      render: (_: unknown, record: Proxy) => {
        if (!record.provider_key) {
          return <span className="cell-meta">—</span>;
        }
        const full = record.provider_ref ? `${record.provider_key} · ${record.provider_ref}` : record.provider_key;
        return (
          <Tooltip title={full}>
            <div className="min-w-0 leading-tight">
              <div className="cell-secondary truncate-1">{record.provider_key}</div>
              {record.provider_ref ? (
                <div className="cell-meta truncate-1">{record.provider_ref}</div>
              ) : null}
            </div>
          </Tooltip>
        );
      },
    },
    {
      title: t("columnUseForLogin"),
      dataIndex: "login_use_proxy",
      width: 96,
      align: "center" as const,
      render: (value: boolean, record: Proxy) => (
        <Switch
          size="small"
          checked={value}
          aria-label={t("columnUseForLogin")}
          loading={update.isPending && update.variables?.id === record.id}
          onChange={(checked) => update.mutate({ id: record.id, input: { login_use_proxy: checked } })}
        />
      ),
    },
    {
      title: t("enabled"),
      dataIndex: "enabled",
      width: 80,
      align: "center" as const,
      render: (enabled: boolean, record: Proxy) => (
        <Switch
          size="small"
          checked={enabled}
          aria-label={t("enabled")}
          loading={update.isPending && update.variables?.id === record.id}
          onChange={(checked) => update.mutate({ id: record.id, input: { enabled: checked } })}
        />
      ),
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, record: Proxy) => rowActionsNode(record),
    },
  ];

  const emptyText = <span className="cell-meta">{(proxies ?? []).length ? t("noMatchingLines") : t("proxiesEmpty")}</span>;

  return (
    <DashboardCard
      title={<CardHeading icon={<GlobalOutlined />} title={t("networkProxiesTitle")} desc={t("networkProxiesDesc")} />}
      extra={
        <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">
          <ImportWithAiModal defaultTarget="proxies" />
          <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
            {t("addProxy")}
          </Button>
        </div>
      }
    >
      <div className="filter-bar mb-4">
        <Select
          value={poolFilter}
          onChange={(next: string) => setPoolFilter(next)}
          style={{ minWidth: 200 }}
          showSearch={{ optionFilterProp: "label" }}
          options={poolFilterOptions}
          aria-label={t("poolFilterLabel")}
        />
      </div>
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : isLoading && !proxies ? (
        <TableRowsSkeleton />
      ) : (
        <DataTable<Proxy>
          rowKey={(record) => String(record.id)}
          dataSource={filteredProxies}
          pagination={paging}
          loading={isLoading}
          locale={{ emptyText }}
          mobile={{ title: (record) => rowActionsNode(record), empty: emptyText }}
          columns={columns}
        />
      )}
      <ProxyFormModal
        open={modalOpen}
        proxy={editing}
        loading={create.isPending || update.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
      <ProxyDetailDrawer proxy={detail} onClose={() => setDetail(null)} />
    </DashboardCard>
  );
}
