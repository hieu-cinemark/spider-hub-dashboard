"use client";

import { RobotOutlined } from "@ant-design/icons";
import { Alert, Button, Form, Input, Select, Space, Switch, Typography } from "antd";
import { useState } from "react";
import DashboardCard, { CardHeading } from "@/components/DashboardCard";
import { useAiSettings, useSetAiSettings } from "@/hooks/useSettings";
import { useTranslation } from "@/i18n/LocaleProvider";
import type { TranslationKey } from "@/i18n/translations";

const TASK_LABEL_KEYS: Record<string, TranslationKey> = {
  relevance: "aiPromptTaskRelevance",
  post_relevance: "aiPromptTaskPostRelevance",
  sentiment: "aiPromptTaskSentiment",
  topics: "aiPromptTaskTopics",
  narrative: "aiPromptTaskNarrative",
  import_accounts: "aiPromptTaskImportAccounts",
  import_proxies: "aiPromptTaskImportProxies",
  diagnosis: "aiPromptTaskDiagnosis",
  selector: "aiPromptTaskSelector",
};

export default function AiSettingsCard() {
  const { t } = useTranslation();
  const { data, isLoading } = useAiSettings();
  const save = useSetAiSettings();
  const [enabled, setEnabled] = useState(false);
  const [task, setTask] = useState("relevance");
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const [loadedSettings, setLoadedSettings] = useState<typeof data>(undefined);

  /*** Khi dữ liệu máy chủ đổi, tạo bản nháp từ bản mới và giữ mục đang xem nếu còn tồn tại. ***/
  if (data !== loadedSettings) {
    setLoadedSettings(data);
    if (data) {
      setEnabled(data.enabled);
      setDrafts(Object.fromEntries(data.prompts.map((prompt) => [prompt.task, prompt.system_prompt])));
      if (!data.prompts.some((prompt) => prompt.task === task)) {
        setTask(data.prompts[0]?.task ?? "relevance");
      }
    }
  }

  const current = data?.prompts.find((prompt) => prompt.task === task);
  const currentDraft = drafts[task] ?? current?.system_prompt ?? "";

  function persist() {
    save.mutate({ enabled, prompts: drafts });
  }

  function resetPrompt() {
    if (!current) return;
    setDrafts((prev) => ({ ...prev, [task]: current.default_system_prompt }));
  }

  return (
    <DashboardCard
      title={<CardHeading icon={<RobotOutlined />} title={t("aiSettingsTitle")} desc={t("aiSettingsDesc")} />}
    >
      {!isLoading && data && !data.configured ? (
        <Alert type="warning" showIcon className="mb-4" message={t("aiSettingsNotConfigured")} />
      ) : null}
      {data?.active_provider ? (
        <Typography.Paragraph type="secondary" className="mb-4 text-sm">
          {t("aiActiveProviderSummary", { provider: data.active_provider, model: data.model || "-" })}
        </Typography.Paragraph>
      ) : null}
      <Form layout="vertical" disabled={isLoading || save.isPending}>
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Switch checked={enabled} onChange={setEnabled} />
          <Typography.Text>{enabled ? t("aiSettingsEnabled") : t("aiSettingsDisabled")}</Typography.Text>
        </div>
        <Form.Item label={t("aiSettingsPromptTask")}>
          <Select
            value={task}
            onChange={setTask}
            options={(data?.prompts ?? []).map((prompt) => ({
              value: prompt.task,
              label: t(TASK_LABEL_KEYS[prompt.task] ?? "aiPromptTaskRelevance"),
            }))}
          />
        </Form.Item>
        <Form.Item label={t("aiSettingsSystemPrompt")}>
          <Input.TextArea
            value={currentDraft}
            onChange={(e) => setDrafts((prev) => ({ ...prev, [task]: e.target.value }))}
            autoSize={{ minRows: 10, maxRows: 22 }}
          />
        </Form.Item>
        <Space>
          <Button type="primary" onClick={persist} loading={save.isPending}>
            {t("save")}
          </Button>
          <Button onClick={resetPrompt}>{t("aiSettingsResetPrompt")}</Button>
        </Space>
      </Form>
    </DashboardCard>
  );
}
