"use client";

import { Form, Input, Modal, Select, Switch } from "antd";
import { useEffect } from "react";
import { useTranslation } from "@/i18n/LocaleProvider";
import PoolSelect, { findSinglePoolId } from "@/components/settings/PoolSelect";
import { usePools, useProxyProviders } from "@/hooks/useSettings";
import { PLATFORM_META } from "@/lib/platform";
import type { Proxy, ProxyInput } from "@/lib/types";

export default function ProxyFormModal({
  open,
  proxy,
  loading,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  proxy: Proxy | null;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (input: ProxyInput) => void;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm<ProxyInput>();
  const { data: providers } = useProxyProviders();
  const platform = Form.useWatch("platform", form);
  const { data: pools } = usePools();

  const platformOptions = [
    { value: "public", label: t("publicOnlyProxy") },
    ...Object.keys(PLATFORM_META)
      .filter((p) => p === "facebook" || p === "threads" || p === "tiktok" || p === "youtube")
      .map((p) => ({ value: p, label: PLATFORM_META[p].label })),
  ];

  const providerOptions = [
    { value: "", label: t("proxyProviderNone") },
    ...(providers ?? []).map((p) => ({ value: p.key, label: p.key })),
  ];

  useEffect(() => {
    if (open) {
      form.setFieldsValue(
        proxy ?? {
          platform: "all",
          proxy_url: "",
          username: "",
          password: "",
          login_use_proxy: false,
          ip_type: "unknown",
          enabled: true,
          provider_key: null,
          provider_ref: null,
        },
      );
    }
  }, [open, proxy, form]);

  // Tạo mới: nền tảng chỉ có đúng một pool thì chọn sẵn (người dùng vẫn bỏ chọn được).
  useEffect(() => {
    if (!open || proxy) {
      return;
    }
    if (form.getFieldValue("pool_id")) {
      return;
    }
    const singlePoolId = findSinglePoolId(pools, platform);
    if (singlePoolId) {
      form.setFieldValue("pool_id", singlePoolId);
    }
  }, [open, proxy, pools, platform, form]);

  return (
    <Modal
      open={open}
      title={proxy ? t("editProxy") : t("addProxy")}
      onCancel={onCancel}
      onOk={() => form.validateFields().then(onSubmit)}
      confirmLoading={loading}
      destroyOnHidden
      centered
      width={520}
      styles={{ body: { maxHeight: "calc(100vh - 240px)", overflowY: "auto" } }}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="platform" label={t("platform")} rules={[{ required: true }]}>
          <Select options={platformOptions} onChange={() => form.setFieldValue("pool_id", null)} />
        </Form.Item>
        <Form.Item name="pool_id" label={t("poolLabel")} extra={t("poolFieldHintProxy")}>
          <PoolSelect platform={platform} />
        </Form.Item>
        <Form.Item name="proxy_url" label={t("proxyHostPort")} rules={[{ required: true }]}>
          <Input placeholder="1.2.3.4:8080" />
        </Form.Item>
        <Form.Item
          name="provider_key"
          label={t("proxyProviderSource")}
          tooltip={t("proxyProviderSourceHint")}
        >
          <Select options={providerOptions} allowClear />
        </Form.Item>
        <Form.Item
          name="provider_ref"
          label={t("proxyProviderRef")}
          tooltip={t("proxyProviderRefHint")}
        >
          <Input placeholder="proxy_id / port id" />
        </Form.Item>
        <Form.Item name="ip_type" label={t("columnIpType")} tooltip={t("ipTypeTooltip")}>
          <Select
            options={[
              { value: "unknown", label: t("ipTypeUnknown") },
              { value: "static", label: t("ipTypeStatic") },
              { value: "rotating", label: t("ipTypeRotating") },
            ]}
          />
        </Form.Item>
        <Form.Item name="username" label={t("username")}>
          <Input />
        </Form.Item>
        <Form.Item name="password" label={t("password")}>
          <Input.Password />
        </Form.Item>
        <Form.Item name="login_use_proxy" label={t("useForLoginToo")} valuePropName="checked" tooltip={t("useForLoginTooltip")}>
          <Switch />
        </Form.Item>
        <Form.Item name="enabled" label={t("enabled")} valuePropName="checked">
          <Switch />
        </Form.Item>
      </Form>
    </Modal>
  );
}
