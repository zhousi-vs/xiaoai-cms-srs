import { App, Button, Form, Input, Modal, Select, Space, Table, Upload } from "antd";
import { useState } from "react";
import { actorOf, useAuth } from "../auth";
import { archiveMaterial, listMaterials, poolMaterial, uploadMaterial } from "../domain/api";
import { useDb } from "../domain/useDb";
import type { Material } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function MaterialPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(listMaterials);
  const [filters, setFilters] = useState({ title: "", type: "", status: "" });
  const [pool, setPool] = useState<Material | null>(null);
  const [form] = Form.useForm();
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const rows = data.data.filter((item) => {
    if (filters.title && !item.title.includes(filters.title.trim())) return false;
    if (filters.type && item.type !== filters.type) return false;
    if (filters.status && item.processStatus !== filters.status) return false;
    return true;
  });
  return (
    <div>
      <Space style={{ marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>素材管理中心</h2>
        <Upload accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" showUploadList={false} beforeUpload={async (file) => {
          if (!session) return false;
          const result = await uploadMaterial(actorOf(session), file, "根目录");
          message[explain(result, "已接收，处理完成后才能归库或送审").type](explain(result, "已接收，处理完成后才能归库或送审").text);
          return false;
        }}><Button type="primary">上传</Button></Upload>
      </Space>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input placeholder="标题" value={filters.title} onChange={(e) => setFilters({ ...filters, title: e.target.value })} />
        <Select allowClear placeholder="类型" style={{ width: 120 }} onChange={(type) => setFilters({ ...filters, type: type || "" })} options={["图片", "视频"].map((v) => ({ value: v, label: v }))} />
        <Select allowClear placeholder="处理状态" style={{ width: 140 }} onChange={(status) => setFilters({ ...filters, status: status || "" })} options={["处理中", "就绪", "失败", "已归档"].map((v) => ({ value: v, label: v }))} />
      </Space>
      <Table rowKey="id" dataSource={rows} locale={{ emptyText: "暂无素材" }} pagination={{ pageSize: 20 }} columns={[
        { title: "预览", render: (_v, row: Material) => row.type === "图片" && row.dataUrl ? <img src={row.dataUrl} alt="" width={48} height={48} style={{ objectFit: "cover" }} /> : row.type },
        { title: "库内标题", dataIndex: "title" },
        { title: "素材夹", dataIndex: "folder" },
        { title: "类型", dataIndex: "type" },
        { title: "来源", dataIndex: "source" },
        { title: "处理", dataIndex: "processStatus", render: (v: string) => <StatusTag value={v} /> },
        { title: "入池", dataIndex: "poolStatus", render: (v: string) => <StatusTag value={v} /> },
        { title: "操作", render: (_v, row: Material) => <Space>
          {row.processStatus === "就绪" && row.poolStatus === "未入池" && <a onClick={() => { setPool(row); form.setFieldsValue(row); }}>归入素材库</a>}
          {row.processStatus === "就绪" && <a onClick={async () => { if (!session) return; const result = await archiveMaterial(actorOf(session), row.id); message[explain(result, "已归档").type](explain(result, "已归档").text); }}>归档</a>}
          {row.failReason && <span>{row.failReason}</span>}
        </Space> },
      ]} />
      <Modal title="归入素材库" open={!!pool} onCancel={() => setPool(null)} onOk={async () => {
        if (!session || !pool) return;
        const values = await form.validateFields();
        const result = await poolMaterial(actorOf(session), pool.id, values);
        message[explain(result, "已归入平台库").type](explain(result, "已归入平台库").text);
        if (result.ok) setPool(null);
      }}>
        <Form form={form} layout="vertical">
          <Form.Item name="title" label="库内标题" rules={[{ required: true, message: "必填" }]}><Input /></Form.Item>
          <Form.Item name="folder" label="素材夹"><Input placeholder="根目录" /></Form.Item>
          <Form.Item name="copyright" label="来源与版权证明" rules={[{ required: true, message: "来源稿不等于版权凭据" }]}><Input.TextArea /></Form.Item>
          <Form.Item name="reuseScope" label="复用范围" rules={[{ required: true, message: "必填" }]}><Input /></Form.Item>
          <Form.Item name="alt" label="替代文本"><Input /></Form.Item>
          <Form.Item name="caption" label="图注"><Input /></Form.Item>
        </Form>
      </Modal>
    </div>
  );
}
