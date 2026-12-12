"use client";

import { DeleteOutlined, EditOutlined, PlusOutlined, TeamOutlined, ClusterOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { TableRowsSkeleton } from "@/components/PageSkeleton";
import PlatformBadge from "@/components/PlatformBadge";
import PoolFormModal, { type PoolFormMode, type PoolFormValues } from "@/components/settings/PoolFormModal";
import TableActions, { type TableAction } from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import { usePagedList } from "@/hooks/usePagedList";
import { usePoolMutations, usePools } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { ProxyPool, ProxyPoolMembersInput } from "@/lib/types";

/*** Tab "Pools": danh sách pool, tạo / sửa / sửa thành viên / xoá. ***/
export default function PoolsTable() {
  const { t } = useTranslation();
  const { data: pools, isLoading, error, refetch } = usePools();
  const { create, update, remove } = usePoolMutations();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProxyPool | null>(null);
  const [mode, setMode] = useState<PoolFormMode>("edit");
  const poolPaging = usePagedList(pools ?? []);
  const paging = poolPaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Mở form tạo pool mới. ***/
  function openCreate() {
    setEditing(null);
    setMode("edit");
    setModalOpen(true);
  }

  /*** Mở form sửa một pool (đầy đủ hoặc chỉ thành viên). ***/
  function openEdit(pool: ProxyPool, nextMode: PoolFormMode) {
    setEditing(pool);
    setMode(nextMode);
    setModalOpen(true);
  }

  /*** Lưu form: tạo mới (POST) hoặc sửa (PATCH + PUT thành viên). ***/
  function handleSubmit(values: PoolFormValues, members: ProxyPoolMembersInput) {
    const note = values.note.trim();
    if (editing) {
      update
        .mutateAsync({ id: String(editing.id), details: { name: values.name.trim(), note }, members })
        .then(() => setModalOpen(false))
        .catch(() => undefined);
      return;
    }
    create
      .mutateAsync({
        name: values.name.trim(),
        platform: values.platform,
        note,
        account_ids: members.account_ids,
        proxy_ids: members.proxy_ids,
      })
      .then(() => setModalOpen(false))
      .catch(() => undefined);
  }

  const rowActions = (record: ProxyPool): TableAction[] => [
    {
      key: "edit",
      label: t("edit"),
      icon: <EditOutlined />,
      onClick: () => openEdit(record, "edit"),
    },
    {
      key: "members",
      label: t("poolMembersAction"),
      icon: <TeamOutlined />,
      onClick: () => openEdit(record, "members"),
    },
    {
      key: "delete",
      label: t("remove"),
      icon: <DeleteOutlined />,
      danger: true,
      confirm: {
        title: t("poolDeleteConfirm", { name: record.name, n: record.account_count }),
        onConfirm: () => remove.mutate(String(record.id)),
      },
    },
  ];

  const rowActionsNode = (record: ProxyPool) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("poolNameLabel"),
      dataIndex: "name",
      key: "name",
      mobilePrimary: true,
      width: 220,
      render: (value: string) => <span className="font-medium text-[var(--ink)]">{value}</span>,
    },
    {
      title: t("platform"),
      dataIndex: "platform",
      key: "platform",
      width: 96,
      render: (platform: string) => <PlatformBadge platform={platform} size={22} showLabel={false} />,
    },
    {
      title: t("poolAccountsList"),
      dataIndex: "account_count",
      key: "account_count",
      width: 110,
      align: "right" as const,
      render: (value: number) => <span className="tabular-nums">{value}</span>,
    },
    {
      title: t("poolProxiesList"),
      dataIndex: "proxy_count",
      key: "proxy_count",
      width: 110,
      align: "right" as const,
      render: (value: number) => <span className="tabular-nums">{value}</span>,
    },
    {
      title: t("poolNoteLabel"),
      dataIndex: "note",
      key: "note",
      width: 280,
      render: (value: string | null) => (
        <span className="cell-meta truncate-1" title={value || undefined}>
          {value || "—"}
        </span>
      ),
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, record: ProxyPool) => rowActionsNode(record),
    },
  ];

  const emptyText = <span className="cell-meta">{t("poolsEmpty")}</span>;

  return (
    <DashboardCard
      title={<CardHeading icon={<ClusterOutlined />} title={t("poolsTitle")} desc={t("poolsDesc")} />}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          {t("poolCreate")}
        </Button>
      }
    >
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : isLoading && !pools ? (
        <TableRowsSkeleton />
      ) : (
        <DataTable<ProxyPool>
          rowKey={(record) => String(record.id)}
          dataSource={pools ?? []}
          pagination={paging}
          loading={isLoading}
          locale={{ emptyText }}
          mobile={{ title: (record) => rowActionsNode(record), empty: emptyText }}
          columns={columns}
        />
      )}
      {/* Chỉ mount khi mở để mỗi lần mở là một form sạch. */}
      {modalOpen ? (
        <PoolFormModal
          open={modalOpen}
          pool={editing}
          mode={mode}
          loading={create.isPending || update.isPending}
          onCancel={() => setModalOpen(false)}
          onSubmit={handleSubmit}
        />
      ) : null}
    </DashboardCard>
  );
}
