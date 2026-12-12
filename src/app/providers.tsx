"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { App as AntApp, ConfigProvider, theme as antdTheme } from "antd";
import { useEffect, useState, type ReactNode } from "react";
import { LocaleProvider } from "@/i18n/LocaleProvider";
import { registerSessionEndHandler } from "@/lib/auth";
import { ThemeProvider, useColorTheme } from "@/theme/ThemeProvider";

const { defaultAlgorithm, darkAlgorithm } = antdTheme;

/**
 * Font của cả app. Nạp qua next/font trong layout.tsx, ở đây chỉ tham
 * chiếu tới biến CSS - không hardcode tên font ở hai nơi.
 */
const MONO_FONT = "var(--font-jetbrains), ui-monospace, monospace";

/**
 * Bảng token cho chế độ tối - "hacker terminal".
 *
 * Đây là chỗ DUY NHẤT khai báo màu cho các component antd. Mỗi giá trị ở
 * đây phải khớp với biến CSS cùng tên trong globals.css; hai bên mô tả
 * cùng một bảng màu, nên đổi một chỗ thì phải đổi chỗ kia.
 */
const DARK = {
  // Màu nhấn: xanh phosphor cho "đang chạy/ổn" và focus.
  colorPrimary: "#39ff14",
  colorInfo: "#4ad7e8",
  colorSuccess: "#39ff14",
  colorWarning: "#ffb000",
  colorError: "#ff6b5e",
  colorLink: "#46f326",
  // Chữ: ba bậc, bậc thấp nhất vẫn đạt WCAG AA trên nền card.
  colorText: "#dbe7de",
  colorTextSecondary: "#a7b8ac",
  colorTextTertiary: "#8b9c90",
  colorTextQuaternary: "#7d8e82",
  // Đường viền: xanh lá xám rất mờ, 1px.
  colorBorder: "#1f2a23",
  colorBorderSecondary: "#172019",
  colorSplit: "#1f2a23",
  // Bề mặt: mỗi bậc chỉ sáng hơn bậc trước một nấc.
  colorBgContainer: "#0d130f",
  colorBgElevated: "#121a14",
  colorBgLayout: "#080b09",
  colorBgSpotlight: "#121a14",
  colorBgMask: "rgba(0, 0, 0, 0.72)",
  colorFillQuaternary: "rgba(219, 231, 222, 0.06)",
  colorFillSecondary: "rgba(219, 231, 222, 0.09)",
  colorFillTertiary: "rgba(219, 231, 222, 0.07)",
} as const;

/**
 * Bảng token cho chế độ sáng - "terminal giấy": cùng bố cục, cùng nghĩa
 * màu, chỉ đảo độ sáng bề mặt. Màu nhấn là bản tối của xanh phosphor để
 * chữ vẫn đạt tương phản AA trên nền giấy.
 */
const LIGHT = {
  colorPrimary: "#0a6b1e",
  colorInfo: "#00627a",
  colorSuccess: "#0a6b1e",
  colorWarning: "#8a5300",
  colorError: "#b3261e",
  colorLink: "#0a6b1e",
  colorText: "#0f1a12",
  colorTextSecondary: "#33473a",
  colorTextTertiary: "#4c6152",
  colorTextQuaternary: "#7d8e82",
  colorBorder: "#cbd4c4",
  colorBorderSecondary: "#dde3d6",
  colorSplit: "#dde3d6",
  colorBgContainer: "#fbfcf7",
  colorBgElevated: "#ffffff",
  colorBgLayout: "#eef1ea",
  colorBgSpotlight: "#0f1a12",
  colorBgMask: "rgba(15, 26, 18, 0.45)",
  colorFillQuaternary: "rgba(15, 26, 18, 0.05)",
  colorFillSecondary: "rgba(15, 26, 18, 0.08)",
  colorFillTertiary: "rgba(15, 26, 18, 0.06)",
} as const;

/**
 * Cấu hình theme của antd 6.
 *
 * Tách ra khỏi JSX để phần component bên dưới đọc được: token ở khối
 * `token`, các chỉnh riêng theo từng component ở khối `components`.
 * Bán kính nhỏ (6-12px) và không bóng đổ là hai quyết định có chủ ý -
 * giao diện terminal đọc bằng khung và khoảng trắng, không bằng độ nổi.
 */
