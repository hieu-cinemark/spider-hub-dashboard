"use client";

import { FireOutlined, SearchOutlined } from "@ant-design/icons";
import { App, Input, Popconfirm, Select, Switch, Tag, Typography } from "antd";
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { VolumeMetric } from "@/components/CountDelta";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { type ResponsiveColumnType } from "@/components/MobileTable";
import PlatformBadge from "@/components/PlatformBadge";
import { TableRowsSkeleton } from "@/components/PageSkeleton";
import TableActions from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import { usePagedList } from "@/hooks/usePagedList";
import { useKeywordVolume } from "@/hooks/useStats";
import { useCreateKeyword, useSetKeywordEnabled } from "@/hooks/useKeywords";
import { useTriggerCrawl } from "@/hooks/useTriggerCrawl";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatRelativeTime } from "@/lib/format";
import type { KeywordVolume, RelatedHashtag } from "@/lib/types";

type EnabledFilter = "all" | "enabled" | "disabled";

// Modal "top bài viết" chỉ mở khi bấm nút - nạp động để không kéo code
// modal vào chunk ban đầu của trang.
const TopPostsModal = dynamic(() => import("@/components/platform/TopPostsModal"), { ssr: false });

type MovieTreeRow = {
  key: string;
  kind: "movie";
  movie_id: string;
  movie_title: string;
  keyword_count: number;
  enabled_count: number;
  posts_total: number;
  posts_today: number;
  posts_prev: number;
  comments_total: number;
  comments_today: number;
  comments_prev: number;
  last_scraped_at: string | null;
  children: KeywordTreeRow[];
};

type KeywordTreeRow = KeywordVolume & {
  key: string;
  kind: "keyword";
};

type TreeRow = MovieTreeRow | KeywordTreeRow;

/**
 * Công tắc bật/tắt cào của một từ khoá. Mỗi từ khoá có mutation riêng nên
 * trạng thái loading cũng riêng, không khoá cả bảng.
 */
function KeywordEnabledToggle({ row }: { row: KeywordVolume }) {
  const { t } = useTranslation();
  const setEnabled = useSetKeywordEnabled(row.platform);
  return (
    <Switch
      size="small"
      checked={row.enabled}
      loading={setEnabled.isPending}
      onChange={(checked) => setEnabled.mutate({ keywordId: row.keyword_id, enabled: checked })}
      aria-label={t("enabled")}
    />
  );
}

/**
 * Các hashtag liên quan của một từ khoá: bấm một hashtag là thêm nó thành
 * từ khoá mới và xếp hàng một lượt cào BFS.
 */
function RelatedHashtagChips({ row }: { row: KeywordVolume }) {
  const { t } = useTranslation();
  const { message } = App.useApp();
  const createKeyword = useCreateKeyword(row.platform);
  const { runCrawl } = useTriggerCrawl(row.platform);
  const tags = row.related_hashtags ?? [];
  if (!tags.length || !row.movie_id) {
    return null;
  }

  /*** Thêm hashtag thành từ khoá của phim rồi xếp hàng cào ngay. ***/
  function adopt(tag: RelatedHashtag) {
    const hashtag = tag.title.startsWith("#") ? tag.title : `#${tag.title}`;
    const bfsDepth = tag.bfs_depth && tag.bfs_depth > 0 ? tag.bfs_depth : 1;
    createKeyword.mutate(
      { movieId: row.movie_id as string, keyword: hashtag },
      {
        onSuccess: (created) => {
          runCrawl.mutate({ keyword_id: created.id, bfs_depth: bfsDepth });
          message.success(t("toastRelatedHashtagQueued", { hashtag }));
        },
      },
    );
  }

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
      <span className="micro-label">{t("relatedHashtagsLabel")}</span>
      {tags.map((tag) => (
        <Popconfirm
          key={`${tag.id}-${tag.title}`}
          title={t("adoptRelatedHashtag")}
          description={t("confirmRelatedHashtagDesc")}
          onConfirm={() => adopt(tag)}
        >
          <Tag className="!m-0 cursor-pointer" title={tag.title}>
            #{tag.title}
            {tag.count > 0 ? ` · ${tag.count.toLocaleString()}` : ""}
          </Tag>
        </Popconfirm>
      ))}
    </div>
  );
}

/*** Lấy mốc thời gian mới hơn trong hai mốc ISO (mốc rỗng bị bỏ qua). ***/
function maxIso(first: string | null, second: string | null): string | null {
  if (!first) {
    return second;
  }
  if (!second) {
    return first;
  }
  return first > second ? first : second;
}

