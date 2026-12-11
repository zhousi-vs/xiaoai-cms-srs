import { Alert, App, Button, Form, Input, InputNumber, Space, Table } from "antd";
import { useState } from "react";
import { Link } from "react-router-dom";
import { actorOf, useAuth } from "../auth";
import { archiveCategory, listCategories, listWorks, saveCategory, setCategoryStatus } from "../domain/api";
import { listNodes } from "../domain/graph";
import { useDb } from "../domain/useDb";
import type { Category } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function CategoryPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ cats: await listCategories(), works: await listWorks(), nodes: await listNodes() }));
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm();
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const rows = data.data.cats.filter((c) => c.status !== "已归档").sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "zh"));
  const count = (id: string, publishedOnly: boolean) =>
    data.data!.works.filter((w) => {
      const snaps = publishedOnly ? [w.published] : [w.draft, w.candidate, w.published];
      return snaps.some((s) => s?.categoryId === id) && (!publishedOnly || (w.publishStatus === "已公开" && w.published?.distribution === "公开目录"));
    }).length;
  return (
    <div className="stack-page">
      <div className="page-head">
        <div>
          <h2>栏目</h2>
          <p className="muted">单层、单选。用于小程序导航、分栏目统计，并作为图谱里的顶层节点。</p>
        </div>
        <Button type="primary" onClick={() => { form.resetFields(); form.setFieldsValue({ order: rows.length }); setOpen(true); }}>新建栏目</Button>
      </div>
      {rows.filter((c) => c.status === "启用").length > 10 && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="启用栏目已超过 10 个，导航会变挤。建议合并到 5–10 个。" />}
      {open && (
        <Form
          form={form}
          layout="inline"
          className="inline-form"
          onFinish={async (values) => {
            if (!session) return;
            const result = await saveCategory(actorOf(session), values);
            message[explain(result, "已保存，并同步到图谱").type](explain(result, "已保存，并同步到图谱").text);
            if (result.ok) setOpen(false);
          }}
        >
          <Form.Item name="id" hidden><Input /></Form.Item>
          <Form.Item name="name" rules={[{ required: true, message: "必填" }]}><Input placeholder="栏目名称" maxLength={80} /></Form.Item>
          <Form.Item name="order" initialValue={0}><InputNumber placeholder="顺序" /></Form.Item>
          <Button htmlType="submit" type="primary">保存</Button>
          <Button onClick={() => setOpen(false)}>取消</Button>
        </Form>
      )}
      <Table
        rowKey="id"
        dataSource={rows}
        pagination={false}
        scroll={{ x: "max-content" }}
        locale={{ emptyText: "还没有栏目" }}
        columns={[
          { title: "栏目", dataIndex: "name" },
          { title: "顺序", dataIndex: "order", width: 80 },
          { title: "状态", dataIndex: "status", width: 90, render: (v: string) => <StatusTag value={v} /> },
          { title: "稿件", width: 80, render: (_v, row: Category) => count(row.id, false) },
          { title: "已公开", width: 90, render: (_v, row: Category) => count(row.id, true) },
          {
            title: "图谱节点",
            render: (_v, row: Category) => {
              const node = data.data!.nodes.find((n) => n.categoryId === row.id);
              return node ? <Link to={`/admin/graph/${node.id}`}>{node.name}</Link> : "—";
            },
          },
          {
            title: "操作",
            render: (_v, row: Category) => (
              <Space wrap>
                <a onClick={() => { form.setFieldsValue(row); setOpen(true); }}>改名</a>
                <a onClick={async () => {
                  if (!session) return;
                  const result = await setCategoryStatus(actorOf(session), row.id, row.status === "停用" ? "启用" : "停用");
                  message[explain(result, "已更新，已公开的作品不会因此撤下").type](explain(result, "已更新，已公开的作品不会因此撤下").text);
                }}>{row.status === "停用" ? "启用" : "停用"}</a>
                <a onClick={async () => {
                  if (!session) return;
                  const result = await archiveCategory(actorOf(session), row.id);
                  message[explain(result, "已归档").type](explain(result, "已归档").text);
                }}>删除</a>
              </Space>
            ),
          },
        ]}
      />
    </div>
  );
}
