"use client";

import { ApiOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import TableActions, { type TableAction } from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge from "@/components/ui/StatusBadge";
import { usePagedList } from "@/hooks/usePagedList";
import {
  useAiProviders,
  useDeleteAiProvider,
  useSetActiveAiProvider,
  useSetAiProvider,
} from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { AiProvider, AiProviderInput } from "@/lib/types";
import AiProviderFormModal from "./AiProviderFormModal";

/**
 * Danh sách nhà cung cấp AI.
 *
 * Đúng một nhà cung cấp ở trạng thái "đang dùng": nó phục vụ mọi tác vụ AI
 * (phân loại, báo cáo, chat, đọc ảnh) - không khác nhau theo tác vụ.
 */
export default function AiProvidersCard() {
  const { t } = useTranslation();
  const { data: providers, isLoading, error, refetch } = useAiProviders();
  const setProvider = useSetAiProvider();
  const setActive = useSetActiveAiProvider();
  const remove = useDeleteAiProvider();
  const [editing, setEditing] = useState<AiProvider | null>(null);
  const [adding, setAdding] = useState(false);

  const rows = providers ?? [];
  const paging = usePagedList(rows).paging((n) => t("tableTotal", { n: n.toLocaleString() }));

  /*** Lưu một nhà cung cấp rồi đóng form khi thành công. ***/
  function submit(key: string, input: AiProviderInput) {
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

  /*** Một nhà cung cấp chỉ dùng được khi đã có khoá, base URL và model. ***/
  function isReady(provider: AiProvider): boolean {
    return provider.api_key_set && Boolean(provider.base_url) && Boolean(provider.model);
  }

  const rowActions = (record: AiProvider): TableAction[] => {
    const actions: TableAction[] = [];

    // Chỉ nhà cung cấp chưa phải "đang dùng" mới có nút chuyển sang dùng.
    // Nút này là hành động chính của dòng nên hiện thẳng ra ngoài, kèm chữ -
    // một nút icon trơn không nói được đây là hành động gì.
    if (!record.active) {
      const ready = isReady(record);
      actions.push({
        key: "use",
        label: t("aiProviderUse"),
        tooltip: ready ? "" : t("aiProviderNotConfigured"),
        element: (
          <Button
            size="small"
            type="primary"
            disabled={!ready}
            loading={setActive.isPending && setActive.variables === record.key}
            onClick={() => setActive.mutate(record.key)}
          >
            {t("aiProviderUse")}
          </Button>
        ),
      });
    }

    actions.push({
      key: "edit",
      label: t("edit"),
      icon: <EditOutlined />,
      onClick: () => setEditing(record),
    });

    // Nhà cung cấp đang dùng không xoá được - backend cũng chặn, nên nút bị
    // tắt thay vì để người dùng bấm rồi ăn lỗi.
    actions.push({
      key: "delete",
      label: t("remove"),
      icon: <DeleteOutlined />,
      danger: true,
      disabled: record.active,
      tooltip: record.active ? t("aiProviderInUse") : undefined,
      confirm: {
        title: t("aiProviderDeleteConfirm", { key: record.key }),
        onConfirm: () => remove.mutate(record.key),
      },
    });

    return actions;
  };

  const rowActionsNode = (record: AiProvider) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("aiProviderKey"),
      dataIndex: "key",
      width: 200,
      mobilePrimary: true,
      render: (key: string, record: AiProvider) => (
        <span className="inline-flex min-w-0 items-center gap-2">
          <code className="truncate-1 font-mono text-[12.5px] text-[var(--ink)]" title={key}>
            {key}
          </code>
          {record.active ? (
            <StatusBadge tone="running">{t("aiProviderInUse")}</StatusBadge>
          ) : null}
        </span>
      ),
    },
    {
      title: t("aiProviderBaseUrl"),
      dataIndex: "base_url",
      render: (value: string) => {
        if (!value) {
          return <span className="cell-meta">—</span>;
        }
        return (
          <span className="cell-secondary block break-all" title={value}>
            {value}
          </span>
        );
      },
    },
    {
      title: t("aiProviderModel"),
      dataIndex: "model",
      width: 220,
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
      title: t("aiProviderApiKey"),
      key: "status",
      width: 150,
      render: (_: unknown, record: AiProvider) =>
        isReady(record) ? (
          <StatusBadge tone="ok">{t("aiProviderConfigured")}</StatusBadge>
        ) : (
          <StatusBadge tone="warning">{t("aiProviderNotConfigured")}</StatusBadge>
        ),
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, record: AiProvider) => rowActionsNode(record),
    },
  ];

  const noActiveProvider = !isLoading && rows.length > 0 && !rows.some((record) => record.active);
  const emptyText = <span className="cell-meta">{rows.length ? t("noMatchingLines") : t("aiProvidersEmpty")}</span>;

  return (
    <DashboardCard
      title={<CardHeading icon={<ApiOutlined />} title={t("aiProvidersTitle")} desc={t("aiProvidersDesc")} />}
      extra={
        <Button icon={<PlusOutlined />} onClick={() => setAdding(true)}>
          {t("addAiProvider")}
        </Button>
      }
    >
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : (
        <>
          {noActiveProvider ? (
            <p className="mb-3 flex items-start gap-2 text-[12.5px] text-[var(--warn)]">
              <span aria-hidden className="font-mono">
                [WARN]
              </span>
              <span>{t("aiNoActiveProvider")}</span>
            </p>
          ) : null}
          <DataTable<AiProvider>
            loading={isLoading}
            rowKey="key"
            dataSource={rows}
            pagination={paging}
            locale={{ emptyText }}
            mobile={{ title: (record) => rowActionsNode(record), empty: emptyText }}
            columns={columns}
          />
        </>
      )}

      <AiProviderFormModal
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
