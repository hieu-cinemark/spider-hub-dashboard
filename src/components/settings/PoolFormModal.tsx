"use client";

import { WarningOutlined } from "@ant-design/icons";
import { Alert, Form, Input, Modal, Select, Transfer } from "antd";
import { useEffect, useRef, useState } from "react";
import { useAccounts, usePools, useProxies } from "@/hooks/useSettings";
import { useIsMobile } from "@/hooks/useMediaQuery";
import { useTranslation } from "@/i18n/LocaleProvider";
import { TRIGGERABLE_PLATFORMS } from "@/lib/constants";
import { PLATFORM_META } from "@/lib/platform";
import type { ProxyPool, ProxyPoolMembersInput } from "@/lib/types";

/*** Dữ liệu một dòng trong danh sách chuyển (tài khoản hoặc proxy). ***/
interface MemberItem {
  key: string;
  title: string;
  // Pool hiện tại của mục này (null nếu chưa có); dùng để cảnh báo "sẽ bị chuyển".
  poolId: string | null;
  poolName: string | null;
}

export interface PoolFormValues {
  name: string;
  platform: string;
  note: string;
}

export type PoolFormMode = "edit" | "members";

const PLATFORM_OPTIONS = TRIGGERABLE_PLATFORMS.map((platform) => ({
  value: platform,
  label: PLATFORM_META[platform]?.label ?? platform,
}));

/*** Lấy pool_id dạng chuỗi; trả null khi chưa có pool. ***/
function normalizePoolId(poolId: string | number | null | undefined): string | null {
  if (poolId === null || poolId === undefined) {
    return null;
  }
  return String(poolId);
}

