import { App, Button, Input, Modal, Select, Space, Table, Typography } from "antd";
import { useEffect, useMemo, useState } from "react";
import { actorOf, useAuth } from "../auth";
import { approveAndPublish, approveWork, listAuthors, listWorks, rejectWork } from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime, sanitizeHtml } from "../domain/text";
import type { Work } from "../domain/types";
import { hasPublishAndReview } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function ReviewPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => {
    const [works, authors] = await Promise.all([listWorks(), listAuthors()]);
    return { works: works.filter((item) => item.reviewStatus !== "未送审"), authors };
  });
  const [filters, setFilters] = useState({ review: "待审", type: "", q: "" });
  const [current, setCurrent] = useState<Work | null>(null);
  const [reason, setReason] = useState("");
  const [quick, setQuick] = useState(false);
  const [index, setIndex] = useState(0);

  const rows = useMemo(() => {
    const list = data.data?.works || [];
    return list.filter((item) => {
      if (filters.review && filters.review !== "全部" && item.reviewStatus !== filters.review) return false;
      if (filters.type && item.kind !== filters.type) return false;
      const title = item.candidate?.title || item.draft.title;
      if (filters.q && !`${title}${item.code}`.includes(filters.q.trim())) return false;
      return true;
    }).sort((a, b) => b.submittedAt.localeCompare(a.submittedAt));
  }, [data.data, filters]);

  useEffect(() => {
    if (!quick) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.tagName === "TEXTAREA" || target.tagName === "INPUT") return;
      if (event.key === "ArrowDown") setIndex((n) => Math.min(rows.length - 1, n + 1));
      if (event.key === "ArrowUp") setIndex((n) => Math.max(0, n - 1));
      if (event.key === "ArrowLeft") void act("reject");
      if (event.key === "ArrowRight") void act("both");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function act(action: "approve" | "reject" | "both", id?: string) {
    if (!session) return;
    const workId = id || rows[index]?.id;
    if (!workId) { message.warning("没有可处理项"); return; }
    const result = action === "approve"
      ? await approveWork(actorOf(session), workId)
      : action === "reject"
        ? await rejectWork(actorOf(session), workId, reason)
        : await approveAndPublish(actorOf(session), workId);
    const text = action === "approve" ? "已通过，读者版本未变" : action === "reject" ? "已退回" : "已通过并公开";
    message[explain(result, text).type](explain(result, text).text);
    if (result.ok && quick) setIndex((n) => Math.max(0, Math.min(n, rows.length - 2)));
  }

  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const authorName = (id: string) => data.data!.authors.find((item) => item.id === id)?.name || "—";
  const kindLabel = (kind: Work["kind"]) => ({ article: "图文", note: "笔记", video: "视频" })[kind];

  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between" }}>
        <h2 style={{ marginTop: 0 }}>内容审核</h2>
        <Button onClick={() => { if (!rows.length) { message.info("没有可处理项，不进入空的全屏"); return; } setIndex(0); setQuick(true); }}>快审</Button>
      </Space>
      <Space wrap style={{ marginBottom: 12 }}>
        <Select style={{ width: 140 }} value={filters.review} onChange={(review) => setFilters({ ...filters, review })} options={["待审", "已通过", "已退回", "已关闭", "全部"].map((v) => ({ value: v, label: v }))} />
        <Select allowClear placeholder="内容类型" style={{ width: 140 }} value={filters.type || undefined} onChange={(type) => setFilters({ ...filters, type: type || "" })} options={[{ value: "article", label: "图文" }, { value: "note", label: "笔记" }, { value: "video", label: "视频" }]} />
        <Input placeholder="标题或稿件编号" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} />
      </Space>
      <Table
        rowKey="id"
        dataSource={rows}
        locale={{ emptyText: filters.review === "待审" ? "暂无待审" : "没有匹配的记录" }}
        pagination={{ pageSize: 20 }}
        columns={[
          { title: "送审时间", dataIndex: "submittedAt", render: (v: string) => formatTime(v) },
          { title: "标题", render: (_v, row: Work) => row.candidate?.title || row.draft.title },
          { title: "编号", dataIndex: "code" },
          { title: "类型", render: (_v, row: Work) => kindLabel(row.kind) },
          { title: "署名", render: (_v, row: Work) => authorName(row.authorId) },
          { title: "送审人", dataIndex: "submitterName" },
          { title: "状态", dataIndex: "reviewStatus", render: (v: string, row: Work) => <Space>{<StatusTag value={v} />}{row.safetyFlag && <StatusTag value={row.safetyFlag} />}</Space> },
          { title: "操作", render: (_v, row: Work) => <Space><a onClick={() => { setCurrent(row); setReason(row.rejectReason); }}>查看</a>{row.reviewStatus === "待审" && <a onClick={() => act("approve", row.id)}>批准</a>}{row.reviewStatus === "待审" && <a onClick={() => { setCurrent(row); setReason(""); }}>退回</a>}{row.reviewStatus === "待审" && session && hasPublishAndReview(session.role) && <a onClick={() => act("both", row.id)}>通过并公开</a>}</Space> },
        ]}
      />
      <Modal title="冻结版详情" open={!!current} onCancel={() => setCurrent(null)} width={760} footer={current?.reviewStatus === "待审" ? [
        <Button key="reject" danger onClick={() => current && act("reject", current.id).then(() => setCurrent(null))}>退回</Button>,
        <Button key="ok" type="primary" onClick={() => current && act("approve", current.id).then(() => setCurrent(null))}>批准</Button>,
      ] : null}>
        {current && <Frozen work={current} author={authorName(current.authorId)} reason={reason} onReason={setReason} />}
      </Modal>
      <Modal title={`快审 ${rows.length ? index + 1 : 0}/${rows.length}`} open={quick} onCancel={() => setQuick(false)} width={720} footer={null}>
        {rows[index] ? <Frozen work={rows[index]} author={authorName(rows[index].authorId)} reason={reason} onReason={setReason} /> : <p>没有可处理项</p>}
        <Space style={{ marginTop: 12 }}>
          <Button onClick={() => setIndex((n) => Math.max(0, n - 1))}>上一条</Button>
          <Button onClick={() => setIndex((n) => Math.min(rows.length - 1, n + 1))}>下一条</Button>
          <Button danger onClick={() => act("reject")}>退回</Button>
          <Button type="primary" disabled={!session || !hasPublishAndReview(session.role)} onClick={() => act("both")}>通过并公开</Button>
        </Space>
        <Typography.Paragraph type="secondary">↑↓ 只浏览，← 退回，→ 通过并公开。焦点在输入框时快捷键不触发。</Typography.Paragraph>
      </Modal>
    </div>
  );
}

function Frozen({ work, author, reason, onReason }: { work: Work; author: string; reason: string; onReason: (v: string) => void }) {
  const snap = work.candidate || work.draft;
  const html = sanitizeHtml(snap.body).replace(new RegExp((work.safetyHits || []).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|") || "$^", "g"), (word) => `<mark class="hit">${word}</mark>`);
  return (
    <div>
      {work.safetyFlag && <Typography.Paragraph type="warning">表述待核：{work.safetyHits.join("、")}。须逐篇打开核对。</Typography.Paragraph>}
      <p>{({ article: "图文", note: "笔记", video: "视频" })[work.kind]} · {author} · 送审人 {work.submitterName} · {formatTime(work.submittedAt)}</p>
      <Typography.Title level={4}>{snap.title}</Typography.Title>
      {snap.summary && <p>{snap.summary}</p>}
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <p>渠道 {snap.channels.join("、") || "—"} · 范围 {snap.distribution || "—"}</p>
      {work.reviewStatus === "待审" && <Input.TextArea value={reason} placeholder="退回原因，可以留空" onChange={(e) => onReason(e.target.value)} />}
      {work.rejectReason && <p>已有退回原因：{work.rejectReason}</p>}
    </div>
  );
}
