"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import Hint, { SHORT_DESC_MAX } from "./Hint";

/** Tiền tố user@host của mọi prompt trong app - một chỗ, không lặp chuỗi. */
const PROMPT_USER = "spider@hub";

/**
 * Biến đường dẫn trang thành dạng prompt shell: "/jobs" -> "~/jobs".
 * Trang gốc thành "~".
 */
function toPromptPath(path: string): string {
  if (!path || path === "/") {
    return "~";
  }
  return `~${path}`;
}

/**
 * Tiêu đề trang dạng prompt terminal: `spider@hub:~/jobs $` kèm con trỏ
 * nhấp nháy.
 *
 * Prompt là cách hiển thị, còn tiêu đề thật nằm ở `aria-label` - trình
 * đọc màn hình nghe "Queue" chứ không nghe "spider at hub tilde slash
 * queue". Con trỏ là phần trang trí duy nhất và tắt được: CSS tắt nó khi
 * người dùng bật prefers-reduced-motion, và nút hiệu ứng tắt mọi hoạt ảnh.
 */
export default function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  const pathname = usePathname();
  const promptPath = toPromptPath(pathname);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <h2 className="term-prompt m-0" aria-label={title}>
          <span aria-hidden className="term-prompt-user">
            {PROMPT_USER}:
          </span>
          <span aria-hidden className="term-prompt-path">
            {promptPath}
          </span>
          <span aria-hidden className="term-prompt-user">
            $
          </span>
          <span aria-hidden className="term-cursor" />
        </h2>
        {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
      </div>
      {description ? (
        <p className="m-0 flex max-w-3xl items-start gap-1.5 text-[12.5px] leading-relaxed text-[var(--muted)]">
          <span className="shrink-0 text-[var(--accent-deep)]" aria-hidden>
            #
          </span>
          <span className="min-w-0">{description}</span>
          {description.length > SHORT_DESC_MAX ? <Hint text={description} /> : null}
        </p>
      ) : null}
    </div>
  );
}