function themeConfig(isDark: boolean) {
  const palette = isDark ? DARK : LIGHT;
  const surface = {
    card: palette.colorBgContainer,
    elevated: palette.colorBgElevated,
    inset: isDark ? "#0b100d" : "#e4e9df",
  };

  return {
    algorithm: isDark ? darkAlgorithm : defaultAlgorithm,
    token: {
      ...palette,
      fontFamily: MONO_FONT,
      fontFamilyCode: MONO_FONT,
      borderRadius: 6,
      borderRadiusLG: 8,
      borderRadiusSM: 4,
      controlHeight: 30,
      controlHeightSM: 24,
      controlHeightLG: 36,
      fontSize: 13,
      fontSizeSM: 12,
      fontSizeLG: 14,
      lineHeight: 1.5,
      // Chiều sâu = khe nền + viền 1px, không dùng bóng đổ.
      boxShadow: "none",
      boxShadowSecondary: "none",
      boxShadowTertiary: "none",
      wireframe: false,
      motionDurationFast: "0.1s",
      motionDurationMid: "0.16s",
    },
    components: {
      Card: {
        borderRadiusLG: 12,
        headerFontSize: 12,
        headerHeight: 40,
        headerBg: "transparent",
        colorBgContainer: surface.card,
        colorBorderSecondary: palette.colorBorder,
        paddingLG: 16,
      },
      Button: {
        borderRadius: 6,
        borderRadiusSM: 4,
        fontWeight: 600,
        primaryShadow: "none",
        dangerShadow: "none",
        defaultShadow: "none",
        defaultColor: palette.colorText,
        defaultBorderColor: palette.colorBorder,
        defaultBg: surface.card,
        // Nút chính: nền xanh nhấn, chữ gần đen để tương phản đạt AA.
        primaryColor: isDark ? "#06120a" : "#f7fdf4",
        contentFontSize: 13,
        contentFontSizeSM: 12,
        paddingInline: 12,
        paddingInlineSM: 8,
      },
      Table: {
        borderRadiusLG: 10,
        headerBg: surface.inset,
        headerColor: palette.colorTextTertiary,
        headerSplitColor: "transparent",
        headerBorderRadius: 0,
        cellPaddingBlock: 8,
        cellPaddingInline: 12,
        cellFontSize: 12.5,
        cellFontSizeMD: 12.5,
        cellFontSizeSM: 12,
        rowHoverBg: isDark ? "#101a12" : "#eef3ea",
        borderColor: palette.colorBorder,
        footerBg: surface.inset,
        stickyScrollBarBg: palette.colorBorder,
      },
      Modal: {
        titleFontSize: 15,
        borderRadiusLG: 14,
        paddingMD: 18,
        paddingContentHorizontalLG: 20,
        headerBg: surface.inset,
        contentBg: surface.card,
        footerBg: surface.inset,
      },
      Drawer: {
        paddingLG: 18,
        contentBg: surface.card,
        headerBg: surface.inset,
      },
      Form: {
        itemMarginBottom: 14,
        verticalLabelPadding: "0 0 4px",
        labelColor: palette.colorTextSecondary,
        labelFontSize: 12,
      },
      List: {
        itemPadding: "10px 0",
        metaMarginBottom: 4,
      },
      Tabs: {
        titleFontSize: 12.5,
        horizontalItemGutter: 4,
        horizontalItemPadding: "6px 12px",
        horizontalMargin: "0 0 14px 0",
        inkBarColor: "transparent",
        itemColor: palette.colorTextSecondary,
        itemSelectedColor: isDark ? "#dbe7de" : "#0f1a12",
        itemHoverColor: isDark ? "#46f326" : "#0a6b1e",
        cardBg: surface.card,
      },
      Menu: {
        itemMarginBlock: 2,
        itemMarginInline: 6,
        itemBorderRadius: 4,
        itemHeight: 32,
        iconSize: 14,
        collapsedIconSize: 15,
        darkItemBg: "transparent",
        darkItemSelectedBg: isDark ? "rgba(57, 255, 20, 0.14)" : "#e4e9df",
        darkItemHoverBg: isDark ? "rgba(219, 231, 222, 0.06)" : "#eef3ea",
        darkItemColor: isDark ? "#a7b8ac" : "#33473a",
        darkItemSelectedColor: isDark ? "#dbe7de" : "#0f1a12",
        itemBg: "transparent",
        itemColor: palette.colorTextSecondary,
        itemSelectedColor: palette.colorText,
        itemSelectedBg: isDark ? "rgba(57, 255, 20, 0.12)" : "#e4e9df",
        itemHoverColor: palette.colorText,
        itemHoverBg: isDark ? "rgba(219, 231, 222, 0.05)" : "#eef3ea",
        groupTitleColor: palette.colorTextTertiary,
        groupTitleFontSize: 10,
      },
      Alert: {
        borderRadiusLG: 8,
        withDescriptionPadding: "10px 12px",
        withDescriptionIconSize: 16,
        defaultPadding: "6px 10px",
        colorInfoBg: isDark ? "rgba(74, 215, 232, 0.08)" : "rgba(0, 98, 122, 0.06)",
        colorInfoBorder: isDark ? "rgba(74, 215, 232, 0.3)" : "rgba(0, 98, 122, 0.3)",
        colorSuccessBg: isDark ? "rgba(57, 255, 20, 0.08)" : "rgba(10, 107, 30, 0.06)",
        colorSuccessBorder: isDark ? "rgba(57, 255, 20, 0.3)" : "rgba(10, 107, 30, 0.3)",
        colorWarningBg: isDark ? "rgba(255, 176, 0, 0.09)" : "rgba(138, 83, 0, 0.07)",
        colorWarningBorder: isDark ? "rgba(255, 176, 0, 0.32)" : "rgba(138, 83, 0, 0.3)",
        colorErrorBg: isDark ? "rgba(255, 107, 94, 0.09)" : "rgba(179, 38, 30, 0.06)",
        colorErrorBorder: isDark ? "rgba(255, 107, 94, 0.32)" : "rgba(179, 38, 30, 0.3)",
      },
      Tag: {
        borderRadiusSM: 3,
        defaultBg: isDark ? "#121a14" : "#e4e9df",
        defaultColor: palette.colorText,
        fontSizeSM: 11,
        lineHeightSM: 1.7,
      },
      Badge: {
        colorBgContainer: palette.colorBgContainer,
        textFontSizeSM: 10,
        textFontWeight: 700,
        // Chữ trắng trên nền đỏ mặc định chỉ đạt ~3.6:1; đổi chữ sang màu
        // gần đen để nhãn đếm luôn đọc được (>=4.5:1).
        colorTextLightSolid: isDark ? "#12090a" : "#ffffff",
      },
      Input: {
        borderRadius: 6,
        paddingBlock: 4,
        paddingInline: 9,
        activeBorderColor: palette.colorPrimary,
        hoverBorderColor: palette.colorTextTertiary,
        activeShadow: "none",
        addonBg: surface.inset,
      },
      InputNumber: {
        borderRadius: 6,
        activeShadow: "none",
      },
      Select: {
        borderRadius: 6,
        optionPadding: "4px 9px",
        optionSelectedBg: isDark ? "rgba(57, 255, 20, 0.12)" : "#e4e9df",
        optionSelectedColor: palette.colorText,
        optionSelectedFontWeight: 600,
        selectorHeight: 30,
      },
      Segmented: {
        itemSelectedBg: isDark ? "#1a2419" : "#e4e9df",
        itemSelectedColor: isDark ? "#46f326" : "#0a6b1e",
        itemColor: palette.colorTextSecondary,
        itemHoverColor: palette.colorText,
        itemHoverBg: isDark ? "rgba(219, 231, 222, 0.06)" : "#eef3ea",
        trackBg: surface.inset,
        trackPadding: 2,
        borderRadius: 5,
        borderRadiusSM: 4,
      },
      Progress: {
        defaultColor: palette.colorPrimary,
        remainingColor: isDark ? "#1f2a23" : "#dde3d6",
        circleTextColor: palette.colorText,
      },
      Tooltip: {
        colorBgSpotlight: isDark ? "#16211a" : "#0f1a12",
        colorTextLightSolid: "#eef6f0",
        borderRadius: 4,
        fontSize: 12,
      },
      Popover: {
        colorBgElevated: surface.elevated,
        borderRadiusLG: 8,
      },
      Popconfirm: {
        colorBgElevated: surface.elevated,
      },
      Dropdown: {
        borderRadiusLG: 8,
        controlItemBgHover: isDark ? "rgba(219, 231, 222, 0.07)" : "#eef3ea",
        controlItemBgActive: isDark ? "rgba(57, 255, 20, 0.12)" : "#e4e9df",
      },
      Switch: {
        handleBg: isDark ? "#dbe7de" : "#fbfcf7",
        trackHeight: 20,
        trackMinWidth: 36,
      },
      Pagination: {
        itemActiveBg: isDark ? "rgba(57, 255, 20, 0.16)" : "#dde6d8",
        itemBg: "transparent",
        itemLinkBg: "transparent",
        itemSize: 26,
        itemSizeSM: 22,
        colorPrimary: palette.colorText,
        borderRadius: 4,
      },
      Checkbox: {
        borderRadiusSM: 3,
        colorPrimary: palette.colorPrimary,
      },
      Radio: {
        colorPrimary: palette.colorPrimary,
        buttonSolidCheckedBg: palette.colorPrimary,
        buttonSolidCheckedColor: isDark ? "#06120a" : "#f7fdf4",
      },
      Collapse: {
        headerBg: surface.inset,
        contentBg: surface.card,
        borderRadiusLG: 8,
      },
      TimePicker: {
        borderRadius: 6,
      },
      DatePicker: {
        borderRadius: 6,
        activeShadow: "none",
      },
      TreeSelect: {
        borderRadius: 6,
      },
      Spin: {
        colorPrimary: palette.colorPrimary,
        dotSize: 18,
      },
      Skeleton: {
        gradientFromColor: isDark ? "rgba(219,231,222,0.06)" : "rgba(15,26,18,0.06)",
        gradientToColor: isDark ? "rgba(219,231,222,0.12)" : "rgba(15,26,18,0.12)",
      },
      Empty: {
        colorTextDisabled: palette.colorTextTertiary,
      },
      Divider: {
        colorSplit: palette.colorBorder,
      },
      Descriptions: {
        labelBg: surface.inset,
      },
      Notification: {
        colorBgElevated: surface.elevated,
      },
      Message: {
        contentBg: surface.elevated,
      },
    },
  };
}

