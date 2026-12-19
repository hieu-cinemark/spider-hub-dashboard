"use client";

import { HeartOutlined, LinkOutlined, MessageOutlined } from "@ant-design/icons";
import { Button, Empty, List, Modal, Tag, Typography } from "antd";
import EngagementMetrics from "@/components/EngagementMetrics";
import CopyButton from "@/components/ui/CopyButton";
import { ErrorState } from "@/components/ui/EmptyState";
import { PostMediaHero, UserAvatar } from "@/components/UserAvatar";
import SharedPostCard from "@/components/SharedPostCard";
import { useComments, useRunComments } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import { COMMENT_SUPPORTED_PLATFORMS } from "@/lib/constants";
import { formatRelativeTime } from "@/lib/format";
import PlatformBadge from "@/components/PlatformBadge";
import type { Post } from "@/lib/types";
import { formatVnDateTime } from "@/lib/vnTime";

/**
 * Phần bình luận trong modal chi tiết bài: nút xếp hàng cào bình luận và
 * danh sách bình luận đã có (kèm trích dẫn bình luận cha khi là reply).
 */
function CommentsSection({ post }: { post: Post }) {
  const { t } = useTranslation();
  const { data: comments, isLoading, isError, refetch } = useComments(post.id);
  const runComments = useRunComments();

  return (
    <div className="flex flex-col gap-3 border-t border-[var(--line)] pt-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography.Text strong className="text-[15px]">
          {t("commentsTitle")}
        </Typography.Text>
        <Button loading={runComments.isPending} onClick={() => runComments.mutate({ platform: post.platform, postId: post.id })}>
          {t("fetchComments")}
        </Button>
      </div>
      {isError ? (
        <ErrorState
          message={t("loadFailed")}
          onRetry={() => {
            void refetch();
          }}
          retryLabel={t("retry")}
        />
      ) : null}
      <List
        loading={isLoading}
        dataSource={comments ?? []}
        locale={{ emptyText: <Empty description={t("noCommentsYet")} image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
        split={false}
        renderItem={(comment) => (
          <div
            key={comment.id}
            className={`modal-comment ${comment.parent_external_id ? "modal-comment-reply" : ""}`}
          >
            {comment.parent_external_id && (
              <span className="modal-comment-quote">
                {comment.parent_author_name || comment.parent_message
                  ? t("inReplyTo", {
                      author: comment.parent_author_name || "—",
                      text: comment.parent_message || "",
                    })
                  : t("inReplyToUnknown")}
              </span>
            )}
            <div className="flex items-center gap-2.5">
              <UserAvatar src={comment.author_profile_picture} name={comment.author_name} size={28} />
              <span className="cell-primary truncate-1 !font-semibold" title={comment.author_name ?? undefined}>
                {comment.author_name || "—"}
              </span>
              <span className="cell-meta ml-auto shrink-0">{formatRelativeTime(comment.scraped_at, t)}</span>
            </div>
            <p className="modal-comment-body">{comment.message || "—"}</p>
            {(comment.reactions_count > 0 || comment.replies_count > 0) && (
              <div className="metric-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, auto))" }}>
                <span className="metric-item">
                  <HeartOutlined />
                  {comment.reactions_count.toLocaleString()}
                </span>
                <span className="metric-item">
                  <MessageOutlined />
                  {comment.replies_count.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        )}
      />
    </div>
  );
}

/**
 * Modal chi tiết một bài viết: nội dung, media, số liệu tương tác, siêu dữ
 * liệu kỹ thuật và phần bình luận. Đóng modal là trả `post = null`.
 */
export default function PostDetailModal({ post, onClose }: { post: Post | null; onClose: () => void }) {
  const { t } = useTranslation();

  return (
    <Modal
      key={post?.id}
      open={post !== null}
      onCancel={onClose}
      footer={null}
      title={t("postDetail")}
      width={680}
      destroyOnHidden
      centered
      styles={{ body: { maxHeight: "78vh", overflowY: "auto" } }}
    >
      {post && (
        <div className="modal-section">
          <div className="modal-meta-row">
            <PlatformBadge platform={post.platform} size={22} />
            {post.movie_title ? (
              <Tag title={post.movie_title} className="!m-0">
                {post.movie_title}
              </Tag>
            ) : null}
            {post.keyword ? (
              <Tag title={post.keyword} className="!m-0">
                {post.keyword}
              </Tag>
            ) : null}
          </div>

          {post.author ? (
            <div className="mt-4 mb-4 flex items-center gap-2.5">
              <UserAvatar name={post.author} size={34} />
              <div className="cell-primary truncate-1 text-[15px]" title={post.author}>
                {post.author}
              </div>
            </div>
          ) : null}

          <PostMediaHero mediaUrl={post.media_url} mediaType={post.media_type} alt={post.content} />

          <p className="modal-post-body mt-4">{post.content || "—"}</p>
          <div className="mt-4">
            <SharedPostCard quoted={post.quoted} />
          </div>

          <div className="modal-stats mt-5">
            <EngagementMetrics likes={post.like_count} replies={post.reply_count} reposts={post.repost_count} />
          </div>

          <div className="mt-5 mb-1 flex flex-wrap items-center justify-between gap-2 text-[13px] text-[var(--muted)]">
            <span>
              {t("columnScraped")} · {formatRelativeTime(post.scraped_at, t)}
            </span>
            {post.url && (
              <a href={post.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[var(--accent)]">
                <LinkOutlined /> {t("openOriginal")}
              </a>
            )}
          </div>

          <div className="border-t border-[var(--line)] pt-5">
            <div className="mb-3 text-[11.5px] font-semibold uppercase tracking-wide text-[var(--muted)]">
              {t("accountTechnicalSection")}
            </div>
            <div className="detail-list">
              <div className="detail-row">
                <span className="detail-row-label">{t("columnRecordId")}</span>
                <span className="detail-row-value detail-row-value-mono">
                  <span className="inline-flex items-center gap-1.5">
                    {post.id}
                    <CopyButton value={post.id} />
                  </span>
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-row-label">External ID</span>
                <span className="detail-row-value detail-row-value-mono">
                  <span className="inline-flex items-center gap-1.5">
                    {post.external_id}
                    <CopyButton value={post.external_id} />
                  </span>
                </span>
              </div>
              <div className="detail-row">
                <span className="detail-row-label">{t("columnPostedAt")}</span>
                <span className="detail-row-value">
                  {post.posted_at ? formatVnDateTime(post.posted_at) : "—"}
                </span>
              </div>
            </div>
          </div>

          {(COMMENT_SUPPORTED_PLATFORMS as readonly string[]).includes(post.platform) ? (
            <CommentsSection post={post} />
          ) : (
            <Typography.Text type="secondary" className="text-sm">
              {t("commentsUnavailable")}
            </Typography.Text>
          )}
        </div>
      )}
    </Modal>
  );
}