/*** Gom từ khoá theo phim, mỗi phim thành một dòng cha có tổng số liệu. ***/
function buildMovieTree(rows: KeywordVolume[]): MovieTreeRow[] {
  const byMovie = new Map<string, KeywordVolume[]>();
  for (const row of rows) {
    const movieId = row.movie_id || `__none__:${row.movie_title || row.keyword_id}`;
    const list = byMovie.get(movieId) ?? [];
    list.push(row);
    byMovie.set(movieId, list);
  }

  const trees: MovieTreeRow[] = [];
  for (const [movieId, keywords] of byMovie) {
    const title = keywords[0]?.movie_title?.trim() || "—";
    keywords.sort((a, b) => a.keyword.localeCompare(b.keyword, undefined, { sensitivity: "base" }));
    trees.push({
      key: `movie:${movieId}`,
      kind: "movie",
      movie_id: movieId,
      movie_title: title,
      keyword_count: keywords.length,
      enabled_count: keywords.filter((keyword) => keyword.enabled).length,
      posts_total: keywords.reduce((sum, keyword) => sum + keyword.posts_total, 0),
      posts_today: keywords.reduce((sum, keyword) => sum + keyword.posts_today, 0),
      posts_prev: keywords.reduce((sum, keyword) => sum + keyword.posts_prev, 0),
      comments_total: keywords.reduce((sum, keyword) => sum + keyword.comments_total, 0),
      comments_today: keywords.reduce((sum, keyword) => sum + keyword.comments_today, 0),
      comments_prev: keywords.reduce((sum, keyword) => sum + keyword.comments_prev, 0),
      last_scraped_at: keywords.reduce<string | null>((latest, keyword) => maxIso(latest, keyword.last_scraped_at), null),
      children: keywords.map((keyword) => ({
        ...keyword,
        key: `keyword:${keyword.keyword_id}`,
        kind: "keyword" as const,
      })),
    });
  }

  trees.sort((a, b) => a.movie_title.localeCompare(b.movie_title, undefined, { sensitivity: "base" }));
  return trees;
}

/*** Lọc từ khoá theo chữ tìm kiếm và trạng thái bật/tắt. ***/
function filterKeywords(rows: KeywordVolume[], query: string, enabledFilter: EnabledFilter): KeywordVolume[] {
  const needle = query.trim().toLowerCase();
  return rows.filter((row) => {
    if (enabledFilter === "enabled" && !row.enabled) {
      return false;
    }
    if (enabledFilter === "disabled" && row.enabled) {
      return false;
    }
    if (!needle) {
      return true;
    }
    return (
      row.keyword.toLowerCase().includes(needle) ||
      (row.movie_title ?? "").toLowerCase().includes(needle) ||
      row.platform.toLowerCase().includes(needle)
    );
  });
}

/**
 * Bảng khối lượng từ khoá: gom theo phim, mở ra thấy từ khoá con kèm số
 * bài/bình luận, công tắc bật cào và nút mở top bài viết.
 */