/**
 * Bọc phần con trong ConfigProvider + AntApp và LocaleProvider.
 *
 * LocaleProvider nằm BÊN TRONG ConfigProvider vì nó cần theme để chuỗi
 * dịch không đổi ngôn ngữ giữa chừng; chiều ngược lại thì không cần.
 */
function ThemedApp({ children }: { children: ReactNode }) {
  const { theme } = useColorTheme();
  const isDark = theme === "dark";

  return (
    <ConfigProvider theme={themeConfig(isDark)}>
      <AntApp message={{ maxCount: 3 }} notification={{ placement: "bottomRight" }}>
        <LocaleProvider>{children}</LocaleProvider>
      </AntApp>
    </ConfigProvider>
  );
}

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            retry: 1,
            refetchOnWindowFocus: false,
          },
        },
      }),
  );

  // The QueryClient lives above AuthGate, so nothing cleared it when the
  // session ended. Logging out has to drop the whole cache: it holds the
  // account credentials the modal fetched, plus every other panel's data
  // for a session that no longer exists - a second login in the same page
  // lifetime would otherwise be served the previous session's values from
  // cache (and React Query's normal `staleTime` would keep them "fresh").
  useEffect(() => {
    registerSessionEndHandler(() => {
      queryClient.cancelQueries();
      queryClient.clear();
    });
    return () => registerSessionEndHandler(null);
  }, [queryClient]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ThemedApp>{children}</ThemedApp>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
