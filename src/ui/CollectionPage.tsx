import { App, Button, Form, Input, Select, Space, Table } from "antd";
import { useState } from "react";
import { actorOf, useAuth } from "../auth";
import { grantAccess, listAuthors, listCollections, listGrants, listMaterials, listWorks, publishCollection, revokeAccess, saveCollection, selectableAuthors, withdrawCollection } from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime } from "../domain/text";
import { MEMBERS, type Collection } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function CollectionPage() {
  const { session, allowed } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ cols: await listCollections(), works: await listWorks(), authors: await listAuthors(), grants: await listGrants(), materials: await listMaterials() }));
  const [current, setCurrent] = useState<Collection | null>(null);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const authorName = (id: string) => data.data!.authors.find((a) => a.id === id)?.name || "—";
  const editing = current;
  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>合集管理</h2>
        {allowed("collection.edit") && <Button type="primary" onClick={() => setCurrent({ id: "", code: "", title: "", authorId: "", intro: "", coverId: "", status: "草稿", itemIds: [], publishedAt: "", rev: 0, updatedAt: "" })}>新建</Button>}
      </Space>
      {!editing && <Table rowKey="id" dataSource={data.data.cols} locale={{ emptyText: "暂无合集" }} columns={[
        { title: "标题", dataIndex: "title", render: (v: string) => v || "未命名" },
        { title: "编号", dataIndex: "code" },
        { title: "责任作者", render: (_v, row: Collection) => authorName(row.authorId) },
        { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
        { title: "条目", render: (_v, row: Collection) => row.itemIds.length },
        { title: "公开时间", dataIndex: "publishedAt", render: (v: string) => formatTime(v) },
        { title: "操作", render: (_v, row: Collection) => <Space>
          <a onClick={() => setCurrent(row)}>编辑</a>
          {allowed("collection.publish") && <a onClick={async () => { if (!session) return; const result = await publishCollection(actorOf(session), row.id); message[explain(result, "已发布").type](explain(result, "已发布").text); }}>发布</a>}
          {allowed("collection.publish") && row.status === "已发布" && <a onClick={async () => { if (!session) return; const result = await withdrawCollection(actorOf(session), row.id); message[explain(result, "已撤回").type](explain(result, "已撤回").text); }}>撤回</a>}
        </Space> },
      ]} />}
      {editing && <CollectionEditor value={editing} onBack={() => setCurrent(null)} pack={data.data} />}
    </div>
  );
}

function CollectionEditor({ value, onBack, pack }: { value: Collection; onBack: () => void; pack: { works: Awaited<ReturnType<typeof listWorks>>; authors: Awaited<ReturnType<typeof listAuthors>>; grants: Awaited<ReturnType<typeof listGrants>>; materials: Awaited<ReturnType<typeof listMaterials>> } }) {
  const { session } = useAuth();
  const { message } = App.useApp();
  const [form, setForm] = useState(value);
  const published = pack.works.filter((w) => w.publishStatus === "已公开" && w.kind !== "video");
  const grants = pack.grants.filter((g) => g.collectionId === form.id);
  return (
    <div style={{ maxWidth: 860 }}>
      <Button onClick={onBack} style={{ marginBottom: 12 }}>返回列表</Button>
      <Form layout="vertical">
        <Form.Item label="责任作者" required><Select value={form.authorId || undefined} options={selectableAuthors(pack.authors).map((a) => ({ value: a.id, label: a.name }))} onChange={(authorId) => setForm({ ...form, authorId })} /></Form.Item>
        <Form.Item label="标题" required><Input value={form.title} maxLength={160} onChange={(e) => setForm({ ...form, title: e.target.value })} /></Form.Item>
        <Form.Item label="简介"><Input.TextArea value={form.intro} onChange={(e) => setForm({ ...form, intro: e.target.value })} /></Form.Item>
        <Form.Item label="封面"><Select allowClear value={form.coverId || undefined} options={pack.materials.filter((m) => m.type === "图片" && m.processStatus === "就绪").map((m) => ({ value: m.id, label: m.title }))} onChange={(coverId) => setForm({ ...form, coverId: coverId || "" })} /></Form.Item>
        <Form.Item label="目录" extra="只能收录已发布的图文或笔记。含视频的合集默认不能发布。">
          <Select mode="multiple" value={form.itemIds} options={published.map((w) => ({ value: w.id, label: `${w.draft.title} · ${w.published?.distribution || ""}` }))} onChange={(itemIds) => setForm({ ...form, itemIds })} />
        </Form.Item>
        <Button type="primary" onClick={async () => {
          if (!session) return;
          const result = await saveCollection(actorOf(session), form);
          message[explain(result, "已保存，读者仍看原目录直到发布").type](explain(result, "已保存，读者仍看原目录直到发布").text);
          if (result.ok) setForm(result.data);
        }}>保存</Button>
      </Form>
      {form.id && <div style={{ marginTop: 24 }}>
        <h3>资格名单</h3>
        <Space wrap style={{ marginBottom: 8, width: "100%" }}>
          <Select style={{ width: 220 }} placeholder="选择会员" id="member-pick" options={MEMBERS.map((m) => ({ value: m.phone, label: `${m.name} ${m.phone}` }))} onChange={(phone) => { (document.getElementById("member-pick") as HTMLElement).dataset.phone = phone; }} />
          <Button onClick={async () => {
            if (!session) return;
            const phone = (document.getElementById("member-pick") as HTMLElement | null)?.dataset.phone || "";
            const result = await grantAccess(actorOf(session), form.id, phone);
            message[explain(result, "已授予，重复授予不另建记录").type](explain(result, "已授予，重复授予不另建记录").text);
          }}>授予</Button>
        </Space>
        <Table rowKey="id" dataSource={grants} pagination={false} columns={[
          { title: "会员", dataIndex: "memberName" },
          { title: "账号", dataIndex: "memberPhone", render: (v: string) => v.slice(0, 3) + "****" + v.slice(-4) },
          { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
          { title: "授予", render: (_v, row) => `${row.grantedBy} ${formatTime(row.grantedAt)}` },
          { title: "操作", render: (_v, row) => row.status === "已开通" ? <a onClick={async () => { if (!session) return; const result = await revokeAccess(actorOf(session), row.id); message[explain(result, "已撤销").type](explain(result, "已撤销").text); }}>撤销</a> : "—" },
        ]} />
      </div>}
    </div>
  );
}
