"use client";

import { Collapse, Typography } from "antd";
import { useEffect, useMemo, useRef } from "react";
import { useTranslation } from "@/i18n/LocaleProvider";
import { formatLogClock, parseLogLines, type LogLevel } from "@/lib/logParser";
import type { TranslationKey } from "@/i18n/translations";
import type { RefreshStatus } from "@/lib/types";

const STATUS_KEY: Record<RefreshStatus, TranslationKey> = {
  idle: "refreshStatusIdle",
  running: "refreshStatusRunning",
  success: "refreshStatusSuccess",
  failed: "refreshStatusFailed",
};

/*** Nhãn level trong khung log nhỏ: chỉ chữ + màu token, không nền, không hex. ***/
function levelClassName(level: LogLevel | null): string {
  if (!level) {
    return "term-line--debug term-line-level";
  }
  return `term-line--${level} term-line-level`;
}

/*** Nhãn level rút gọn: structlog ghi "warning" nhưng người đọc log quen "warn". ***/
function levelText(level: LogLevel | null): string {
  if (!level) {
    return "—";
  }
  if (level === "warning") {
    return "warn";
  }
  return level;
}

export default function RefreshLogPanel({ lines, status }: { lines: string[]; status: RefreshStatus }) {
  const { t } = useTranslation();
  const containerRef = useRef<HTMLDivElement>(null);
  const parsed = useMemo(() => parseLogLines(lines), [lines]);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [parsed]);

  return (
    <Collapse
      size="small"
      defaultActiveKey={status === "running" ? ["log"] : []}
      items={[
        {
          key: "log",
          label: (
            <Typography.Text type="secondary" className="text-xs">
              {t(STATUS_KEY[status])} · {t(parsed.length === 1 ? "lineCount" : "lineCountPlural", { n: parsed.length })}
            </Typography.Text>
          ),
          children: (
            <div ref={containerRef} className="term-scroll h-[180px] max-h-[180px] rounded-[var(--radius-panel)] border border-[var(--line)]">
              {parsed.map((line, i) => (
                <div
                  key={`${line.timestamp ?? "x"}-${i}`}
                  className={`term-line !grid-cols-[9ch_6ch_minmax(0,1fr)] ${
                    line.level ? `term-line--${line.level}` : ""
                  }`}
                >
                  <span className="term-line-clock">{formatLogClock(line.timestamp) || "—"}</span>
                  <span className={levelClassName(line.level)}>{levelText(line.level)}</span>
                  <span className="term-line-message min-w-0" title={line.raw}>
                    {line.message || " "}
                    {line.continuations.length > 0 && (
                      <span className="mt-0.5 block text-[var(--muted)]">{line.continuations.join("\n")}</span>
                    )}
                  </span>
                </div>
              ))}
              {parsed.length === 0 && <span className="text-[var(--muted)]">{t("waitingForOutput")}</span>}
            </div>
          ),
        },
      ]}
    />
  );
}