/***
  Modal tạo / sửa pool. Hai danh sách chuyển (tài khoản, proxy) chỉ liệt kê
  mục của nền tảng đang chọn; mục đang thuộc pool khác được ghi rõ và lưu
  sẽ chuyển chúng sang pool này.
***/
export default function PoolFormModal({
  open,
  pool,
  mode,
  loading,
  onCancel,
  onSubmit,
}: {
  open: boolean;
  pool: ProxyPool | null;
  mode: PoolFormMode;
  loading: boolean;
  onCancel: () => void;
  onSubmit: (values: PoolFormValues, members: ProxyPoolMembersInput) => void;
}) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const [form] = Form.useForm<PoolFormValues>();
  const platform = Form.useWatch("platform", form);
  const { data: accounts, refetch: refetchAccounts } = useAccounts();
  const { data: proxies, refetch: refetchProxies } = useProxies();
  const { data: pools, refetch: refetchPools } = usePools();
  // Đang tải lại tài khoản / proxy / pool lúc mở modal: chưa cho lưu vì PUT thành viên tính từ dữ liệu này.
  const [refreshing, setRefreshing] = useState(true);
  // null = người dùng chưa chỉnh, dùng danh sách thành viên hiện tại của pool.
  const [accountOverride, setAccountOverride] = useState<string[] | null>(null);
  const [proxyOverride, setProxyOverride] = useState<string[] | null>(null);
  const seededRef = useRef(false);

  const editingId = pool ? String(pool.id) : null;

  // Bản mới nhất của pool đang sửa (sau khi tải lại); chưa có thì dùng bản truyền vào.
  let currentPool = pool;
  for (const item of pools ?? []) {
    if (editingId !== null && String(item.id) === editingId) {
      currentPool = item;
    }
  }

  // Tên pool theo id, để hiện "đang ở pool X" cạnh từng mục.
  const poolNameById: Record<string, string> = {};
  for (const item of pools ?? []) {
    poolNameById[String(item.id)] = item.name;
  }

  const currentAccountKeys: string[] = [];
  for (const account of accounts ?? []) {
    if (editingId !== null && normalizePoolId(account.pool_id) === editingId) {
      currentAccountKeys.push(String(account.id));
    }
  }
  const currentProxyKeys: string[] = [];
  for (const proxy of proxies ?? []) {
    if (editingId !== null && normalizePoolId(proxy.pool_id) === editingId) {
      currentProxyKeys.push(String(proxy.id));
    }
  }
  const accountKeys = accountOverride ?? currentAccountKeys;
  const proxyKeys = proxyOverride ?? currentProxyKeys;
  const setAccountKeys = setAccountOverride;
  const setProxyKeys = setProxyOverride;

  const accountItems: MemberItem[] = [];
  for (const account of accounts ?? []) {
    if (account.platform !== platform) {
      continue;
    }
    const poolId = normalizePoolId(account.pool_id);
    accountItems.push({
      key: String(account.id),
      title: account.account_id,
      poolId,
      poolName: poolId ? (poolNameById[poolId] ?? poolId) : null,
    });
  }

  const proxyItems: MemberItem[] = [];
  for (const proxy of proxies ?? []) {
    if (proxy.platform !== platform) {
      continue;
    }
    const poolId = normalizePoolId(proxy.pool_id);
    proxyItems.push({
      key: String(proxy.id),
      title: proxy.proxy_url,
      poolId,
      poolName: poolId ? (poolNameById[poolId] ?? poolId) : null,
    });
  }

  // Đếm mục đã chọn nhưng đang thuộc pool khác: lưu sẽ chuyển chúng sang đây.
  function countMoved(items: MemberItem[], keys: string[]): number {
    let moved = 0;
    for (const item of items) {
      if (!keys.includes(item.key)) {
        continue;
      }
      if (item.poolId !== null && item.poolId !== editingId) {
        moved += 1;
      }
    }
    return moved;
  }
  const movedCount = countMoved(accountItems, accountKeys) + countMoved(proxyItems, proxyKeys);

  // Modal chỉ được mount khi mở: tải lại dữ liệu để danh sách thành viên không lấy từ cache react-query cũ.
  useEffect(() => {
    if (!open) {
      return;
    }
    Promise.all([refetchAccounts(), refetchProxies(), refetchPools()]).finally(() => setRefreshing(false));
  }, [open, refetchAccounts, refetchProxies, refetchPools]);

  // Điền form một lần mỗi lần mở. Với pool có sẵn, danh sách thành viên hiện tại
  // được tính trực tiếp từ dữ liệu (xem currentAccountKeys) chứ không đổ vào state.
  useEffect(() => {
    if (!open || seededRef.current) {
      if (!open) {
        seededRef.current = false;
      }
      return;
    }
    if (!pool) {
      form.setFieldsValue({ name: "", platform: TRIGGERABLE_PLATFORMS[0], note: "" });
      seededRef.current = true;
      return;
    }
    // Sửa pool có sẵn: đợi tải lại xong để điền tên / ghi chú mới nhất.
    if (refreshing || !currentPool) {
      return;
    }
    form.setFieldsValue({ name: currentPool.name, platform: currentPool.platform, note: currentPool.note ?? "" });
    seededRef.current = true;
  }, [open, pool, currentPool, refreshing, form]);

  /*** Đổi nền tảng (chỉ khi tạo mới) thì bỏ các mục đã chọn của nền tảng cũ. ***/
  function handlePlatformChange() {
    setAccountOverride([]);
    setProxyOverride([]);
  }

  /*** Dòng hiển thị của một mục: tên + pool hiện tại nếu đang ở pool khác. ***/
  function renderItem(item: MemberItem) {
    const elsewhere = item.poolId !== null && item.poolId !== editingId;
    return (
      <span className="flex min-w-0 items-center justify-between gap-2">
        <span className="truncate-1 font-mono text-xs">{item.title}</span>
        {elsewhere ? (
          <span className="cell-meta shrink-0" style={{ color: "var(--warn)" }}>
            {t("poolItemCurrentPool", { name: item.poolName ?? "" })}
          </span>
        ) : null}
      </span>
    );
  }

  /*** Một danh sách chuyển; trên mobile xếp dọc cho vừa màn hình. ***/
  function renderTransfer(items: MemberItem[], keys: string[], setKeys: (next: string[]) => void, titleKey: "poolAccountsList" | "poolProxiesList") {
    return (
      <Transfer<MemberItem>
        dataSource={items}
        targetKeys={keys}
        onChange={(next) => setKeys(next.map(String))}
        render={renderItem}
        showSearch
        filterOption={(input, item) => item.title.toLowerCase().includes(input.trim().toLowerCase())}
        titles={[t("poolTransferAvailable"), t(titleKey)]}
        locale={{ searchPlaceholder: t("poolTransferSearch"), notFoundContent: t("poolTransferEmpty") }}
        styles={{
          section: { flex: 1, minWidth: 0, width: isMobile ? "100%" : undefined, height: 280 },
        }}
        style={isMobile ? { flexDirection: "column" } : undefined}
      />
    );
  }

  function handleOk() {
    form.validateFields().then((values) => {
      onSubmit(values, { account_ids: accountKeys, proxy_ids: proxyKeys });
    });
  }

  const membersOnly = mode === "members";
  let title = t("poolCreateTitle");
  if (pool) {
    title = membersOnly ? t("poolMembersTitle", { name: pool.name }) : t("poolEditTitle");
  }

  return (
    <Modal
      open={open}
      title={title}
      onCancel={onCancel}
      onOk={handleOk}
      okText={t("save")}
      cancelText={t("cancel")}
      confirmLoading={loading}
      // Chưa tải xong (hoặc đang tải lại) tài khoản/proxy thì không cho lưu, kẻo PUT danh sách cũ/rỗng làm mất thành viên.
      okButtonProps={{ disabled: !accounts || !proxies || refreshing }}
      destroyOnHidden
      centered
      width={860}
      styles={{ body: { maxHeight: "calc(100vh - 240px)", overflowY: "auto" } }}
    >
      <Form form={form} layout="vertical" requiredMark={false}>
        <div style={{ display: membersOnly ? "none" : "block" }}>
          <Form.Item name="name" label={t("poolNameLabel")} rules={[{ required: true, whitespace: true }]}>
            <Input maxLength={80} />
          </Form.Item>
          <Form.Item name="platform" label={t("platform")} rules={[{ required: true }]}>
            <Select options={PLATFORM_OPTIONS} disabled={!!pool} onChange={handlePlatformChange} />
          </Form.Item>
          <Form.Item name="note" label={t("poolNoteLabel")}>
            <Input.TextArea rows={2} maxLength={300} />
          </Form.Item>
        </div>
      </Form>
      <div className="flex flex-col gap-4">
        <div>
          <div className="micro-label mb-2">{t("poolAccountsList")}</div>
          {renderTransfer(accountItems, accountKeys, setAccountKeys, "poolAccountsList")}
        </div>
        <div>
          <div className="micro-label mb-2">{t("poolProxiesList")}</div>
          {renderTransfer(proxyItems, proxyKeys, setProxyKeys, "poolProxiesList")}
        </div>
        {movedCount > 0 ? (
          <Alert
            type="warning"
            showIcon
            icon={<WarningOutlined />}
            title={t("poolMoveWarning", { n: movedCount })}
          />
        ) : null}
        <Alert type="info" showIcon title={t("poolNoPoolHint")} />
      </div>
    </Modal>
  );
}
