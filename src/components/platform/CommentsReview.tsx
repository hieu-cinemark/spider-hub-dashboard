"use client";

import {
  ApartmentOutlined,
  DislikeOutlined,
  HeartOutlined,
  InfoCircleOutlined,
  LikeOutlined,
  LinkOutlined,
  MessageOutlined,
  MinusCircleOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { Button, Tooltip } from "antd";
import { useMemo, useState } from "react";
import TableActions from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import type { ResponsiveColumnType } from "@/components/MobileTable";
import CommentTree, { countReplies, buildCommentTree } from "@/components/platform/CommentTree";
import CommentDetailDrawer from "@/components/platform/CommentDetailDrawer";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import FilterChip from "@/components/ui/FilterChip";
import KeywordFilter from "@/components/KeywordFilter";
import PlatformBadge from "@/components/PlatformBadge";
import { UserAvatar } from "@/components/UserAvatar";
import PlatformFilter, { ALL_PLATFORM_QUERY } from "@/components/PlatformFilter";
import { TableRowsSkeleton } from "@/components/PageSkeleton";
import { useQueryRecord } from "@/hooks/useQueryParam";
import { useAllComments } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import { COMMENT_SUPPORTED_PLATFORMS } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/format";
import type { CommentWithPost } from "@/lib/types";

const COMMENTS_QUERY = { platform: ALL_PLATFORM_QUERY, keyword: "", sentiment: "positive" };
const SENTIMENT_TABS = ["positive", "negative", "neutral"] as const;

/**
 * Trích dẫn bài viết mà bình luận nằm dưới: một khối có vạch trái, cùng
 * ngôn ngữ với khối trích dẫn ở các màn khác.
 */
function OnPostQuote({ record }: { record: CommentWithPost }) {
  const { t } = useTranslation();
  const meta = [record.movie_title, record.keyword, record.post_author ? `@${record.post_author}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="on-post-quote">
      <div className="on-post-quote-body">
        <span className="on-post-quote-kicker">{t("commentedOnPost")}</span>
        {meta ? (
          <span className="cell-secondary truncate-1" title={meta}>
            {meta}
          </span>
        ) : null}
        <span className="cell-primary clamp-2" title={record.post_content ?? undefined}>
          {record.post_content || "—"}
        </span>
      </div>
      {record.post_url ? (
        <a
          href={record.post_url}
          target="_blank"
          rel="noreferrer"
          onClick={(event) => event.stopPropagation()}
          className="mt-0.5 flex shrink-0 items-center text-[var(--accent)]"
          aria-label={t("openOriginal")}
        >
          <LinkOutlined />
        </a>
      ) : null}
    </div>
  );
}

/**
 * Danh sách bình luận: cây hội thoại hoặc bảng phẳng, cùng một thanh lọc
 * (nền tảng + từ khoá + cảm xúc + kiểu xem).
 */
export default function CommentsReview() {
  const { t } = useTranslation();
  const [query, setQuery] = useQueryRecord(COMMENTS_QUERY);
  // "tree" nhìn bình luận có reply theo dạng cây; "list" là bảng phẳng cũ.
  const [view, setView] = useState<"tree" | "list">("tree");
  const [detail, setDetail] = useState<CommentWithPost | null>(null);
  const platform = query.platform === ALL_PLATFORM_QUERY ? undefined : query.platform;
  const keywordId = query.keyword || undefined;
  const sentiment = SENTIMENT_TABS.includes(query.sentiment as (typeof SENTIMENT_TABS)[number])
    ? query.sentiment
    : "positive";
  const {
    data,
    isLoading,
    isError,
    refetch,
    isFetchingNextPage,
    hasNextPage,
    fetchNextPage,
  } = useAllComments(platform, keywordId, sentiment);
  const items = useMemo(() => data?.pages.flatMap((page) => page.items) ?? [], [data]);
  const replyCount = useMemo(() => countReplies(buildCommentTree(items)), [items]);

  /**
   * Nhãn cảm xúc dùng đúng một màu ngữ nghĩa cho mỗi trạng thái: tích cực
   * là --ok, tiêu cực là --danger, trung tính là --muted.
   */
  const SENTIMENT_ACCENT = {
    positive: "var(--ok)",
    negative: "var(--danger)",
    neutral: "var(--muted)",
  } as const;

  /*** Chuỗi "trả lời <tác giả>: <nội dung>" của một bình luận con. ***/
  function replyToText(record: CommentWithPost): string {
    if (!record.parent_author_name && !record.parent_message) {
      return t("inReplyToUnknown");
    }
    return t("inReplyTo", {
      author: record.parent_author_name || "—",
      text: record.parent_message || "",
    });
  }

  const columns: ResponsiveColumnType<CommentWithPost>[] = [
    {
      title: t("columnContent"),
      dataIndex: "message",
      mobilePrimary: true,
      render: (value: string | null, record: CommentWithPost) => (
        <div className="flex min-w-0 items-start gap-3">
          <UserAvatar src={record.author_profile_picture} name={record.author_name} size={36} />
          <div className="cell-stack min-w-0 flex-1">
            <div className="flex min-w-0 items-center gap-2">
              <span className="cell-primary truncate-1" title={record.author_name ?? undefined}>
                {record.author_name || "—"}
              </span>
              <PlatformBadge platform={record.platform} size={20} showLabel={false} />
            </div>
            {record.parent_external_id ? (
              <div className="cell-secondary truncate-1" title={replyToText(record)}>
                {replyToText(record)}
              </div>
            ) : null}
            <span className="cell-primary clamp-2 !font-normal" title={value ?? undefined}>
              {value || "—"}
            </span>
          </div>
        </div>
      ),
    },
    {
      title: t("columnOnPost"),
      key: "post",
      width: 300,
      render: (_: unknown, record: CommentWithPost) => <OnPostQuote record={record} />,
    },
    {
      title: t("columnEngagement"),
      key: "engagement",
      width: 132,
      render: (_: unknown, record: CommentWithPost) => (
        <div className="metric-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, auto))" }}>
          <span className="metric-item">
            <HeartOutlined />
            {record.reactions_count.toLocaleString()}
          </span>
          <span className="metric-item">
            <MessageOutlined />
            {record.replies_count.toLocaleString()}
          </span>
        </div>
      ),
    },
    {
      title: t("columnScraped"),
      dataIndex: "scraped_at",
      width: 116,
      render: (value: string) => <span className="cell-meta">{formatRelativeTime(value, t)}</span>,
    },
    {
      title: t("actions"),
      key: "actions",
      width: 104,
      mobileHidden: true,
      render: (_: unknown, record: CommentWithPost) => (
        <Tooltip title={t("viewDetails")}>
          <Button
            size="small"
            type="text"
            icon={<InfoCircleOutlined />}
            aria-label={t("viewDetails")}
            onClick={() => setDetail(record)}
          />
        </Tooltip>
      ),
    },
  ];

  /** Nút "tải thêm" cho danh sách bình luận phân trang theo keyset. */
  const loadMoreFooter = hasNextPage
    ? () => (
        <div className="flex justify-center">
          <Button loading={isFetchingNextPage} onClick={() => fetchNextPage()} size="small">
            {t("loadMore")}
          </Button>
        </div>
      )
    : undefined;

  const emptyState = <EmptyState compact description={t("noCommentsYet")} />;

  return (
    <div className="flex flex-col gap-4 animate-fade-in-up">
      {/* Mọi bộ lọc nằm chung một thanh: nền tảng + từ khoá + cảm xúc +
          kiểu hiển thị. Không tách "cảm xúc" ra tab riêng nữa. */}
      <div className="filter-bar">
        <KeywordFilter
          platform={platform}
          value={keywordId}
          onChange={(next) => setQuery({ keyword: next ?? "" })}
        />
        <PlatformFilter
          value={query.platform}
          platforms={COMMENT_SUPPORTED_PLATFORMS}
          onChange={(next) => setQuery({ platform: next, keyword: "" })}
        />
        <div className="filter-bar-scroll w-full min-w-0 md:w-auto">
          <FilterChip
            active={sentiment === "positive"}
            icon={<LikeOutlined />}
            label={t("commentsPositive")}
            accent={SENTIMENT_ACCENT.positive}
            onClick={() => setQuery({ sentiment: "positive" })}
          />
          <FilterChip
            active={sentiment === "negative"}
            icon={<DislikeOutlined />}
            label={t("commentsNegative")}
            accent={SENTIMENT_ACCENT.negative}
            onClick={() => setQuery({ sentiment: "negative" })}
          />
          <FilterChip
            active={sentiment === "neutral"}
            icon={<MinusCircleOutlined />}
            label={t("commentsNeutral")}
            accent={SENTIMENT_ACCENT.neutral}
            onClick={() => setQuery({ sentiment: "neutral" })}
          />
        </div>
        <span className="mx-1 hidden h-5 w-px bg-[var(--line)] sm:block" aria-hidden />
        <div className="filter-bar-scroll w-full min-w-0 md:w-auto">
          <FilterChip
            active={view === "tree"}
            icon={<ApartmentOutlined />}
            label={
              <span className="inline-flex items-center gap-1.5">
                {t("commentsViewTree")}
                {replyCount > 0 ? (
                  <span className="rounded-sm px-1 text-[11px] font-semibold tabular-nums text-[var(--accent-deep)]">
                    {replyCount.toLocaleString()}
                  </span>
                ) : null}
              </span>
            }
            accent="var(--accent)"
            onClick={() => setView("tree")}
          />
          <FilterChip
            active={view === "list"}
            icon={<UnorderedListOutlined />}
            label={t("commentsViewList")}
            accent="var(--accent-2)"
            onClick={() => setView("list")}
          />
        </div>
      </div>

      {isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : view === "tree" ? (
        <div className="flex flex-col gap-3">
          {isLoading && !data ? (
            <TableRowsSkeleton rows={6} />
          ) : items.length === 0 ? (
            emptyState
          ) : (
            <>
              <CommentTree items={items} />
              {hasNextPage ? (
                <div className="flex justify-center">
                  <Button loading={isFetchingNextPage} onClick={() => fetchNextPage()} size="small">
                    {t("loadMore")}
                  </Button>
                </div>
              ) : null}
            </>
          )}
        </div>
      ) : (
        <DataTable<CommentWithPost>
          rowKey="id"
          loading={isLoading}
          dataSource={items}
          pagination={false}
          footer={loadMoreFooter}
          locale={{ emptyText: emptyState }}
          mobile={{
            title: (record) => (
              <TableActions
                actions={[
                  {
                    key: "view",
                    label: t("viewDetails"),
                    icon: <InfoCircleOutlined />,
                    onClick: () => setDetail(record),
                  },
                ]}
              />
            ),
            empty: emptyState,
            loadMore: {
              hasMore: Boolean(hasNextPage),
              loading: isFetchingNextPage,
              onLoadMore: () => fetchNextPage(),
              label: t("loadMore"),
            },
          }}
          columns={columns}
        />
      )}

      <CommentDetailDrawer comment={detail} onClose={() => setDetail(null)} />
    </div>
  );
}
