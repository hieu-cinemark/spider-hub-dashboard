"use client";

import { PlayCircleOutlined, UserOutlined } from "@ant-design/icons";
import { useMemo, useState } from "react";
import { isVideoMediaType, postPreviewUrl } from "@/lib/media";

/**
 * Nền chữ cái đầu của avatar không có ảnh.
 *
 * Mười sắc cố định trước đây là bảng màu trang trí tự do. Nay chỉ dùng các
 * token ngữ nghĩa của app (nhấn / cảnh báo / lỗi / thông tin), mỗi sắc pha
 * cùng một bậc nền - đủ tách các tài khoản khác nhau mà không đưa màu lạ
 * vào bảng điều khiển.
 */
const FALLBACK_PALETTE: { bg: string; fg: string }[] = [
  { bg: "color-mix(in srgb, var(--accent) 22%, var(--paper-deep))", fg: "var(--ink)" },
  { bg: "color-mix(in srgb, var(--info) 22%, var(--paper-deep))", fg: "var(--ink)" },
  { bg: "color-mix(in srgb, var(--warn) 22%, var(--paper-deep))", fg: "var(--ink)" },
  { bg: "color-mix(in srgb, var(--danger) 22%, var(--paper-deep))", fg: "var(--ink)" },
  { bg: "color-mix(in srgb, var(--accent-deep) 34%, var(--paper-deep))", fg: "var(--ink)" },
  { bg: "color-mix(in srgb, var(--muted) 28%, var(--paper-deep))", fg: "var(--ink)" },
];

function initialFrom(name?: string | null): string {
  const trimmed = (name ?? "").trim();
  if (!trimmed) return "";
  return trimmed.charAt(0).toUpperCase();
}

function paletteFor(name: string): { bg: string; fg: string } {
  let hash = 2166136261;
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return FALLBACK_PALETTE[Math.abs(hash) % FALLBACK_PALETTE.length];
}

export function UserAvatar({
  src,
  name,
  size = 32,
}: {
  src?: string | null;
  name?: string | null;
  size?: number;
}) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const showImage = Boolean(src) && failedSrc !== src;
  const initial = initialFrom(name);
  const fallback = useMemo(() => paletteFor(name?.trim() || "?"), [name]);

  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold"
      style={{
        width: size,
        height: size,
        fontSize: Math.max(11, Math.round(size * 0.38)),
        backgroundColor: showImage ? "var(--paper-deep)" : fallback.bg,
        color: showImage ? "var(--ink-soft)" : fallback.fg,
      }}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- remote social CDNs, hide on error
        <img
          key={src ?? ""}
          src={src ?? ""}
          alt=""
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(src ?? "")}
        />
      ) : initial ? (
        <span className="leading-none">{initial}</span>
      ) : (
        <UserOutlined />
      )}
    </span>
  );
}

export function PostMediaThumb({
  mediaUrl,
  mediaType,
  alt,
  size = 96,
}: {
  mediaUrl?: string | null;
  mediaType?: string | number | null;
  alt?: string | null;
  size?: number;
}) {
  const [failed, setFailed] = useState(false);
  const src = postPreviewUrl({ media_url: mediaUrl, media_type: mediaType });
  const video = isVideoMediaType(mediaType);
  if ((!src || failed) && !video) return null;
  const width = size;
  const height = Math.round(size * 1.15);

  return (
    <span
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper-deep)] text-[var(--ink-soft)]"
      style={{ width, height, fontSize: Math.round(size * 0.36) }}
    >
      {src && !failed ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt || ""}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover"
            onError={() => setFailed(true)}
          />
          {video ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/25 text-white">
              <PlayCircleOutlined />
            </span>
          ) : null}
        </>
      ) : (
        <PlayCircleOutlined />
      )}
    </span>
  );
}

export function PostMediaCover({
  mediaUrl,
  mediaType,
  alt,
}: {
  mediaUrl?: string | null;
  mediaType?: string | number | null;
  alt?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const src = postPreviewUrl({ media_url: mediaUrl, media_type: mediaType });
  const video = isVideoMediaType(mediaType);

  return (
    <div className="relative aspect-video w-full overflow-hidden bg-[var(--paper-deep)]">
      {src && !failed ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt || ""}
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            onError={() => setFailed(true)}
          />
          {video ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/20 text-3xl text-white">
              <PlayCircleOutlined />
            </span>
          ) : null}
        </>
      ) : (
        <span className="flex h-full w-full items-center justify-center text-3xl text-[var(--ink-soft)]">
          <PlayCircleOutlined />
        </span>
      )}
    </div>
  );
}

export function PostMediaHero({
  mediaUrl,
  mediaType,
  alt,
}: {
  mediaUrl?: string | null;
  mediaType?: string | number | null;
  alt?: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const src = postPreviewUrl({ media_url: mediaUrl, media_type: mediaType });
  const video = isVideoMediaType(mediaType);
  if ((!src || failed) && !video) return null;

  return (
    <div className="modal-media-frame relative">
      {src && !failed ? (
        <span className="relative inline-flex max-h-full max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt || ""}
            referrerPolicy="no-referrer"
            onError={() => setFailed(true)}
          />
          {video ? (
            <span className="pointer-events-none absolute inset-0 flex items-center justify-center text-3xl text-white">
              <PlayCircleOutlined />
            </span>
          ) : null}
        </span>
      ) : (
        <span className="flex h-40 w-full items-center justify-center text-3xl text-[var(--ink-soft)]">
          <PlayCircleOutlined />
        </span>
      )}
    </div>
  );
}
