"use client";

import { DeleteOutlined, GlobalOutlined, PlayCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { App, Button, Input, Select, Switch, Tag, Tooltip, Typography } from "antd";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import Hint from "@/components/Hint";
import { type ResponsiveColumnType } from "@/components/MobileTable";
import TableActions, { type TableAction } from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import { useMovies } from "@/hooks/useMovies";
import { useTranslation } from "@/i18n/LocaleProvider";
import { api } from "@/lib/api";
import type { SourcePage, SourcePageSuggestion } from "@/lib/types";
import { formatVnDateTime } from "@/lib/vnTime";

const SOURCES_KEY = ["facebook", "source-pages"];
const SUGGESTIONS_KEY = ["facebook", "source-page-suggestions"];

/**
 * Cào theo nguồn (cinemark-api app/services/source_pages.py): bảng tin các
 * Page Facebook. Trang của một phim -> mọi bài là về phim đó; trang chung
 * (CGV, trang review) -> hệ thống tự tìm phim theo nội dung bài.
 */
export default function SourcePagesCard() {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const queryClient = useQueryClient();
  const { data: movies } = useMovies();
  const sources = useQuery({ queryKey: SOURCES_KEY, queryFn: api.sourcePages });
  const suggestions = useQuery({
    queryKey: SUGGESTIONS_KEY,
    queryFn: api.sourcePageSuggestions,
    staleTime: 10 * 60_000,
  });
  const [url, setUrl] = useState("");
  const [movieId, setMovieId] = useState<string | null>(null);

  /*** Nạp lại cả danh sách trang nguồn và gợi ý sau mỗi thay đổi. ***/
  function refresh() {
    void queryClient.invalidateQueries({ queryKey: SOURCES_KEY });
    void queryClient.invalidateQueries({ queryKey: SUGGESTIONS_KEY });
  }

  const onError = (err: Error) => message.error(err.message);
  const add = useMutation({
    mutationFn: (input: { url: string; movieId: string | null; name?: string | null }) =>
      api.addSourcePage(input.url, input.movieId, input.name),
    onSuccess: () => {
      setUrl("");
      message.success(t("sourcePagesAdded"));
      refresh();
    },
    onError,
  });
  const toggle = useMutation({
    mutationFn: (row: SourcePage) => api.setSourcePageEnabled(row.id, !row.enabled),
    onSuccess: refresh,
    onError,
  });
  const remove = useMutation({
    mutationFn: (row: SourcePage) => api.deleteSourcePage(row.id),
    onSuccess: refresh,
    onError,
  });
  const run = useMutation({
    mutationFn: (row: SourcePage) => api.runSourcePage(row.id),
    onSuccess: (res) => {
      if (res.published) {
        message.success(t("sourcePagesQueued"));
        return;
      }
      message.error(t("sourcePagesQueueFailed"));
    },
    onError,
  });

  const movieOptions = [
    { value: "", label: t("sourcePagesShared") },
    ...(movies ?? []).map((movie) => ({ value: movie.id, label: movie.title })),
  ];

  /** Nhãn phim của một trang nguồn: trang riêng của một phim, hay trang chung. */
  function kindTag(movieTitle: string | null) {
    if (movieTitle) {
      return (
        <Tag color="blue" title={movieTitle}>
          {movieTitle}
        </Tag>
      );
    }
    return <Tag color="purple">{t("sourcePagesShared")}</Tag>;
  }

  /** Nút "Cào ngay" của một trang nguồn, có trạng thái loading riêng. **/
  function runAction(row: SourcePage): TableAction {
    return {
      key: "run",
      label: t("sourcePagesRun"),
      icon: <PlayCircleOutlined />,
      onClick: () => run.mutate(row),
      disabled: run.isPending && run.variables?.id === row.id,
    };
  }

  /** Nút xoá trang nguồn, luôn hỏi lại trước khi xoá. **/
  function deleteAction(row: SourcePage): TableAction {
    return {
      key: "delete",
      label: t("remove"),
      icon: <DeleteOutlined />,
      danger: true,
      confirm: {
        title: t("sourcePagesDeleteConfirm"),
        onConfirm: () => remove.mutate(row),
      },
    };
  }

  const sourceItems = sources.data?.items ?? [];
  const suggestionItems = suggestions.data?.items ?? [];

  const sourceColumns: ResponsiveColumnType<SourcePage>[] = [
    {
      title: t("sourcePagesPage"),
      mobilePrimary: true,
      render: (_: unknown, row: SourcePage) => {
        const label = row.name || row.url.replace("https://www.facebook.com/", "");
        return (
          <a
            href={row.url}
            target="_blank"
            rel="noreferrer"
            className="cell-primary break-all"
            title={row.name || row.url}
          >
            {label}
          </a>
        );
      },
    },
    {
      title: t("movie"),
      key: "movie",
      width: 220,
      render: (_: unknown, row: SourcePage) => kindTag(row.movie_title),
    },
    {
      title: t("sourcePagesAddedBy"),
      key: "addedBy",
      width: 120,
      render: (_: unknown, row: SourcePage) => {
        if (row.added_by === "ai") {
          return (
            <Tooltip title={row.ai_reason}>
              <Tag color="geekblue">AI</Tag>
            </Tooltip>
          );
        }
        return <Tag>{t("sourcePagesManual")}</Tag>;
      },
    },
    {
      title: t("sourcePagesLastQueued"),
      key: "lastQueued",
      width: 180,
      render: (_: unknown, row: SourcePage) => {
        const value = row.last_queued_at ? formatVnDateTime(row.last_queued_at) : "—";
        const slowed =
          row.quiet_runs > 0
            ? ` · ${t("sourcePagesSlowed", { n: Math.min(8, 2 ** row.quiet_runs) })}`
            : "";
        return (
          <span className="cell-secondary break-words" title={`${value}${slowed}`}>
            {value}
            {slowed}
          </span>
        );
      },
    },
    {
      title: t("enabled"),
      key: "enabled",
      width: 92,
      render: (_: unknown, row: SourcePage) => (
        <Switch
          size="small"
          checked={Boolean(row.enabled)}
          loading={toggle.isPending && toggle.variables?.id === row.id}
          onChange={() => toggle.mutate(row)}
          aria-label={t("enabled")}
        />
      ),
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, row: SourcePage) => (
        <TableActions actions={[runAction(row), deleteAction(row)]} />
      ),
    },
  ];

  const suggestionColumns: ResponsiveColumnType<SourcePageSuggestion>[] = [
    {
      title: t("sourcePagesPage"),
      mobilePrimary: true,
      render: (_: unknown, row: SourcePageSuggestion) => (
        <a href={row.url} target="_blank" rel="noreferrer" className="cell-primary break-all" title={row.url}>
          {row.name}
        </a>
      ),
    },
    {
      title: t("movie"),
      key: "movie",
      width: 260,
      render: (_: unknown, row: SourcePageSuggestion) => {
        if (row.kind === "film") {
          return kindTag(row.movie_title);
        }
        return (
          <Tooltip title={row.films.join(", ")}>
            <Tag color="purple">{t("sourcePagesSharedFilms", { n: row.films.length })}</Tag>
          </Tooltip>
        );
      },
    },
    {
      title: t("sourcePagesPosts"),
      dataIndex: "posts",
      width: 120,
      align: "right",
      render: (value: number) => <span className="tabular-nums">{value.toLocaleString()}</span>,
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, row: SourcePageSuggestion) => (
        <TableActions
          actions={[
            {
              key: "add",
              label: t("sourcePagesAdd"),
              icon: <PlusOutlined />,
              onClick: () => add.mutate({ url: row.url, movieId: row.movie_id, name: row.name }),
              disabled: add.isPending && add.variables?.url === row.url,
            },
          ]}
        />
      ),
    },
  ];

  return (
    <DashboardCard
      title={
        <CardHeading icon={<GlobalOutlined />} title={t("sourcePagesTitle")} desc={t("sourcePagesDesc")} />
      }
    >
      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          className="min-w-[260px] flex-1"
          placeholder="https://www.facebook.com/traibuonnguoi.movie.vn"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          aria-label={t("sourcePagesPage")}
        />
        <Select
          showSearch
          optionFilterProp="label"
          className="min-w-[220px]"
          value={movieId ?? ""}
          onChange={(value) => setMovieId(value || null)}
          options={movieOptions}
          aria-label={t("movie")}
        />
        <Button
          type="primary"
          icon={<PlusOutlined />}
          loading={add.isPending}
          disabled={!url.trim()}
          onClick={() => add.mutate({ url, movieId })}
        >
          {t("sourcePagesAdd")}
        </Button>
      </div>

      {sources.isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void sources.refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : (
        <DataTable<SourcePage>
          rowKey="id"
          loading={sources.isLoading}
          dataSource={sourceItems}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: <EmptyState compact description={t("sourcePagesEmpty")} /> }}
          mobile={{
            title: (row) => <TableActions actions={[runAction(row), deleteAction(row)]} />,
            empty: <EmptyState compact description={t("sourcePagesEmpty")} />,
          }}
          columns={sourceColumns}
        />
      )}

      <Typography.Title level={5} className="!mt-6 flex items-center gap-1.5">
        {t("sourcePagesSuggestions")}
        <Hint text={t("sourcePagesSuggestionsHint")} />
      </Typography.Title>

      {suggestions.isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void suggestions.refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : (
        <DataTable<SourcePageSuggestion>
          rowKey={(row) => `${row.kind}|${row.movie_id ?? ""}|${row.url}`}
          loading={suggestions.isLoading}
          dataSource={suggestionItems}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          locale={{ emptyText: <EmptyState compact description={t("sourcePagesEmpty")} /> }}
          mobile={{
            title: (row) => (
              <Button
                size="small"
                icon={<PlusOutlined />}
                loading={add.isPending && add.variables?.url === row.url}
                onClick={() => add.mutate({ url: row.url, movieId: row.movie_id, name: row.name })}
              >
                {t("sourcePagesAdd")}
              </Button>
            ),
            empty: <EmptyState compact description={t("sourcePagesEmpty")} />,
          }}
          columns={suggestionColumns}
        />
      )}
    </DashboardCard>
  );
}
