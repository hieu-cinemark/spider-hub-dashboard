"use client";

import {
  AlertOutlined,
  CheckCircleOutlined,
  DownOutlined,
  PauseOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Alert, Button, Empty, Input, Segmented, Tooltip, Typography } from "antd";
import { useEffect, useMemo, useRef, useState, type UIEvent } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import StatCard from "@/components/StatCard";
import CopyButton from "@/components/ui/CopyButton";
import StatusBadge from "@/components/ui/StatusBadge";
import { useQueryRecord } from "@/hooks/useQueryParam";
import { useLogTail } from "@/hooks/useLogTail";
import { useTranslation } from "@/i18n/LocaleProvider";
import { DEFAULT_LOG_LINES, LOG_LINE_OPTIONS, REFRESH_INTERVAL_MS } from "@/lib/constants";
import {
  formatLogClock,
  isFailureLevel,
  isNoisyLog,
  parseLogLines,
  summarizeCrawlHealth,
  type LogLevel,
  type ParsedLogLine,
} from "@/lib/logParser";
import { formatErrorCount, formatWarningCount } from "@/lib/format";
import { platformLabel, PLATFORM_META } from "@/lib/platform";
import { formatVnClock } from "@/lib/vnTime";

type SeverityTab = "all" | "error" | "warning" | "info";

/** Một dòng đã qua bộ lọc, kèm số thứ tự gốc trong log để cột index không nhảy. */
interface StreamRow {
  line: ParsedLogLine;
  ordinal: number;
}

const LOG_QUERY = { level: "all", platform: "all", lines: String(DEFAULT_LOG_LINES), q: "" };

/** Số dòng tối đa đổ vào khung terminal - cuộn được, nhưng không nhồi cả nghìn dòng vào DOM. */
const MAX_STREAM_ROWS = 200;

/**
 * Khoảng cách (px) từ đáy khung còn được coi là "đang ở cuối". Cuộn lên quá
 * ngưỡng này thì dừng bám đuôi; cuộn về lại trong ngưỡng thì bám tiếp.
 */
const FOLLOW_BOTTOM_THRESHOLD = 24;

/*** Nhãn level hiện trong cột `.term-line-level`: "warn" cho gọn, còn lại giữ nguyên tên. ***/
function levelLabel(level: LogLevel | null): string {
  if (!level) {
    return "—";
  }
  if (level === "warning") {
    return "warn";
  }
  return level;
}

/*** Khoá React cho một dòng log: không có id riêng nên dùng mốc giờ + độ dài + đầu nội dung. ***/
function logRowKey(row: ParsedLogLine): string {
  return `x-${row.timestamp ?? "x"}-${row.raw.length}-${row.raw.slice(0, 24)}`;
}

/*** Đường dẫn log gọn để hiện trên thanh tiêu đề cửa sổ: hai đoạn cuối của source. ***/
function sourcePath(source: string | undefined): string {
  if (!source) {
    return "";
  }
  return source.split("/").slice(-2).join("/");
}

