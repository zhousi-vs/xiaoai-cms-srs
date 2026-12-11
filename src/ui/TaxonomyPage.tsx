import { App, Button, Form, Input, InputNumber, Modal, Select, Space, Table, Tabs } from "antd";
import { useState } from "react";
import { actorOf, useAuth } from "../auth";
import { archiveCategory, categoryPath, deleteRelation, listCategories, listRelations, listTags, listWorks, mergeTags, saveCategory, saveRelation, saveTag, setCategoryStatus, setTagStatus } from "../domain/api";
import { useDb } from "../domain/useDb";
import type { Category, Tag } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function CategoryPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ cats: await listCategories(), works: await listWorks() }));
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const rows = data.data.cats.filter((c) => c.status !== "已归档").sort((a, b) => categoryPath(data.data!.cats, a.id).localeCompare(categoryPath(data.data!.cats, b.id), "zh"));
  return (
    <div>
      <Space style={{ marginBottom: 12 }}><h2 style={{ margin: 0 }}>内容分类</h2><Button type="primary" onClick={() => { form.resetFields(); setOpen(true); }}>新建</Button></Space>
      <Table rowKey="id" dataSource={rows} pagination={false} locale={{ emptyText: "暂无分类" }} columns={[
        { title: "分类名称", render: (_v, row: Category) => <span style={{ paddingLeft: (categoryPath(data.data!.cats, row.id).split(" / ").length - 1) * 16 }}>{row.name}</span> },
        { title: "路径", render: (_v, row: Category) => categoryPath(data.data!.cats, row.id) },
        { title: "顺序", dataIndex: "order" },
        { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
        { title: "子类", render: (_v, row: Category) => data.data!.cats.filter((c) => c.parentId === row.id && c.status !== "已归档").length },
        { title: "操作", render: (_v, row: Category) => <Space>
          <a onClick={() => { form.setFieldsValue(row); setOpen(true); }}>改名/移动</a>
          <a onClick={async () => { if (!session) return; const result = await setCategoryStatus(actorOf(session), row.id, row.status === "停用" ? "启用" : "停用"); message[explain(result, "已更新").type](explain(result, "已更新").text); }}>{row.status === "停用" ? "启用" : "停用"}</a>
          <a onClick={async () => { if (!session) return; const result = await archiveCategory(actorOf(session), row.id); message[explain(result, "已归档，不是物理删除").type](explain(result, "已归档，不是物理删除").text); }}>删除</a>
        </Space> },
      ]} />
      <Modal title="分类" open={open} onCancel={() => setOpen(false)} onOk={async () => {
        if (!session) return;
        const values = await form.validateFields();
        const result = await saveCategory(actorOf(session), values);
        message[explain(result, "已保存").type](explain(result, "已保存").text);
        if (result.ok) setOpen(false);
      }}>
        <Form form={form} layout="vertical">
          <Form.Item name="id" hidden><Input /></Form.Item>
          <Form.Item name="name" label="分类名称" rules={[{ required: true, message: "必填" }]}><Input maxLength={80} /></Form.Item>
          <Form.Item name="parentId" label="父级" initialValue=""><Select options={[{ value: "", label: "顶级" }, ...rows.map((c) => ({ value: c.id, label: categoryPath(data.data!.cats, c.id) }))]} /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

export function TagPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ tags: await listTags(), relations: await listRelations(), works: await listWorks() }));
  const [open, setOpen] = useState(false);
  const [merge, setMerge] = useState<Tag | null>(null);
  const [relOpen, setRelOpen] = useState(false);
  const [form] = Form.useForm();
  const [relForm] = Form.useForm();
  const [mergeForm] = Form.useForm();
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const tags = data.data.tags.filter((t) => t.status !== "已合并");
  const count = (id: string) => data.data!.works.filter((w) => w.draft.tagIds.includes(id) || w.published?.tagIds.includes(id)).length;
  return (
    <div>
      <h2 style={{ marginTop: 0 }}>内容标签</h2>
      <Tabs items={[
        { key: "words", label: "词表", children: <>
          <Button type="primary" style={{ marginBottom: 12 }} onClick={() => { form.resetFields(); setOpen(true); }}>新建</Button>
          <Table rowKey="id" dataSource={tags} locale={{ emptyText: "暂无标签" }} columns={[
            { title: "标准名称", dataIndex: "name" },
            { title: "别名", render: (_v, row: Tag) => row.aliases.join("、") || "—" },
            { title: "顺序", dataIndex: "order" },
            { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
            { title: "引用", render: (_v, row: Tag) => count(row.id) },
            { title: "操作", render: (_v, row: Tag) => <Space>
              <a onClick={() => { form.setFieldsValue(row); setOpen(true); }}>编辑</a>
              <a onClick={async () => { if (!session) return; const result = await setTagStatus(actorOf(session), row.id, row.status === "停用" ? "启用" : "停用"); message[explain(result, "已更新").type](explain(result, "已更新").text); }}>{row.status === "停用" ? "启用" : "停用"}</a>
              <a onClick={() => { setMerge(row); mergeForm.resetFields(); }}>合并</a>
            </Space> },
          ]} />
        </> },
        { key: "rel", label: "标签关系", children: <>
          <Button style={{ marginBottom: 12 }} onClick={() => setRelOpen(true)}>新增关系</Button>
          <Table rowKey="id" dataSource={data.data.relations} locale={{ emptyText: "暂无关系" }} columns={[
            { title: "主体", render: (_v, row) => data.data!.tags.find((t) => t.id === row.fromId)?.name },
            { title: "关系", dataIndex: "type" },
            { title: "客体", render: (_v, row) => data.data!.tags.find((t) => t.id === row.toId)?.name },
            { title: "操作", render: (_v, row) => <a onClick={async () => { if (!session) return; await deleteRelation(actorOf(session), row.id); }}>删除</a> },
          ]} />
        </> },
      ]} />
      <Modal title="标签" open={open} onCancel={() => setOpen(false)} onOk={async () => {
        if (!session) return;
        const values = await form.validateFields();
        const result = await saveTag(actorOf(session), values);
        message[explain(result, "已保存").type](explain(result, "已保存").text);
        if (result.ok) setOpen(false);
      }}>
        <Form form={form} layout="vertical"><Form.Item name="id" hidden><Input /></Form.Item><Form.Item name="name" label="标准名称" rules={[{ required: true }]}><Input maxLength={80} /></Form.Item><Form.Item name="order" label="选择顺序" initialValue={0}><InputNumber /></Form.Item></Form>
      </Modal>
      <Modal title="新增关系" open={relOpen} onCancel={() => setRelOpen(false)} onOk={async () => {
        if (!session) return;
        const values = await relForm.validateFields();
        const result = await saveRelation(actorOf(session), values.fromId, values.type, values.toId);
        message[explain(result, "已添加").type](explain(result, "已添加").text);
        if (result.ok) setRelOpen(false);
      }}>
        <Form form={relForm} layout="vertical">
          <Form.Item name="fromId" label="主体" rules={[{ required: true }]}><Select options={tags.map((t) => ({ value: t.id, label: t.name }))} /></Form.Item>
          <Form.Item name="type" label="关系" rules={[{ required: true }]}><Select options={["上位词", "相关", "适用于", "部位"].map((v) => ({ value: v, label: v }))} /></Form.Item>
          <Form.Item name="toId" label="客体" rules={[{ required: true }]}><Select options={tags.map((t) => ({ value: t.id, label: t.name }))} /></Form.Item>
        </Form>
      </Modal>
      <Modal title={`把「${merge?.name || ""}」合并到`} open={!!merge} onCancel={() => setMerge(null)} onOk={async () => {
        if (!session || !merge) return;
        const values = await mergeForm.validateFields();
        const result = await mergeTags(actorOf(session), merge.id, values.targetId);
        message[explain(result, "已合并，历史稿按新词展示并去重").type](explain(result, "已合并，历史稿按新词展示并去重").text);
        if (result.ok) setMerge(null);
      }}>
        <Form form={mergeForm}><Form.Item name="targetId" label="保留的标准词" rules={[{ required: true }]}><Select options={tags.filter((t) => t.id !== merge?.id).map((t) => ({ value: t.id, label: t.name }))} /></Form.Item></Form>
      </Modal>
    </div>
  );
}
