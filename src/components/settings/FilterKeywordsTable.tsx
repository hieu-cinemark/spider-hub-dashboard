"use client";

import { DeleteOutlined, EditOutlined, FilterOutlined, PlusOutlined } from "@ant-design/icons";
import { Button, Switch, Tooltip } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import TableActions, { type TableAction } from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import StatusBadge, { type StatusTone } from "@/components/ui/StatusBadge";
import FilterKeywordFormModal from "@/components/settings/FilterKeywordFormModal";
import { usePagedList } from "@/hooks/usePagedList";
import { useFilterKeywordMutations, useFilterKeywords } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import type { FilterKeyword, FilterKeywordCategory, FilterKeywordInput } from "@/lib/types";

// Mỗi loại từ khoá một tông cố định: "phim" là tín hiệu tốt (xanh), "spam"
// là tín hiệu loại bỏ (đỏ). Không dùng Tag màu của antd nữa vì bảng điều
// khiển này chỉ có một bộ màu ngữ nghĩa duy nhất.
const CATEGORY_INFO: Record<FilterKeywordCategory, { labelKey: TranslationKey; tone: StatusTone }> = {
  movie_relevant: { labelKey: "filterCategoryMovieRelevant", tone: "ok" },
  spam_offtopic: { labelKey: "filterCategorySpamOfftopic", tone: "danger" },
};

export default function FilterKeywordsTable() {
  const { t } = useTranslation();
  const { data: keywords, isLoading, error, refetch } = useFilterKeywords();
  const { create, update, remove } = useFilterKeywordMutations();
  const keywordPaging = usePagedList(keywords ?? []);
  const paging = keywordPaging.paging((n) => t("tableTotal", { n: n.toLocaleString() }));
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FilterKeyword | null>(null);

  /*** Mở form thêm từ khoá mới. ***/
  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  /*** Mở form sửa một từ khoá có sẵn. ***/
  function openEdit(keyword: FilterKeyword) {
    setEditing(keyword);
    setModalOpen(true);
  }

  /*** Lưu form: tạo mới hay cập nhật tuỳ đang sửa từ khoá nào. ***/
  function handleSubmit(input: FilterKeywordInput) {
    const mutation = editing
      ? update.mutateAsync({ id: editing.id, input })
      : create.mutateAsync(input);
    mutation.then(() => setModalOpen(false));
  }

  const rowActions = (record: FilterKeyword): TableAction[] => [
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
        title: t("removeFilterKeywordConfirm"),
        onConfirm: () => remove.mutate(record.id),
      },
    },
  ];

  const rowActionsNode = (record: FilterKeyword) => <TableActions actions={rowActions(record)} />;

  const columns = [
    {
      title: t("columnKeyword"),
      dataIndex: "keyword",
      mobilePrimary: true,
      render: (value: string) => (
        <Tooltip title={value}>
          <span className="cell-primary break-words">{value}</span>
        </Tooltip>
      ),
    },
    {
      title: t("columnCategory"),
      dataIndex: "category",
      width: 168,
      render: (category: FilterKeywordCategory) => {
        const info = CATEGORY_INFO[category] ?? CATEGORY_INFO.movie_relevant;
        return <StatusBadge tone={info.tone}>{t(info.labelKey)}</StatusBadge>;
      },
    },
    {
      title: t("enabled"),
      dataIndex: "enabled",
      width: 80,
      align: "center" as const,
      render: (enabled: boolean, record: FilterKeyword) => (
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
      render: (_: unknown, record: FilterKeyword) => rowActionsNode(record),
    },
  ];

  const emptyText = (
    <span className="cell-meta">{(keywords ?? []).length ? t("noMatchingLines") : t("keywordTreeEmpty")}</span>
  );

  return (
    <DashboardCard
      title={<CardHeading icon={<FilterOutlined />} title={t("filterKeywordsTitle")} desc={t("filterKeywordsDesc")} />}
      extra={
        <Button type="primary" icon={<PlusOutlined />} onClick={openCreate}>
          {t("addFilterKeyword")}
        </Button>
      }
    >
      {error ? (
        <ErrorState message={t("loadFailed")} retryLabel={t("retry")} onRetry={() => void refetch()} />
      ) : (
        <DataTable<FilterKeyword>
          loading={isLoading}
          rowKey="id"
          dataSource={keywords ?? []}
          pagination={paging}
          locale={{ emptyText }}
          mobile={{
            title: (record) => <TableActions align="start" actions={rowActions(record)} />,
            empty: emptyText,
          }}
          columns={columns}
        />
      )}
      <FilterKeywordFormModal
        open={modalOpen}
        keyword={editing}
        loading={create.isPending || update.isPending}
        onCancel={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </DashboardCard>
  );
}
