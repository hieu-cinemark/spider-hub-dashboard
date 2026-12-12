"use client";

import { useQuery } from "@tanstack/react-query";
import { Alert, Form, Input, Modal, Select, Spin } from "antd";
import { useEffect } from "react";
import PoolSelect, { findSinglePoolId } from "@/components/settings/PoolSelect";
import { usePools } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import { api } from "@/lib/api";
import { PLATFORM_META } from "@/lib/platform";
import type { Account, AccountInput } from "@/lib/types";

const PLATFORM_OPTIONS = Object.keys(PLATFORM_META)
  .filter((p) => p === "facebook" || p === "threads" || p === "tiktok")
  .map((p) => ({ value: p, label: PLATFORM_META[p].label }));

export default function AccountFormModal({
  open,
  account,
  loading,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  account: Account | null;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (input: AccountInput) => void;
}) {
  const { t } = useTranslation();
  const [form] = Form.useForm<AccountInput>();
  const platform = Form.useWatch("platform", form);
  const { data: pools } = usePools();
  // TikTok: cookie from a real logged-in browser (sessionid + ttwid).
  // device_id/odin_id are filled by restore/import bootstrap, not typed here.
  const isTikTok = platform === "tiktok";
  // Editing: the accounts list masks secrets, so the stored values are
  // fetched here (same endpoint as CredentialsModal, dropped from the cache
  // on close) and shown in the inputs. An input left empty still keeps the
  // stored value, see cinemark-api's update_account.
  const editing = open && !!account;
  const { data: creds, isLoading: credsLoading, error: credsError } = useQuery({
    queryKey: ["settings", "account-credentials", account?.id],
    queryFn: () => api.accountCredentials(account!.id),
    enabled: editing,
    gcTime: 0,
    staleTime: 0,
  });
  const keepHint = (field: string) =>
    credsError && account?.secrets_set?.includes(field) ? t("secretKeepUnchanged") : undefined;

  useEffect(() => {
    if (open) {
      form.setFieldsValue(
        account ? { ...account, ...(creds ?? {}) } : {
          platform: "facebook",
          account_id: "",
          password: "",
          totp_secret: "",
          cookie: "",
          user_agent: "",
          token: "",
          email: "",
          email_password: "",
          enabled: true,
        },
      );
    }
  }, [open, account, creds, form]);

  // Tạo mới: nền tảng chỉ có đúng một pool thì chọn sẵn (người dùng vẫn bỏ chọn được).
  useEffect(() => {
    if (!open || account) {
      return;
    }
    if (form.getFieldValue("pool_id")) {
      return;
    }
    const singlePoolId = findSinglePoolId(pools, platform);
    if (singlePoolId) {
      form.setFieldValue("pool_id", singlePoolId);
    }
  }, [open, account, pools, platform, form]);

  return (
    <Modal
      open={open}
      title={account ? t("editAccount") : t("addAccount")}
      onCancel={onCancel}
      onOk={() =>
        form.validateFields().then((values) => {
          const payload: AccountInput = {
            ...values,
            token: values.token ?? "",
            password: values.password ?? "",
            totp_secret: values.totp_secret ?? "",
            email: values.email ?? "",
            email_password: values.email_password ?? "",
            user_agent: (values.user_agent ?? "").trim(),
          };
          // TikTok form hides token/password; do not send empty token on
          // edit or a save would wipe the captured odin_id.
          if (isTikTok && account) {
            delete payload.token;
            delete payload.password;
            delete payload.totp_secret;
            delete payload.email;
            delete payload.email_password;
          }
          if (isTikTok) delete payload.user_agent;
          onSubmit(payload);
        })
      }
      confirmLoading={loading}
      okButtonProps={{ disabled: editing && credsLoading }}
      destroyOnHidden
      centered
      width={560}
      styles={{ body: { maxHeight: "calc(100vh - 240px)", overflowY: "auto" } }}
    >
      {credsError ? (
        <Alert type="warning" showIcon className="!mb-4" title={t("credentialsLoadFailed")} />
      ) : null}
      <Spin spinning={editing && credsLoading}>
      <Form form={form} layout="vertical" requiredMark={false}>
        <Form.Item name="platform" label={t("platform")} rules={[{ required: true }]}>
          <Select
            options={PLATFORM_OPTIONS}
            disabled={!!account}
            onChange={() => form.setFieldValue("pool_id", null)}
          />
        </Form.Item>
        <Form.Item name="pool_id" label={t("poolLabel")} extra={t("poolFieldHintAccount")}>
          <PoolSelect platform={platform} />
        </Form.Item>
        <Form.Item
          name="account_id"
          label={isTikTok ? t("tiktokAccountIdLabel") : t("accountIdLabel")}
          rules={[{ required: true }]}
        >
          <Input />
        </Form.Item>
        {!isTikTok && (
          <>
            <Form.Item name="email" label={t("recoveryEmail")}>
              <Input />
            </Form.Item>
            <Form.Item name="email_password" label={t("recoveryEmailPassword")}>
              <Input placeholder={keepHint("email_password")} autoComplete="off" />
            </Form.Item>
            <Form.Item name="password" label={t("password")}>
              <Input placeholder={keepHint("password")} autoComplete="off" />
            </Form.Item>
            <Form.Item name="totp_secret" label={t("twoFaSecret")}>
              <Input placeholder={keepHint("totp_secret")} autoComplete="off" />
            </Form.Item>
          </>
        )}
        <Form.Item
          name="cookie"
          label={isTikTok ? t("cookieHeaderTikTok") : t("cookieHeaderGeneric")}
          rules={isTikTok && !account?.secrets_set?.includes("cookie") ? [{ required: true }] : undefined}
        >
          <Input.TextArea rows={isTikTok ? 4 : 2} placeholder={keepHint("cookie")} />
        </Form.Item>
        {!isTikTok && (
          <Form.Item
            name="user_agent"
            label={t("userAgentLabel")}
            extra={t("userAgentHelp")}
            rules={[{ pattern: /^(|Mozilla\/5\.0 .+)$/, message: t("userAgentInvalid") }]}
          >
            <Input.TextArea
              rows={2}
              autoComplete="off"
              placeholder="Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/… Safari/537.36"
            />
          </Form.Item>
        )}
        {!isTikTok && (
          <Form.Item name="token" label={t("tokenReserved")}>
            <Input placeholder={keepHint("token")} autoComplete="off" />
          </Form.Item>
        )}
        {/* No manual "enabled" control anymore - the account pool (see
            spider-hub's services/pool.py) owns this field now: it flips
            enabled=false itself the moment a login attempt hits a
            checkpoint, and manually flipping it back true here wouldn't
            actually restore the account anyway (status stays 'checkpoint',
            which get_accounts()'s own query still excludes on). AccountsTable
            shows the pool's own status instead - see poolStatusInfo. */}
      </Form>
      </Spin>
    </Modal>
  );
}
