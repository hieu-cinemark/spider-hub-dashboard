"use client";

import { LinkOutlined, MessageOutlined } from "@ant-design/icons";
import { Button, Modal } from "antd";
import EngagementMetrics from "@/components/EngagementMetrics";
import Hint from "@/components/Hint";
import { type ResponsiveColumnType } from "@/components/MobileTable";
import PlatformBadge from "@/components/PlatformBadge";
import SharedPostCard from "@/components/SharedPostCard";
import DataTable from "@/components/ui/DataTable";
import EmptyState, { ErrorState } from "@/components/ui/EmptyState";
import { PostMediaThumb, UserAvatar } from "@/components/UserAvatar";
import { useRunCommentsBulk, useTopPostsByKeyword, useTopPostsByMovie } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import { TOP_POSTS_COMMENT_PLATFORMS, TOP_POSTS_LIMIT } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/format";
import type { Post } from "@/lib/types";

/**
 * Modal "top bài viết" của một từ khoá hoặc một phim: bảng bài nổi bật
 * kèm nút xếp hàng cào bình luận cho toàn bộ danh sách.
 */
export default function TopPostsModal({
  keywordId,
  movieId,
  label,
  platform,
  onClose,
}: {
  keywordId?: string | null;
  movieId?: string | null;
  label: string | null;
  platform?: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const byKeyword = useTopPostsByKeyword(keywordId ?? undefined);
  const byMovie = useTopPostsByMovie(movieId ?? undefined);
  const { data, isLoading, isError, refetch } = movieId ? byMovie : byKeyword;
  const runCommentsBulk = useRunCommentsBulk();
  const items = data?.items ?? [];
  const commentTargets = items.filter((post) =>
    (TOP_POSTS_COMMENT_PLATFORMS as readonly string[]).includes(post.platform),
  );
  const showCommentsButton =
    commentTargets.length > 0 &&
    (platform == null || (TOP_POSTS_COMMENT_PLATFORMS as readonly string[]).includes(platform));

  const columns: ResponsiveColumnType<Post>[] = [
    {
      title: t("platform"),
      key: "platform",
      width: 128,
      mobileHidden: true,
      render: (_: unknown, record: Post) => <PlatformBadge platform={record.platform} size={22} />,
    },
    {
      title: t("columnContent"),
      dataIndex: "content",
      mobilePrimary: true,
      render: (value: string | null, record: Post) => (
        <div className="flex min-w-0 items-start gap-3.5">
          <PostMediaThumb mediaUrl={record.media_url} mediaType={record.media_type} alt={value} size={88} />
          <div className="cell-stack min-w-0 flex-1">
            <div className="flex min-w-0 items-start gap-2">
              <span className="cell-primary font-prose min-w-0 flex-1 whitespace-pre-line break-words">{value || "—"}</span>
              {record.url ? (
                <a
                  href={record.url}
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
            <SharedPostCard quoted={record.quoted} />
          </div>
        </div>
      ),
    },
    {
      title: t("columnAuthor"),
      dataIndex: "author",
      width: 160,
      render: (value: string | null) => (
        <div className="flex min-w-0 items-center gap-2">
          <UserAvatar name={value} size={28} />
          <span className="cell-primary block min-w-0 break-words" title={value ?? undefined}>
            {value || "—"}
          </span>
        </div>
      ),
    },
    {
      title: t("columnEngagement"),
      key: "engagement",
      width: 210,
      render: (_: unknown, record: Post) => (
        <EngagementMetrics
          likes={record.like_count}
          replies={record.reply_count}
          reposts={record.repost_count}
        />
      ),
    },
    {
      title: t("columnScraped"),
      dataIndex: "scraped_at",
      width: 128,
      render: (value: string) => <span className="cell-meta whitespace-nowrap">{formatRelativeTime(value, t)}</span>,
    },
  ];

  const emptyState = <EmptyState compact description={t("noTopPostsYet")} />;

  return (
    <Modal
      key={keywordId ?? movieId ?? "closed"}
      open={keywordId != null || movieId != null}
      onCancel={onClose}
      footer={null}
      width={1120}
      centered
      title={t("topPostsTitle", {
        n: String(TOP_POSTS_LIMIT),
        keyword: label ?? "",
      })}
      destroyOnHidden
      className="top-posts-modal"
      styles={{
        root: {
          maxHeight: "90vh",
        },
        body: {
          maxHeight: "calc(90vh - 110px)",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          paddingTop: 16,
        },
      }}
    >
      <div className="mb-4 flex shrink-0 flex-wrap items-start justify-between gap-3">
        <Hint text={t("topPostsDesc")} />
        {showCommentsButton ? (
          <Button
            type="primary"
            icon={<MessageOutlined />}
            loading={runCommentsBulk.isPending}
            onClick={() =>
              runCommentsBulk.mutate(
                commentTargets.map((post) => ({
                  platform: post.platform,
                  postId: post.id,
                })),
              )
            }
          >
            {t("fetchCommentsTopPosts", { n: String(commentTargets.length) })}
          </Button>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-auto pr-1">
        {isError ? (
          <ErrorState
            message={t("loadFailed")}
            onRetry={() => {
              void refetch();
            }}
            retryLabel={t("retry")}
          />
        ) : (
          <DataTable<Post>
            rowKey="id"
            loading={isLoading}
            dataSource={items}
            className="data-table-roomy"
            pagination={{
              pageSize: 20,
              hideOnSinglePage: true,
              showTotal: (total) => t("postsTotal", { n: total.toLocaleString() }),
              showSizeChanger: false,
            }}
            locale={{ emptyText: emptyState }}
            mobile={{
              empty: emptyState,
            }}
            columns={columns}
          />
        )}
      </div>
    </Modal>
  );
}