export default function LogSummary({ kind, sourceLabel }: { kind: "spider-hub" | "ingest"; sourceLabel: string }) {
  const { t } = useTranslation();
  const [query, setQuery] = useQueryRecord(LOG_QUERY);
  const parsedLines = Number(query.lines);
  const lineCount = (LOG_LINE_OPTIONS as readonly number[]).includes(parsedLines) ? parsedLines : DEFAULT_LOG_LINES;
  const severity = (["all", "error", "warning", "info"] as const).includes(query.level as SeverityTab)
    ? (query.level as SeverityTab)
    : "all";
  const platform = query.platform || "all";
  const search = query.q;
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  // Bám đuôi = tự cuộn xuống dòng mới nhất. Người dùng cuộn lên thì tạm dừng.
  const [followTail, setFollowTail] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Manual refresh only — no live stream polling.
  const { data, error, isFetching, dataUpdatedAt, refetch } = useLogTail(kind, lineCount, false, REFRESH_INTERVAL_MS.logs, true);

  const parsed = useMemo(() => parseLogLines(data?.lines ?? []), [data?.lines]);
  const health = useMemo(() => summarizeCrawlHealth(parsed.filter((line) => !isNoisyLog(line))), [parsed]);

  const platformOptions = useMemo(() => {
    const names = new Set<string>();
    for (const line of parsed) {
      if (line.platform && line.platform !== "system") {
        names.add(line.platform);
      }
    }
    return Array.from(names).sort();
  }, [parsed]);

  // Giữ đúng thứ tự log (cũ -> mới) để dòng mới nhất nằm ở đáy khung, giống
  // một cửa sổ tail thật; auto-scroll sẽ đưa mắt xuống dòng vừa tới.
  // `ordinal` là vị trí của dòng trong toàn bộ log đã đọc - dùng làm số thứ tự
  // hiển thị, để bộ lọc chỉ làm thưa số chứ không đánh số lại từ đầu.
  const rows = useMemo<StreamRow[]>(() => {
    const needle = search.trim().toLowerCase();
    const matched: StreamRow[] = [];
    parsed.forEach((line, ordinal) => {
      if (isNoisyLog(line)) {
        return;
      }
      if (severity === "error" && !isFailureLevel(line.level)) {
        return;
      }
      if (severity === "warning" && line.level !== "warning") {
        return;
      }
      if (severity === "info" && line.level !== "info" && line.level !== "debug") {
        return;
      }
      if (platform !== "all" && line.platform !== platform) {
        return;
      }
      if (needle && !line.raw.toLowerCase().includes(needle)) {
        return;
      }
      matched.push({ line, ordinal: ordinal + 1 });
    });
    return matched.slice(-MAX_STREAM_ROWS);
  }, [parsed, severity, platform, search]);

  // Dòng mới tới: nếu đang bám đuôi thì nhảy xuống đáy khung.
  useEffect(() => {
    if (!followTail) {
      return;
    }
    const pane = scrollRef.current;
    if (!pane) {
      return;
    }
    pane.scrollTop = pane.scrollHeight;
  }, [rows, followTail]);

  const platformIssues = Object.entries(health.byPlatform).filter(
    ([, row]) => row.errors > 0 || row.warnings > 0,
  );

  // Lần tải đầu chưa có dữ liệu thì hiện khối chờ; mọi lúc khác đều hiện danh
  // sách (kể cả khi đang tải lại - khung log không được nhảy về trạng thái trắng).
  const showStream = data !== undefined || !isFetching;

  /*** Người dùng cuộn: lên khỏi đáy thì tạm dừng bám đuôi, về đáy thì bám lại. ***/
  function handlePaneScroll(event: UIEvent<HTMLDivElement>): void {
    const pane = event.currentTarget;
    const distanceToBottom = pane.scrollHeight - pane.scrollTop - pane.clientHeight;
    if (distanceToBottom > FOLLOW_BOTTOM_THRESHOLD) {
      if (followTail) {
        setFollowTail(false);
      }
      return;
    }
    if (!followTail) {
      setFollowTail(true);
    }
  }

  /*** Bật/tắt bám đuôi bằng nút trên thanh cửa sổ; bật lại thì effect cuộn ngay xuống đáy. ***/
  function toggleFollowTail(): void {
    setFollowTail(!followTail);
  }

  /*** Khoảng mốc giờ đọc được trên thanh cửa sổ. ***/
  function updatedLabel(): string {
    if (!dataUpdatedAt) {
      return "";
    }
    return t("statsUpdatedAt", { time: formatVnClock(dataUpdatedAt) });
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="filter-bar">
        <Segmented
          size="small"
          value={severity}
          onChange={(value) => setQuery({ level: value as SeverityTab })}
          options={[
            { value: "all", label: t("logSeverityAll") },
            { value: "error", label: t("logSeverityError") },
            { value: "warning", label: t("logSeverityWarning") },
            { value: "info", label: t("logPresetInfo") },
          ]}
        />
        {/* Trên 390px danh sách platform có thể dài hơn khung: cho cuộn ngang
            thay vì đẩy bộ lọc kế bên tràn ra ngoài màn hình. */}
        <div className="filter-bar-scroll min-w-0">
          <Segmented
            size="small"
            value={platform}
            onChange={(value) => setQuery({ platform: String(value) })}
            options={[
              { value: "all", label: t("logPlatformFilter") },
              ...platformOptions.map((name) => ({
                value: name,
                label: PLATFORM_META[name] ? platformLabel(name) : name,
              })),
            ]}
          />
        </div>
        <Input.Search
          allowClear
          size="small"
          className="max-w-[260px]"
          placeholder={t("logSearchPlaceholder")}
          defaultValue={search}
          onSearch={(value) => setQuery({ q: value })}
          onChange={(event) => {
            if (!event.target.value) {
              setQuery({ q: "" });
            }
          }}
        />
        <Segmented
          size="small"
          value={lineCount}
          onChange={(value) => setQuery({ lines: String(value) })}
          options={LOG_LINE_OPTIONS.map((amount) => ({ label: String(amount), value: amount }))}
        />
        <div className="ml-auto flex min-w-0 items-center gap-2">
          <Typography.Text type="secondary" className="hidden min-w-0 text-xs xl:inline">
            {sourceLabel}
            {data?.ok ? ` · ${sourcePath(data.source)}` : ` · ${t("logFileNotFound")}`}
            {dataUpdatedAt ? ` · ${updatedLabel()}` : ""}
          </Typography.Text>
          <Button type="primary" icon={<ReloadOutlined />} loading={isFetching} onClick={() => refetch()}>
            {t("refresh")}
          </Button>
        </div>
      </div>

      {error ? (
        <Alert
          type="error"
          showIcon
          title={t("loadFailed")}
          description={error.message}
          action={
            <Button size="small" onClick={() => refetch()}>
              {t("retry")}
            </Button>
          }
        />
      ) : null}
      {data && !data.ok ? (
        <Alert type="warning" showIcon title={t("logFileNotReachableTitle")} description={t("logFileNotReachableDesc")} />
      ) : null}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title={t("logSummaryErrors")}
          value={health.errorCount}
          loading={isFetching && !data}
          icon={<AlertOutlined />}
          tone={health.errorCount > 0 ? "danger" : undefined}
        />
        <StatCard
          title={t("logSummaryWarnings")}
          value={health.warningCount}
          loading={isFetching && !data}
          icon={<WarningOutlined />}
          tone={health.warningCount > 0 ? "warning" : undefined}
        />
        <StatCard
          title={t("logSummaryScanned")}
          value={parsed.length}
          loading={isFetching && !data}
          icon={<ReloadOutlined />}
        />
        <StatCard
          title={t("logSummaryPlatforms")}
          value={platformIssues.length}
          loading={isFetching && !data}
          icon={<CheckCircleOutlined />}
          tone={platformIssues.length > 0 ? "warning" : undefined}
          hint={health.errorCount === 0 && health.warningCount === 0 ? t("logSummaryHealthy") : undefined}
        />
      </div>

      {platformIssues.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5">
          {platformIssues.map(([name, row], index) => (
            <span key={name} className="inline-flex items-center gap-2">
              {index > 0 ? (
                <span className="text-[var(--muted)]" aria-hidden>
                  |
                </span>
              ) : null}
              <button
                type="button"
                className="cursor-pointer"
                onClick={() =>
                  setQuery({
                    platform: name,
                    level: row.errors > 0 ? "error" : "warning",
                    q: "",
                  })
                }
              >
                <StatusBadge tone={row.errors > 0 ? "danger" : "warning"}>
                  {PLATFORM_META[name] ? platformLabel(name) : name} ·{" "}
                  {row.errors > 0 ? formatErrorCount(row.errors, t) : formatWarningCount(row.warnings, t)}
                </StatusBadge>
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <DashboardCard
        title={
          <CardHeading
            icon={health.errorCount > 0 ? <AlertOutlined /> : <CheckCircleOutlined />}
            title={t("logSummaryRecentIssues")}
            desc={t("logSummaryDesc")}
          />
        }
      >
        <div className="term-window h-[60vh] max-h-[560px] min-h-[300px]">
          <div className="term-window-bar">
            <span className="truncate-1 text-[var(--ink-soft)]" title={data?.source ?? sourceLabel}>
              {t("logWindowTitle")}
            </span>
            <span className="truncate-1" title={sourceLabel}>
              {data?.ok ? sourcePath(data.source) || sourceLabel : t("logFileNotFound")}
            </span>
            <span className="tabular-nums">{t("logTimeRange", { n: rows.length })}</span>
            <span className="ml-auto flex items-center gap-2">
              <StatusBadge tone={followTail ? "ok" : "warning"}>
                {followTail ? `[ ${t("logFollowTail")} ]` : `[ ${t("logFollowPaused")} ]`}
              </StatusBadge>
              <Tooltip title={t("logAutoScrollHint")}>
                <Button
                  size="small"
                  icon={followTail ? <PauseOutlined /> : <PlayCircleOutlined />}
                  onClick={toggleFollowTail}
                  aria-label={followTail ? t("logPauseScroll") : t("logResumeScroll")}
                  aria-pressed={followTail}
                >
                  {followTail ? t("logPauseScroll") : t("logResumeScroll")}
                </Button>
              </Tooltip>
            </span>
          </div>

          <div
            className="term-scroll"
            ref={scrollRef}
            onScroll={handlePaneScroll}
            role="log"
            aria-label={t("logWindowTitle")}
          >
            {isFetching && !data ? (
              <div className="flex flex-col gap-2" aria-busy="true">
                {Array.from({ length: 6 }).map((_, index) => (
                  <div key={index} className="skel-block h-4" style={{ width: `${92 - index * 9}%` }} />
                ))}
              </div>
            ) : null}

            {showStream ? (
              rows.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
                  <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("logWindowEmpty")} />
                </div>
              ) : (
                rows.map(({ line: row, ordinal }) => {
                  const rowKey = logRowKey(row);
                  const hasDetails = row.continuations.length > 0 || row.raw.length > row.message.length;
                  const isExpanded = expandedKey === rowKey;
                  const levelClass = row.level ? `term-line--${row.level}` : "";
                  return (
                    <div key={rowKey}>
                      <div
                        className={`term-line group !grid-cols-[4ch_8ch_8ch_minmax(0,1fr)] sm:!grid-cols-[5ch_9ch_8ch_minmax(0,1fr)] ${levelClass}`}
                      >
                        <span className="term-line-index select-none" aria-hidden>
                          {String(ordinal).padStart(3, "0")}
                        </span>
                        <span className="term-line-clock">{formatLogClock(row.timestamp) || "—"}</span>
                        <span className="term-line-level">{levelLabel(row.level)}</span>
                        <span className="term-line-message flex min-w-0 items-start gap-1.5">
                          <span className="min-w-0 flex-1" title={row.raw}>
                            {row.message || " "}
                          </span>
                          <span className="flex shrink-0 items-center gap-0.5 opacity-100 sm:opacity-0 sm:transition-opacity sm:group-focus-within:opacity-100 sm:group-hover:opacity-100">
                            <CopyButton value={row.raw} label={t("logCopyMessage")} />
                            {hasDetails ? (
                              <Tooltip title={isExpanded ? t("hideDetails") : t("logTechnicalDetails")}>
                                <Button
                                  type="text"
                                  size="small"
                                  className="!px-1"
                                  aria-label={t("logTechnicalDetails")}
                                  aria-expanded={isExpanded}
                                  icon={<DownOutlined rotate={isExpanded ? 180 : 0} />}
                                  onClick={() => setExpandedKey(isExpanded ? null : rowKey)}
                                />
                              </Tooltip>
                            ) : null}
                          </span>
                        </span>
                      </div>
                      {isExpanded ? (
                        <div className="mb-1 flex flex-col gap-2 border-l border-[var(--line-strong)] py-1.5 pl-3">
                          {row.logger ? (
                            <div className="font-mono text-[11.5px] text-[var(--muted)]">
                              {t("logSource")}: {row.logger}
                            </div>
                          ) : null}
                          {row.continuations.length > 0 ? (
                            <pre className="max-h-[280px] overflow-auto rounded-md border border-[var(--line)] bg-[var(--paper-deep)] p-2.5 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-[var(--ink-soft)]">
                              {row.continuations.join("\n")}
                            </pre>
                          ) : null}
                          <div>
                            <div className="mb-1 text-[11.5px] font-semibold tracking-wide text-[var(--muted)] uppercase">
                              {t("logRawLine")}
                            </div>
                            <pre className="max-h-[220px] overflow-auto rounded-md border border-[var(--line)] bg-[var(--paper-deep)] p-2.5 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap text-[var(--ink-soft)]">
                              {row.raw}
                            </pre>
                          </div>
                        </div>
                      ) : null}
                    </div>
                  );
                })
              )
            ) : null}

            {rows.length > 0 ? (
              <div className="mt-1 flex items-center gap-1.5 px-1 text-[11.5px] text-[var(--muted)]">
                <span className="term-cursor" aria-hidden />
                <span>{followTail ? t("logFollowTail") : t("logFollowPaused")}</span>
              </div>
            ) : null}
          </div>
        </div>
      </DashboardCard>
    </div>
  );
}
