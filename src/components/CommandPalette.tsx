"use client";

import {
  CommentOutlined,
  DashboardOutlined,
  EnterOutlined,
  FileTextOutlined,
  MoonOutlined,
  PlaySquareOutlined,
  SettingOutlined,
  SunOutlined,
  ThunderboltOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { Input, Modal } from "antd";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";
import { useColorTheme } from "@/theme/ThemeProvider";

/** Một mục trong bảng lệnh. */
interface CommandItem {
  /** Định danh duy nhất, dùng cho key của danh sách và lựa chọn. */
  id: string;
  /** Nhãn hiển thị. */
  label: string;
  /** Nhóm hiển thị phía trên nhãn. */
  group: string;
  icon: ReactNode;
  /** Từ khoá thêm để tìm bằng tiếng Anh hoặc tiếng Việt đều khớp. */
  keywords: string;
  run: () => void;
}

/**
 * Bảng lệnh kiểu Ctrl/Cmd+K.
 *
 * Dùng Modal + Input sẵn có của antd - không thêm thư viện. Đóng/mở bằng
 * phím tắt toàn cục, điều hướng bằng mũi tên, chạy bằng Enter. Danh sách
 * luôn có ít nhất hai mục "hành động" nên bàn phím không cần chuột.
 */
export default function CommandPalette() {
  const { t } = useTranslation();
  const router = useRouter();
  const { toggleTheme, toggleEffects, effects } = useColorTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);

  // Ctrl+K / Cmd+K mở bảng lệnh; Esc đóng. `preventDefault` để trình duyệt
  // không mở thanh tìm kiếm của chính nó.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isPaletteKey = (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (isPaletteKey) {
        event.preventDefault();
        setOpen((previous) => !previous);
        setQuery("");
        setActiveIndex(0);
        return;
      }
      if (event.key === "Escape" && open) {
        event.preventDefault();
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  /** Nhảy tới một trang và đóng bảng lệnh. */
  const goTo = useCallback(
    (href: string) => {
      setOpen(false);
      router.push(href);
    },
    [router],
  );

  const items = useMemo<CommandItem[]>(() => {
    const pages: { key: string; href: string; labelKey: TranslationKey; icon: ReactNode; keywords: string }[] = [
      { key: "overview", href: "/", labelKey: "navOverview", icon: <DashboardOutlined />, keywords: "overview home dashboard stats tong quan bảng điều khiển" },
      { key: "jobs", href: "/jobs", labelKey: "navJobs", icon: <ThunderboltOutlined />, keywords: "jobs queue tasks hang doi cong viec" },
      { key: "posts", href: "/posts", labelKey: "navPosts", icon: <UnorderedListOutlined />, keywords: "posts bai viet bai dang" },
      { key: "comments", href: "/comments", labelKey: "navComments", icon: <CommentOutlined />, keywords: "comments binh luan phan hoi" },
      { key: "movies", href: "/movies", labelKey: "navMovies", icon: <PlaySquareOutlined />, keywords: "movies phim tieu de" },
      { key: "logs", href: "/logs", labelKey: "navLogs", icon: <FileTextOutlined />, keywords: "logs log nhat ky loi errors" },
      { key: "settings", href: "/settings", labelKey: "navSettings", icon: <SettingOutlined />, keywords: "settings cai dat tai khoan proxies proxy lich" },
    ];

    const pageItems: CommandItem[] = pages.map((page) => ({
      id: `page:${page.key}`,
      label: t(page.labelKey),
      group: t("termCommandPages"),
      icon: page.icon,
      keywords: page.keywords,
      run: () => goTo(page.href),
    }));

    const actionItems: CommandItem[] = [
      {
        id: "action:theme",
        label: t("termCommandToggleTheme"),
        group: t("termCommandActions"),
        icon: <MoonOutlined />,
        keywords: "theme dark light giao dien sang toi che do",
        run: () => toggleTheme(),
      },
      {
        id: "action:effects",
        label: t("termCommandToggleEffects"),
        group: t("termCommandActions"),
        icon: effects === "on" ? <SunOutlined /> : <MoonOutlined />,
        keywords: "effects scanline hieu ung nen man hinh",
        run: () => toggleEffects(),
      },
      {
        id: "action:refresh",
        label: t("termCommandRefresh"),
        group: t("termCommandActions"),
        icon: <EnterOutlined />,
        keywords: "refresh reload lam moi tai lai",
        run: () => {
          setOpen(false);
          router.refresh();
        },
      },
    ];

    return [...pageItems, ...actionItems];
  }, [t, goTo, toggleTheme, toggleEffects, effects, router]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) {
      return items;
    }
    return items.filter((item) => {
      const haystack = `${item.label} ${item.group} ${item.keywords}`.toLowerCase();
      return haystack.includes(needle);
    });
  }, [items, query]);

  // Cuộn mục đang chọn vào tầm nhìn khi đi bằng bàn phím.
  useEffect(() => {
    const container = listRef.current;
    if (!container || !open) {
      return;
    }
    const active = container.querySelector<HTMLElement>(`[data-index="${activeIndex}"]`);
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  /** Chạy mục đang chọn; đóng bảng lệnh nếu lệnh không tự đóng. */
  const runItem = useCallback(
    (item: CommandItem | undefined) => {
      if (!item) {
        return;
      }
      item.run();
      setOpen(false);
    },
    [],
  );

  /** Xử lý phím điều hướng trong ô tìm kiếm. */
  const onInputKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((current) => (filtered.length ? (current + 1) % filtered.length : 0));
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex((current) => (filtered.length ? (current - 1 + filtered.length) % filtered.length : 0));
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        runItem(filtered[activeIndex]);
      }
    },
    [filtered, activeIndex, runItem],
  );

  // Gom mục theo nhóm nhưng vẫn giữ một chỉ số phẳng để điều hướng.
  let flatIndex = -1;
  let lastGroup = "";

  return (
    <Modal
      open={open}
      onCancel={() => setOpen(false)}
      footer={null}
      width={560}
      centered
      destroyOnHidden
      title={null}
      closable={false}
      styles={{ body: { padding: 0 } }}
      aria-label={t("termCommandPalette")}
    >
      <div className="flex flex-col">
        <div className="flex items-center gap-2 border-b border-[var(--line)] px-3 py-2.5">
          <span className="term-status term-status--ok shrink-0" aria-hidden>
            $
          </span>
          <Input
            autoFocus
            variant="borderless"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              // Danh sách đổi thì đưa lựa chọn về mục đầu, nếu không Enter
              // sẽ chạy một lệnh người dùng không nhìn thấy.
              setActiveIndex(0);
            }}
            onKeyDown={onInputKeyDown}
            placeholder={t("termCommandPlaceholder")}
            aria-label={t("termCommandPalette")}
            className="!p-0 text-[13.5px]"
          />
          <kbd className="shrink-0 rounded border border-[var(--line)] px-1.5 py-0.5 text-[10px] text-[var(--muted)]">
            ESC
          </kbd>
        </div>

        <div ref={listRef} className="max-h-[52vh] overflow-y-auto py-1" role="listbox">
          {filtered.length === 0 ? (
            <div className="px-3 py-6 text-center text-[12.5px] text-[var(--muted)]">{t("termCommandEmpty")}</div>
          ) : (
            filtered.map((item) => {
              flatIndex += 1;
              const index = flatIndex;
              const showGroup = item.group !== lastGroup;
              lastGroup = item.group;
              const active = index === activeIndex;
              return (
                <div key={item.id}>
                  {showGroup ? (
                    <div className="px-3 pt-2 pb-1 text-[10px] font-bold tracking-[0.1em] text-[var(--muted)] uppercase">
                      {item.group}
                    </div>
                  ) : null}
                  <button
                    type="button"
                    role="option"
                    aria-selected={active}
                    data-index={index}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => runItem(item)}
                    className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13px] ${
                      active
                        ? "bg-[color-mix(in_srgb,var(--accent)_14%,transparent)] text-[var(--ink)]"
                        : "text-[var(--ink-soft)]"
                    }`}
                  >
                    <span className={`shrink-0 ${active ? "text-[var(--accent-deep)]" : "text-[var(--muted)]"}`}>
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    {active ? (
                      <span className="shrink-0 text-[10px] text-[var(--muted)]">
                        <EnterOutlined aria-hidden />
                      </span>
                    ) : null}
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] px-3 py-2 text-[10.5px] text-[var(--muted)]">
          <span>{t("termCommandPaletteHint")}</span>
          <span className="flex items-center gap-2">
            <kbd className="rounded border border-[var(--line)] px-1.5 py-0.5">↑</kbd>
            <kbd className="rounded border border-[var(--line)] px-1.5 py-0.5">↓</kbd>
            <kbd className="rounded border border-[var(--line)] px-1.5 py-0.5">⏎</kbd>
          </span>
        </div>
      </div>
    </Modal>
  );
}
