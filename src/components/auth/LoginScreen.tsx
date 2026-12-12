"use client";

import { KeyOutlined, LoginOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input } from "antd";
import { useState } from "react";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import LocaleSwitcher from "@/components/LocaleSwitcher";
import { useTranslation } from "@/i18n/LocaleProvider";

/**
 * Màn hình đăng nhập: một cửa sổ terminal, không gradient, không trang trí.
 *
 * Nền dùng đúng lưới mờ của canvas để màn này thuộc cùng một hệ với phần
 * còn lại của app - người dùng thấy ngay đây là một bàn điều khiển.
 */
export default function LoginScreen({ onSubmit }: { onSubmit: (key: string) => Promise<boolean> }) {
  const { t } = useTranslation();
  const [invalid, setInvalid] = useState(false);
  const [checking, setChecking] = useState(false);

  /** Gửi khóa truy cập lên server và hiện lỗi nếu bị từ chối. */
  async function handleFinish(values: { key: string }) {
    setChecking(true);
    try {
      setInvalid(!(await onSubmit(values.key.trim())));
    } finally {
      setChecking(false);
    }
  }

  return (
    <div className="relative z-[1] flex min-h-screen items-center justify-center px-4">
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1">
        <ThemeToggle />
        <LocaleSwitcher variant="light" />
      </div>

      <div className="w-full max-w-[420px] border border-[var(--line-strong)] bg-[var(--card)]">
        {/* Thanh cửa sổ kiểu terminal: tên tài khoản và đường dẫn. */}
        <div className="flex items-center gap-2 border-b border-[var(--line)] bg-[var(--paper-deep)] px-3 py-2 text-[11px] text-[var(--muted)]">
          <span className="flex gap-1" aria-hidden>
            <span className="h-2 w-2 rounded-full bg-[var(--danger)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--warn)]" />
            <span className="h-2 w-2 rounded-full bg-[var(--ok)]" />
          </span>
          <span className="truncate font-mono">spider@hub:~/login</span>
        </div>

        <div className="p-6">
          <div className="mb-5 flex items-center gap-3">
            <Logo size={34} />
            <div className="min-w-0">
              <div className="font-mono text-[15px] font-semibold tracking-tight text-[var(--ink)]">Spider Hub</div>
              <div className="font-mono text-[10px] tracking-[0.12em] text-[var(--muted)] uppercase">
                {t("enterAccessKey")}
              </div>
            </div>
          </div>

          {invalid ? (
            <Alert type="error" showIcon title={t("invalidAccessKey")} className="!mb-3" />
          ) : null}

          <Form layout="vertical" onFinish={handleFinish} onValuesChange={() => setInvalid(false)}>
            <Form.Item name="key" rules={[{ required: true, message: t("accessKeyRequired") }]}>
              <Input.Password
                prefix={<KeyOutlined className="text-[var(--muted)]" />}
                placeholder={t("accessKeyPlaceholder")}
                autoFocus
                size="large"
                aria-label={t("enterAccessKey")}
              />
            </Form.Item>
            <Form.Item className="!mb-0">
              <Button
                type="primary"
                htmlType="submit"
                icon={<LoginOutlined />}
                block
                size="large"
                loading={checking}
              >
                {t("continueBtn")}
              </Button>
            </Form.Item>
          </Form>

          <p className="mt-4 mb-0 flex items-center gap-1.5 font-mono text-[11px] text-[var(--muted)]">
            <span className="term-status term-status--idle" aria-hidden>
              $
            </span>
            {t("termCommandShortcut")}
          </p>
        </div>
      </div>
    </div>
  );
}
