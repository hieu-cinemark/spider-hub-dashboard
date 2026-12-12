"use client";

import { SearchOutlined } from "@ant-design/icons";
import { useQuery } from "@tanstack/react-query";
import { Button, Empty, Input, Modal, Tag } from "antd";
import { useState } from "react";
import Hint from "@/components/Hint";
import TableActions from "@/components/TableActions";
import DataTable from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/EmptyState";
import { useTranslation } from "@/i18n/LocaleProvider";
import { api } from "@/lib/api";
import type { OmarHashtagMatch } from "@/lib/types";

// "Tìm hashtag liên quan" của tab Omar: tra các hashtag TikTok có tên chứa chữ nhập vào (GET /omar/hashtags/search ->
// Omar search_hashtags) kèm tổng video / lượt xem; bấm Thêm để theo dõi một biến thể cho phim đang chọn.

/*** Số kiểu 1.234.567 cho các cột đếm. ***/
function fmtNumber(n: number): string {
  return n.toLocaleString();
}

export default function RelatedHashtags({
  open,
  initialQuery,
  movieSelected,
  adding,
  onAdd,
  onClose,
}: {
  open: boolean;
  initialQuery: string;
  /** Đã chọn phim ở ô trên chưa - chưa chọn thì không thêm được. */
  movieSelected: boolean;
  /** Tên hashtag đang được thêm (để hiện vòng quay đúng dòng). */
  adding: string | null;
  onAdd: (name: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  // destroyOnHidden: đóng hộp là huỷ nội dung, mở lại thì ô nhập và kết quả bắt đầu mới.
  return (
    <Modal open={open} onCancel={onClose} footer={null} title={t("omarSearchTitle")} width={720} destroyOnHidden>
      <SearchBody initialQuery={initialQuery} movieSelected={movieSelected} adding={adding} onAdd={onAdd} />
    </Modal>
  );
}

function SearchBody({
  initialQuery,
  movieSelected,
  adding,
  onAdd,
}: {
  initialQuery: string;
  movieSelected: boolean;
  adding: string | null;
  onAdd: (name: string) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState(initialQuery);
  // Chỉ gọi Omar khi người dùng bấm tìm (mỗi lần tốn một request), không gọi theo từng ký tự gõ.
  const [submitted, setSubmitted] = useState("");

  const search = useQuery({
    queryKey: ["omar", "hashtag-search", submitted],
    queryFn: () => api.omarSearchHashtags(submitted),
    enabled: submitted.length >= 2,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const rows: OmarHashtagMatch[] = [...(search.data?.exact ? [search.data.exact] : []), ...(search.data?.related ?? [])];

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Input.Search
          prefix="#"
          placeholder={t("omarSearchPlaceholder")}
          value={draft}
          onChange={(e) => setDraft(e.target.value.replace(/^#/, ""))}
          onSearch={(value) => setSubmitted(value.trim().replace(/\s+/g, ""))}
          enterButton={<SearchOutlined />}
          loading={search.isFetching}
          allowClear
        />
        <Hint text={t("omarSearchHint")} />
      </div>
      {search.isError ? (
        <ErrorState
          message={(search.error as Error).message}
          onRetry={() => search.refetch()}
          retryLabel={t("retry")}
        />
      ) : (
        <DataTable<OmarHashtagMatch>
          rowKey="name"
          loading={search.isFetching}
          dataSource={rows}
          pagination={false}
          locale={{
            emptyText: submitted ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("omarSearchNone")} />
            ) : (
              <span />
            ),
          }}
          mobile={{
            empty: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={t("omarSearchNone")} />,
            title: (row) =>
              row.tracked ? (
                <Tag>{t("omarSearchTracked")}</Tag>
              ) : (
                <Button
                  size="small"
                  type="primary"
                  disabled={!movieSelected}
                  loading={adding === row.name}
                  onClick={() => onAdd(row.name)}
                >
                  {t("omarSearchAdd")}
                </Button>
              ),
          }}
          columns={[
            {
              title: "Hashtag",
              dataIndex: "name",
              mobilePrimary: true,
              render: (name: string) => (
                <span className="font-medium break-words" title={`#${name}`}>
                  #{name}
                  {search.data?.exact?.name === name && (
                    <Tag color="green" className="!ml-2">
                      {t("omarSearchExact")}
                    </Tag>
                  )}
                </span>
              ),
            },
            {
              title: t("omarColVideos"),
              dataIndex: "video_count",
              align: "right",
              render: (value: number) => <span className="tabular-nums">{fmtNumber(value)}</span>,
            },
            {
              title: t("omarSearchColViews"),
              dataIndex: "view_count",
              align: "right",
              render: (value: number) => <span className="tabular-nums">{fmtNumber(value)}</span>,
            },
            {
              title: t("actions"),
              key: "actions",
              align: "right",
              mobileHidden: true,
              render: (_: unknown, row: OmarHashtagMatch) =>
                row.tracked ? (
                  <Tag>{t("omarSearchTracked")}</Tag>
                ) : (
                  <TableActions
                    actions={[
                      {
                        key: "add",
                        label: t("omarSearchAdd"),
                        disabled: !movieSelected,
                        tooltip: movieSelected ? t("omarSearchAdd") : t("omarSearchPickMovie"),
                        element: (
                          <Button
                            size="small"
                            type="primary"
                            disabled={!movieSelected}
                            loading={adding === row.name}
                            onClick={() => onAdd(row.name)}
                          >
                            {t("omarSearchAdd")}
                          </Button>
                        ),
                      },
                    ]}
                  />
                ),
            },
          ]}
        />
      )}
    </>
  );
}
