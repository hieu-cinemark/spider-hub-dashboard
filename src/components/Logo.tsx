import Image from "next/image";

/**
 * Logo Spider Hub: huy hiệu nền tối, ảnh PNG trắng trong suốt ở giữa.
 *
 * public/logo.png được dựng lại từ public/logo.jpeg gốc (file JPEG không có
 * alpha thật, lại bị công cụ xuất nhúng sẵn hoa văn bàn cờ "xem trước trong
 * suốt" vào pixel) - làm mờ để diệt nhiễu bàn cờ rồi ngưỡng hoá, còn lại
 * silhouette trắng trên nền trong suốt. Vì ảnh là chữ trắng nên phải có một
 * huy hiệu nền tối phía sau để đọc được ở cả thanh bên tối lẫn màn đăng nhập
 * sáng. Không dùng bóng đổ - chiều sâu thể hiện bằng viền mảnh.
 */
export default function Logo({ size = 36, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[10px] border border-[var(--line-strong)] bg-[var(--paper-deep)] ${
        animate ? "animate-logo-float" : ""
      }`}
      style={{ width: size, height: size, padding: size * 0.16 }}
    >
      <Image
        src="/logo.png"
        alt="Spider Hub"
        width={size}
        height={size}
        className="h-full w-full object-contain"
        loading="eager"
      />
    </span>
  );
}