export default function KeywordVolumeTable({ platform }: { platform?: string }) {
  const { t } = useTranslation();
  const { data, isLoading, isError, refetch } = useKeywordVolume(platform);
  const [topPostsTarget, setTopPostsTarget] = useState<{
    keywordId?: string | null;
    movieId?: string | null;
    label: string;
    platform?: string | null;
  } | null>(null);
  const [search, setSearch] = useState("");
  const [enabledFilter, setEnabledFilter] = useState<EnabledFilter>("all");

  const filteredKeywords = useMemo(
    () => filterKeywords(data ?? [], search, enabledFilter),
    [data, search, enabledFilter],
  );
  const treeData = useMemo(() => buildMovieTree(filteredKeywords), [filteredKeywords]);
  const filterKey = `${search}|${enabledFilter}|${platform ?? "all"}`;
  const pagingState = usePagedList(treeData, filterKey);
  const paging = pagingState.paging((n) => t("keywordTreeMovieTotal", { n: n.toLocaleString() }));
  const pagedTree = pagingState.paged;

  /*** Mở modal top bài viết của một từ khoá. ***/
  function openKeywordTopPosts(row: KeywordVolume) {
    setTopPostsTarget({
      keywordId: row.keyword_id,
      movieId: null,
      label: row.keyword,
      platform: row.platform,
    });
  }

  /*** Mở modal top bài viết của cả một phim; dòng "chưa gán phim" bị bỏ qua. ***/
  function openMovieTopPosts(row: MovieTreeRow) {
    if (row.movie_id.startsWith("__none__")) {
      return;
    }
    setTopPostsTarget({
      keywordId: null,
      movieId: row.movie_id,
      label: row.movie_title,
      platform: platform ?? null,
    });
  }

  const columns: ResponsiveColumnType<TreeRow>[] = [
    {
      title: t("columnMovieKeyword"),
      key: "label",
      mobilePrimary: true,
      render: (_: unknown, row: TreeRow) => {
        if (row.kind === "movie") {
          return (
            <div className="cell-stack min-w-0 py-0.5">
              <div className="cell-primary font-semibold break-words" title={row.movie_title}>
                {row.movie_title}
              </div>
              <div className="cell-secondary break-words">
                {t("keywordTreeMovieMeta", {
                  keywords: row.keyword_count,
                  enabled: row.enabled_count,
                })}
              </div>
            </div>
          );
        }
        return (
          <div className="cell-stack min-w-0 py-0.5 pl-1">
            <div className="flex min-w-0 items-center gap-2">
              <PlatformBadge platform={row.platform} size={20} showLabel={false} />
              <span className="cell-primary break-words" title={row.keyword}>
                {row.keyword}
              </span>
            </div>
            <RelatedHashtagChips row={row} />
          </div>
        );
      },
    },
    {
      title: t("columnPostsCollected"),
      key: "posts",
      width: 160,
      align: "right",
      render: (_: unknown, row: TreeRow) => (
        <VolumeMetric total={row.posts_total} today={row.posts_today} previous={row.posts_prev} />
      ),
    },
    {
      title: t("columnCommentsCollected"),
      key: "comments",
      width: 160,
      align: "right",
      render: (_: unknown, row: TreeRow) => (
        <VolumeMetric
          total={row.comments_total}
          today={row.comments_today}
          previous={row.comments_prev}
        />
      ),
    },
    {
      title: t("columnLastScraped"),
      key: "last_scraped_at",
      width: 140,
      render: (_: unknown, row: TreeRow) => (
        <span className="cell-meta whitespace-nowrap">{formatRelativeTime(row.last_scraped_at, t)}</span>
      ),
    },
    {
      title: t("enabled"),
      key: "enabled",
      width: 96,
      align: "center",
      render: (_: unknown, row: TreeRow) => {
        if (row.kind === "keyword") {
          return <KeywordEnabledToggle row={row} />;
        }
        return null;
      },
    },
    {
      title: t("actions"),
      key: "actions",
      mobileHidden: true,
      render: (_: unknown, row: TreeRow) => {
        if (row.kind === "keyword") {
          return (
            <TableActions
              actions={[
                {
                  key: "topPosts",
                  label: t("topPostsAction"),
                  icon: <FireOutlined />,
                  onClick: () => openKeywordTopPosts(row),
                },
              ]}
            />
          );
        }
        if (row.movie_id.startsWith("__none__")) {
          return null;
        }
        return (
          <TableActions
            actions={[
              {
                key: "topPosts",
                label: t("topPostsAction"),
                icon: <FireOutlined />,
                onClick: () => openMovieTopPosts(row),
              },
            ]}
          />
        );
      },
    },
  ];

  const emptyState = <EmptyState compact description={t("keywordTreeEmpty")} />;

  return (
    <DashboardCard
      title={
        <CardHeading icon={<SearchOutlined />} title={t("keywordVolumeTitle")} desc={t("keywordVolumeDesc")} />
      }
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Input
          allowClear
          prefix={<SearchOutlined className="text-[var(--muted)]" />}
          placeholder={t("keywordTreeSearchPlaceholder")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="min-w-[220px] flex-1 sm:max-w-[360px]"
          aria-label={t("keywordTreeSearchPlaceholder")}
        />
        <Select<EnabledFilter>
          value={enabledFilter}
          onChange={setEnabledFilter}
          className="w-[160px]"
          aria-label={t("enabled")}
          options={[
            { value: "all", label: t("keywordTreeFilterAll") },
            { value: "enabled", label: t("keywordTreeFilterEnabled") },
            { value: "disabled", label: t("keywordTreeFilterDisabled") },
          ]}
        />
        <Typography.Text type="secondary" className="text-sm">
          {t("keywordTreeSummary", {
            movies: treeData.length.toLocaleString(),
            keywords: filteredKeywords.length.toLocaleString(),
          })}
        </Typography.Text>
      </div>

      {isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : isLoading && !data ? (
        <TableRowsSkeleton />
      ) : (
        <DataTable<TreeRow>
          key={filterKey}
          rowKey="key"
          dataSource={pagedTree}
          pagination={paging}
          expandable={{
            defaultExpandAllRows: true,
            rowExpandable: (row) => row.kind === "movie",
            // Chạm cả dòng để mở/đóng nhóm phim - trên điện thoại mũi tên
            // mở rộng chỉ vài pixel, không đủ to để bấm chính xác.
            expandRowByClick: true,
          }}
          locale={{ emptyText: emptyState }}
          // Bảng này là cây hai cấp (phim -> từ khoá). Dạng thẻ của
          // MobileTable chỉ đổ các dòng cấp 1 ra thẻ nên từ khoá con sẽ biến
          // mất trên điện thoại; giữ dạng bảng ở mọi bề rộng, dòng phim mở
          // rộng bằng cách chạm, cột hành động vẫn được ghim phải.
          mobile={{ disabled: true, empty: emptyState }}
          columns={columns}
        />
      )}

      <TopPostsModal
        keywordId={topPostsTarget?.keywordId ?? null}
        movieId={topPostsTarget?.movieId ?? null}
        label={topPostsTarget?.label ?? null}
        platform={topPostsTarget?.platform ?? null}
        onClose={() => setTopPostsTarget(null)}
      />
    </DashboardCard>
  );
}
