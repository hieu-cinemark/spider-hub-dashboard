"use client";

import { Column } from "@ant-design/plots";
import { memo, useMemo } from "react";
import type { JobTask } from "@/lib/types";
import { useColorTheme } from "@/theme/ThemeProvider";

const STATUS_KEYS = ["done", "failed", "skipped"] as const;
type FinishedStatus = (typeof STATUS_KEYS)[number];

/*** Font mono của app (JetBrains Mono) cho chữ trong biểu đồ canvas. ***/
const CHART_FONT = "var(--font-jetbrains), ui-monospace, monospace";

/**
 * Canvas không đọc được biến CSS, nên lặp lại giá trị token --ok/--warn/--danger/
 * --muted/--line trong globals.css theo từng theme: xanh = xong, đỏ = lỗi,
 * hổ phách = bỏ qua (cùng nghĩa với StatusBadge).
 */
const CHART_PALETTE = {
  light: { done: "#0a6b1e", failed: "#b3261e", skipped: "#8a5300", text: "#4c6152", grid: "#cbd4c4" },
  dark: { done: "#39ff14", failed: "#ff6b5e", skipped: "#ffb000", text: "#8b9c90", grid: "#1f2a23" },
} as const;

/*** Tick nguyên cho trục Y (số job không thể lẻ): 0..max theo bước nguyên. ***/
function integerTicks(min: number, max: number, count: number): number[] {
  const low = Math.max(0, Math.floor(min));
  const high = Math.max(1, Math.ceil(max));
  const step = Math.max(1, Math.ceil((high - low) / Math.max(1, count - 1)));
  const ticks: number[] = [];
  for (let value = low; value < high + step; value += step) {
    ticks.push(value);
    if (value >= high) {
      break;
    }
  }
  return ticks;
}

function hourLabel(epochSeconds: number): string {
  const d = new Date(epochSeconds * 1000);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}h`;
}

// Finished jobs bucketed by the local hour they ended, stacked by outcome -
// a wall of red in one hour reads instantly, where the same thing in the
// history table is 20 rows of scrolling.
function JobResultsChart({ history, labels }: { history: JobTask[]; labels: Record<FinishedStatus, string> }) {
  const { theme } = useColorTheme();
  const isDark = theme === "dark";
  const palette = isDark ? CHART_PALETTE.dark : CHART_PALETTE.light;

  const data = useMemo(() => {
    const buckets = new Map<number, Record<FinishedStatus, number>>();
    for (const job of history) {
      if (!job.finished_at || !(STATUS_KEYS as readonly string[]).includes(job.status)) continue;
      const hour = Math.floor(job.finished_at / 3600) * 3600;
      const row = buckets.get(hour) ?? { done: 0, failed: 0, skipped: 0 };
      row[job.status as FinishedStatus] += 1;
      buckets.set(hour, row);
    }
    return [...buckets.entries()]
      .sort(([a], [b]) => a - b)
      .flatMap(([hour, counts]) =>
        STATUS_KEYS.map((status) => ({
          hour: hourLabel(hour),
          status: labels[status],
          count: counts[status],
        })),
      );
  }, [history, labels]);

  return (
    <Column
      data={data}
      xField="hour"
      yField="count"
      colorField="status"
      stack
      scale={{
        color: {
          domain: [labels.done, labels.failed, labels.skipped],
          range: [palette.done, palette.failed, palette.skipped],
        },
        y: { nice: true, domainMin: 0, tickMethod: integerTicks },
      }}
      style={{ maxWidth: 40 }}
      insetTop={12}
      theme={{ type: isDark ? "classicDark" : "classic" }}
      axis={{
        y: {
          title: false,
          grid: true,
          gridStroke: palette.grid,
          labelFill: palette.text,
          labelFontFamily: CHART_FONT,
          labelFontSize: 11,
        },
        x: {
          title: false,
          labelAutoHide: true,
          labelAutoRotate: false,
          labelFill: palette.text,
          labelFontFamily: CHART_FONT,
          labelFontSize: 11,
        },
      }}
      interaction={{ tooltip: { shared: true } }}
      legend={{
        color: {
          position: "top",
          itemLabelFill: palette.text,
          itemLabelFontFamily: CHART_FONT,
          itemLabelFontSize: 11,
        },
      }}
      height={220}
    />
  );
}

export default memo(JobResultsChart);
