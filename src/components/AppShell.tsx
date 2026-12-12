"use client";

import {
  CommentOutlined,
  DashboardOutlined,
  FileTextOutlined,
  LogoutOutlined,
  MenuFoldOutlined,
  MenuOutlined,
  MenuUnfoldOutlined,
  PlaySquareOutlined,
  SearchOutlined,
  SettingOutlined,
  ThunderboltOutlined,
  UnorderedListOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Badge, Button, Dropdown, Layout, Menu, Tooltip } from "antd";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import CommandPalette from "@/components/CommandPalette";
import Logo from "@/components/Logo";
import AlertsBell from "@/components/AlertsBell";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import ThemeToggle from "@/components/ThemeToggle";
import { useCrawlHealth } from "@/hooks/useCrawlHealth";
import { useKafkaLag, useJobsSnapshot, type JobsPollMode } from "@/hooks/useJobs";
import { prefetchSettings } from "@/hooks/useSettings";
import { useRefreshStatsOnJobFinish } from "@/hooks/useStats";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import { logout } from "@/lib/auth";
import { useColorTheme } from "@/theme/ThemeProvider";

const { Header, Sider, Content } = Layout;

/**
 * Ngưỡng backlog Kafka (số tin chưa xử lý) mà từ đó một hàng đợi bị coi là
 * "không thoát được" thay vì một đợt bình thường. Khớp với ngưỡng cảnh báo
 * trên card Kafka ở trang Overview.
 */
const KAFKA_LAG_WARN = 1_000;

/**
 * Độ rộng thanh bên. Số này sống ở đây và trong globals.css
 * (`.app-content-offset`); hai bên phải cùng một giá trị, nếu không vùng
 * nội dung sẽ chồng lên thanh bên.
 */
const SIDER_WIDTH = 208;
const SIDER_COLLAPSED_WIDTH = 56;

const COLLAPSE_STORAGE_KEY = "spider-hub-dashboard.sidebar-collapsed";
/** Same-tab notification that the collapse preference changed. */
const COLLAPSE_EVENT = "spider-hub-dashboard.sidebar-collapsed-change";

/**
 * The operator's sidebar preference lives in localStorage.
 *
 * It is read through `useSyncExternalStore` rather than an effect: the
 * server snapshot is always "expanded", and React swaps in the stored
 * value right after hydration - so the first paint is never a flash of the
 * wrong sidebar width, and no effect has to set state.
 */
