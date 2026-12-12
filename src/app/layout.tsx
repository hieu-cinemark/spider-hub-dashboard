import { AntdRegistry } from "@ant-design/nextjs-registry";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono } from "next/font/google";
import AppShell from "@/components/AppShell";
import AuthGate from "@/components/auth/AuthGate";
import "./globals.css";
import Providers from "./providers";

/**
 * Chữ mono của app - dùng cho số liệu, ID, nhãn, bảng và log.
 *
 * JetBrains Mono có subset `vietnamese` nên dấu tiếng Việt vẫn đúng; nạp
 * qua next/font để font được tự host, không gọi Google từ trình duyệt.
 */
const jetbrains = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

/**
 * Chữ sans chỉ dùng cho đoạn văn dài (nội dung bài viết, bình luận) - nơi
 * mono làm chữ dày và khó đọc hơn.
 */
const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin", "vietnamese"],
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Spider Hub",
  description: "Ops console for the collection pipeline.",
};

/** Màu thanh trình duyệt trên mobile, khớp với bề mặt tối của app. */
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: dark)", color: "#080b09" },
    { media: "(prefers-color-scheme: light)", color: "#eef1ea" },
  ],
};

/**
 * Script chạy trước khi React hydrate.
 *
 * Nhiệm vụ: áp theme đã lưu lên <html> ngay từ khung HTML đầu tiên, để
 * trang không nháy sáng rồi mới chuyển tối. Mặc định là tối - chỉ khi
 * người dùng đã chọn "light" mới bỏ class.
 */
const THEME_BOOT_SCRIPT = `try{
  var root = document.documentElement;
  var stored = localStorage.getItem("spider-hub-dashboard.theme");
  var theme = stored === "light" ? "light" : "dark";
  root.classList.toggle("dark", theme === "dark");
  root.dataset.theme = theme;
  root.style.colorScheme = theme;
  var effects = localStorage.getItem("spider-hub-dashboard.effects");
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  root.dataset.effects = effects === "off" || (effects !== "on" && reduce) ? "off" : "on";
}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${jetbrains.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="app-scanlines min-h-full">
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
        <AntdRegistry>
          <Providers>
            <AuthGate>
              <AppShell>{children}</AppShell>
            </AuthGate>
          </Providers>
        </AntdRegistry>
      </body>
    </html>
  );
}