function subscribeCollapsed(onChange: () => void) {
  window.addEventListener(COLLAPSE_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(COLLAPSE_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

function readCollapsed(): boolean {
  try {
    return window.localStorage.getItem(COLLAPSE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

type NavItem = {
  key: string;
  labelKey: TranslationKey;
  descKey: TranslationKey;
  icon: ReactNode;
  section: "ops" | "data" | "system";
};

const NAV_ITEMS: NavItem[] = [
  { key: "/", labelKey: "navOverview", descKey: "overviewPageDesc", icon: <DashboardOutlined />, section: "ops" },
  { key: "/jobs", labelKey: "navJobs", descKey: "jobsPageLead", icon: <ThunderboltOutlined />, section: "ops" },
  { key: "/posts", labelKey: "navPosts", descKey: "postsPageDesc", icon: <UnorderedListOutlined />, section: "data" },
  { key: "/comments", labelKey: "navComments", descKey: "commentsPageDesc", icon: <CommentOutlined />, section: "data" },
  { key: "/movies", labelKey: "navMovies", descKey: "moviesDesc", icon: <PlaySquareOutlined />, section: "data" },
  { key: "/logs", labelKey: "navLogs", descKey: "logsPageDesc", icon: <FileTextOutlined />, section: "system" },
  { key: "/settings", labelKey: "navSettings", descKey: "settingsPageDesc", icon: <SettingOutlined />, section: "system" },
];

/*** Đổi pathname hiện tại thành key của mục nav tương ứng. ***/
function pathToKey(pathname: string): string {
  const match = NAV_ITEMS.find((item) => item.key !== "/" && pathname.startsWith(item.key));
  return match?.key ?? "/";
}

/**
 * Một ô trong thanh trạng thái header: nhãn nhỏ viết hoa + giá trị mono.
 * Mỗi ô ngăn nhau bằng một đường kẻ dọc 1px, giống status bar của một
 * bàn điều khiển thật.
 */
function StatusBarItem({
  label,
  value,
  tone,
  onClick,
  title,
}: {
  label: string;
  value: ReactNode;
  tone?: "ok" | "warn" | "danger" | "info" | "idle";
  onClick?: () => void;
  title?: string;
}) {
  const color =
    tone === "ok"
      ? "var(--ok)"
      : tone === "warn"
        ? "var(--warn)"
        : tone === "danger"
          ? "var(--danger)"
          : tone === "info"
            ? "var(--info)"
            : "var(--ink)";

  const content = (
    <>
      <span className="status-bar-key">{label}</span>
      <span className="status-bar-value" style={{ color }}>
        {value}
      </span>
    </>
  );

  if (!onClick) {
    return (
      <span className="status-bar-item" title={title}>
        {content}
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="status-bar-item cursor-pointer rounded-sm bg-transparent text-left hover:bg-[color-mix(in_srgb,var(--accent)_8%,transparent)]"
    >
      {content}
    </button>
  );
}

/**
 * Thanh trạng thái của header: Kafka lag, số job đang chạy, số cảnh báo.
 *
 * Đây là phần "đọc nhanh" của bàn điều khiển: ba con số quyết định có cần
 * mở trang Logs / Queue hay không. Mỗi ô bấm được để nhảy thẳng tới nơi
 * xem chi tiết.
 */
function StatusBar({
  kafkaLag,
  runningCount,
  errorCount,
  warningCount,
}: {
  kafkaLag: number;
  runningCount: number;
  errorCount: number;
  warningCount: number;
}) {
  const { t } = useTranslation();
  const router = useRouter();

  const lagTone = kafkaLag >= KAFKA_LAG_WARN ? "danger" : kafkaLag > 0 ? "warn" : "ok";
  const jobTone = runningCount > 0 ? "ok" : "idle";
  const alertCount = errorCount + warningCount;
  const alertTone = errorCount > 0 ? "danger" : warningCount > 0 ? "warn" : "ok";

  return (
    <div className="status-bar" aria-label={t("termStatusLabel")} role="group">
      <StatusBarItem
        label={t("termKafkaLag")}
        tone={lagTone}
        value={kafkaLag.toLocaleString()}
        onClick={() => router.push("/jobs")}
        title={t("kafkaLagTitle")}
      />
      <StatusBarItem
        label={t("termRunningJobs")}
        tone={jobTone}
        value={runningCount}
        onClick={() => router.push("/jobs")}
        title={t("crawlQueueTitle")}
      />
      <StatusBarItem
        label={t("termWarnings")}
        tone={alertTone}
        value={alertCount > 0 ? alertCount : t("termAllClear")}
        onClick={() => router.push(errorCount > 0 ? "/logs?log=spider-hub&level=error" : "/logs")}
        title={t("alertsTitle")}
      />
    </div>
  );
}

export default function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const selected = pathToKey(pathname);

  // Trang vận hành poll nhanh; các trang dữ liệu poll chậm để không đánh
  // thức API mỗi 12 giây khi người dùng đang đọc bài viết.
  const jobsMode: JobsPollMode = selected === "/" || selected === "/jobs" ? "live" : "slow";
  const { data: jobs } = useJobsSnapshot(jobsMode);
  const { data: kafkaRows } = useKafkaLag();
  const { health } = useCrawlHealth(true);

  const runningCount = jobs?.running.length ?? 0;
  const queuedCount = jobs?.queued.length ?? 0;
  const kafkaLag = (kafkaRows ?? []).reduce((sum, row) => sum + (row.error ? 0 : (row.lag ?? 0)), 0);

  const queryClient = useQueryClient();
  const latestFinished = jobs?.history[0];
  useRefreshStatsOnJobFinish(
    latestFinished ? `${latestFinished.id}:${latestFinished.finished_at ?? ""}` : undefined,
  );

  // Once the current page has settled, quietly load Settings' data too.
  useEffect(() => {
    const run = () => prefetchSettings(queryClient);
    if (typeof window.requestIdleCallback === "function") {
      const id = window.requestIdleCallback(run, { timeout: 4000 });
      return () => window.cancelIdleCallback(id);
    }
    const id = window.setTimeout(run, 2000);
    return () => window.clearTimeout(id);
  }, [queryClient]);

  const runningLabel = jobs?.running[0]?.label || jobs?.queued[0]?.label || "";

  const [mobileOpen, setMobileOpen] = useState(false);

  // Restore the operator's own sidebar preference.
  const collapsed = useSyncExternalStore(subscribeCollapsed, readCollapsed, () => false);

  function toggleCollapsed() {
    const next = !collapsed;
    try {
      window.localStorage.setItem(COLLAPSE_STORAGE_KEY, next ? "1" : "0");
    } catch {
      /* storage unavailable - the preference just won't persist */
    }
    window.dispatchEvent(new Event(COLLAPSE_EVENT));
  }

  const [renderedPathname, setRenderedPathname] = useState(pathname);
  if (renderedPathname !== pathname) {
    setRenderedPathname(pathname);
    setMobileOpen(false);
  }

  const menuItems = useMemo(() => {
    const sections: { id: NavItem["section"]; labelKey: TranslationKey }[] = [
      { id: "ops", labelKey: "navSectionOps" },
      { id: "data", labelKey: "navSectionData" },
      { id: "system", labelKey: "navSectionSystem" },
    ];

    return sections.flatMap((section) => {
      const rows = NAV_ITEMS.filter((item) => item.section === section.id);
      return [
        {
          type: "group" as const,
          key: `section-${section.id}`,
          label: <span className="nav-section-label block">{t(section.labelKey)}</span>,
          children: rows.map((item) => {
            const href =
              item.key === "/logs" && health.errorCount > 0
                ? "/logs?log=spider-hub&level=error"
                : item.key;
            return {
              key: item.key,
              icon: item.icon,
              // Plain-text title: this is what the collapsed rail shows as a
              // tooltip (the label itself is a Link with a badge in it).
              title: t(item.labelKey),
              label: (
                <Link href={href} className="flex min-w-0 items-center justify-between gap-2">
                  <span className="truncate-1">{t(item.labelKey)}</span>
                  {item.key === "/logs" && health.errorCount > 0 ? (
                    <Badge size="small" count={health.errorCount} overflowCount={99} />
                  ) : item.key === "/jobs" && runningCount + queuedCount > 0 ? (
                    <Badge size="small" count={runningCount + queuedCount} overflowCount={99} />
                  ) : null}
                </Link>
              ),
            };
          }),
        },
      ];
    });
  }, [t, health.errorCount, runningCount, queuedCount]);

  /** Dựng toàn bộ thanh bên; dùng cho cả rail desktop và drawer mobile. */
  function renderNav(collapsedRail: boolean) {
    return (
      <div className="flex h-full min-h-0 flex-col">
        <div
          className={`flex shrink-0 items-center gap-2.5 border-b border-[var(--line)] px-3 py-3 ${
            collapsedRail ? "justify-center px-0" : ""
          }`}
        >
          <Logo size={26} />
          {!collapsedRail ? (
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-semibold tracking-tight text-[var(--ink)]">
                Spider Hub
              </div>
              <div className="truncate font-mono text-[9.5px] font-semibold tracking-[0.14em] text-[var(--muted)] uppercase">
                {t("appTagline")}
              </div>
            </div>
          ) : null}
        </div>

        <Menu
          mode="inline"
          inlineCollapsed={collapsedRail}
          selectedKeys={[selected]}
          className="!flex-1 !overflow-y-auto !border-none !bg-transparent"
          items={menuItems}
        />

        <div className="shrink-0 border-t border-[var(--line)] px-2 py-2">
          <Button
            type="text"
            size="small"
            block
            icon={collapsedRail ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
            onClick={toggleCollapsed}
            aria-label={collapsedRail ? t("expandSidebar") : t("collapseSidebar")}
            className="!text-[var(--muted)] hover:!text-[var(--ink)]"
          >
            {!collapsedRail ? t("collapseSidebar") : null}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Layout hasSider className="app-shell min-h-screen">
      {/* Rail desktop. Dưới 1024px nó bị CSS ẩn và thay bằng drawer trong
          header - bố cục không phụ thuộc vào breakpoint đo bằng JS. */}
      <Sider
        width={SIDER_WIDTH}
        collapsedWidth={SIDER_COLLAPSED_WIDTH}
        trigger={null}
        collapsed={collapsed}
        className="app-sider"
      >
        {renderNav(collapsed)}
      </Sider>

      {/* Mobile navigation drawer. */}
      {mobileOpen ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/70 lg:hidden"
            onClick={() => setMobileOpen(false)}
            aria-hidden
          />
          <div
            className="fixed inset-y-0 left-0 z-50 w-[248px] border-r border-[var(--line)] bg-[var(--sider)] lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label={t("openNavigation")}
          >
            {renderNav(false)}
          </div>
        </>
      ) : null}

      <Layout className={`app-content-offset ${collapsed ? "app-content-offset--collapsed" : ""}`} style={{ minWidth: 0 }}>
        <Header className="app-header sticky top-0 z-20 !px-3 sm:!px-4">
          <div className="flex min-w-0 items-center gap-2">
            <Button
              type="text"
              size="small"
              icon={<MenuOutlined />}
              onClick={() => setMobileOpen(true)}
              className="!-ml-1 shrink-0 lg:!hidden"
              aria-label={t("openNavigation")}
            />

            {/* Nhãn trang: tiêu đề prompt trong trang đã đủ nghĩa; header chỉ
                giữ một nhãn ngắn để tiết kiệm chiều cao. */}
            <span className="hidden shrink-0 font-mono text-[11px] font-semibold tracking-[0.1em] text-[var(--muted)] uppercase xl:inline">
              {t(NAV_ITEMS.find((item) => item.key === selected)?.labelKey ?? "navOverview")}
            </span>

            {/* Thanh trạng thái: chỉ hiện từ lg trở lên, vì dưới đó nó cần
                cả một dòng riêng và header sẽ cao gấp đôi. */}
            <div className="hidden min-w-0 flex-1 lg:block">
              <StatusBar
                kafkaLag={kafkaLag}
                runningCount={runningCount}
                errorCount={health.errorCount}
                warningCount={health.warningCount}
              />
            </div>

            <div className="ml-auto flex shrink-0 items-center gap-1">
              <EffectsToggle />
              <Tooltip title={`${t("termCommandPalette")} · ${t("termCommandShortcut")}`}>
                <Button
                  type="text"
                  size="small"
                  icon={<SearchOutlined />}
                  onClick={() => window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", ctrlKey: true }))}
                  aria-label={t("termCommandPalette")}
                />
              </Tooltip>
              <AlertsBell />
              <ThemeToggle />
              <LocaleSwitcher variant="light" />
              <Dropdown
                trigger={["click"]}
                menu={{
                  items: [
                    {
                      key: "logout",
                      icon: <LogoutOutlined />,
                      label: t("navLogout"),
                      onClick: () => logout(),
                    },
                  ],
                }}
              >
                <Button type="text" size="small" icon={<UserOutlined />} aria-label={t("navLogout")} />
              </Dropdown>
            </div>
          </div>

          {/* Dưới lg, thanh trạng thái xuống dòng riêng và cuộn ngang. */}
          <div className="status-scroll mt-1.5 flex min-w-0 items-center overflow-x-auto lg:hidden">
            <StatusBar
              kafkaLag={kafkaLag}
              runningCount={runningCount}
              errorCount={health.errorCount}
              warningCount={health.warningCount}
            />
            {runningLabel ? (
              <span className="ml-2 shrink-0 truncate text-[11px] text-[var(--muted)]">{runningLabel}</span>
            ) : null}
          </div>
        </Header>

        <Content className="page-canvas p-3 sm:p-4 lg:p-5">
          <div key={pathname} className="app-content mx-auto flex max-w-[1680px] flex-col gap-4">
            {children}
          </div>
        </Content>
      </Layout>

      <CommandPalette />
    </Layout>
  );
}

/**
 * Nút bật/tắt hiệu ứng nền. Đặt trên header vì đây là lựa chọn về trải
 * nghiệm (như theme), không phải một cài đặt nghiệp vụ trong trang Settings.
 */
function EffectsToggle() {
  const { t } = useTranslation();
  const { effects, toggleEffects } = useColorTheme();
  const isOn = effects === "on";

  return (
    <Tooltip title={isOn ? t("termEffectsOn") : t("termEffectsOff")}>
      <Button
        type="text"
        size="small"
        onClick={toggleEffects}
        aria-label={t("termToggleEffects")}
        aria-pressed={isOn}
        className={isOn ? "!text-[var(--accent-deep)]" : "!text-[var(--muted)]"}
      >
        {isOn ? "▦" : "▢"}
      </Button>
    </Tooltip>
  );
}
