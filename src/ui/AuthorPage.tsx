import { App, Button, Form, Input, Select, Space, Table, Tabs } from "antd";
import { useState } from "react";
import { actorOf, useAuth } from "../auth";
import { decideApplication, listApplications, listAuthors, listSources, saveAuthor, saveSource, setAuthorSignature } from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime } from "../domain/text";
import type { Author, SourceAccount } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { StatusTag, explain } from "./widgets";

export function AuthorPage() {
  const { session, allowed } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ authors: await listAuthors(), apps: await listApplications(), sources: await listSources() }));
  const [author, setAuthor] = useState<Author | null>(null);
  const [source, setSource] = useState<SourceAccount | null>(null);
  const [reason, setReason] = useState("");
  const [form] = Form.useForm();
  const [sourceForm] = Form.useForm();
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  return (
    <div>
      <h2 style={{ marginTop: 0 }}>创作者管理</h2>
      <Tabs items={[
        { key: "list", label: "作者列表", children: <>
          {allowed("author.manage") && <Button type="primary" style={{ marginBottom: 12 }} onClick={() => { form.resetFields(); form.setFieldsValue({ type: "企业", signatureStatus: "可用", activation: "—", certification: "待核验", owner: "平台运营", source: "企业建档" }); setAuthor({} as Author); }}>新建企业作者</Button>}
          <Table rowKey="id" dataSource={data.data.authors} locale={{ emptyText: "暂无作者" }} columns={[
            { title: "公开署名", dataIndex: "name" },
            { title: "编号", dataIndex: "code" },
            { title: "类型", dataIndex: "type" },
            { title: "归属", dataIndex: "owner" },
            { title: "激活", dataIndex: "activation", render: (v: string) => <StatusTag value={v} /> },
            { title: "认证", dataIndex: "certification", render: (v: string) => <StatusTag value={v} /> },
            { title: "头衔", dataIndex: "title", render: (v: string) => v || "—" },
            { title: "署名", dataIndex: "signatureStatus", render: (v: string) => <StatusTag value={v} /> },
            { title: "操作", render: (_v, row: Author) => allowed("author.manage") && <Space>
              {row.type === "企业" && <a onClick={() => { form.setFieldsValue(row); setAuthor(row); }}>编辑</a>}
              <a onClick={async () => { if (!session) return; const next = row.signatureStatus === "已暂停" ? "可用" : "已暂停"; const result = await setAuthorSignature(actorOf(session), row.id, next); message[explain(result, next === "已暂停" ? "已暂停，旧作不下架" : "已恢复").type](explain(result, "已更新").text); }}>{row.signatureStatus === "已暂停" ? "恢复" : "暂停"}</a>
            </Space> },
          ]} />
        </> },
        { key: "apply", label: "激活审批", children: <>
          {!allowed("author.review") && <p>当前岗位不能审批。</p>}
          <Table rowKey="id" dataSource={data.data.apps} columns={[
            { title: "时间", dataIndex: "submittedAt", render: (v: string) => formatTime(v) },
            { title: "用户", dataIndex: "userMask" },
            { title: "申请署名", dataIndex: "name" },
            { title: "签署", dataIndex: "signed" },
            { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
            { title: "操作", render: (_v, row) => allowed("author.review") && (row.status === "待审批" || row.status === "需补正") && <Space>
              <a onClick={async () => { if (!session) return; const result = await decideApplication(actorOf(session), row.id, true, ""); message[explain(result, "已通过，不授予后台权限").type](explain(result, "已通过，不授予后台权限").text); }}>通过</a>
              <a onClick={async () => { if (!session) return; const text = reason || window.prompt("补正原因") || ""; setReason(text); const result = await decideApplication(actorOf(session), row.id, false, text); message[explain(result, "已退回补正").type](explain(result, "已退回补正").text); }}>退回补正</a>
            </Space> },
          ]} />
        </> },
        { key: "source", label: "来源账号", children: <>
          {allowed("author.manage") && <Button style={{ marginBottom: 12 }} onClick={() => { sourceForm.resetFields(); setSource({} as SourceAccount); }}>登记账号</Button>}
          <Table rowKey="id" dataSource={data.data.sources} columns={[
            { title: "平台", dataIndex: "platform" },
            { title: "外部账号", dataIndex: "account" },
            { title: "归属核验", dataIndex: "verifyStatus", render: (v: string) => <StatusTag value={v} /> },
            { title: "作品授权", dataIndex: "authStatus", render: (v: string) => <StatusTag value={v} /> },
            { title: "期限", dataIndex: "until", render: (v: string) => v || "—" },
          ]} />
        </> },
      ]} />
      {author && <Form form={form} style={{ display: "none" }} />}
      {author && allowed("author.manage") && <AuthorModal form={form} onClose={() => setAuthor(null)} onOk={async () => {
        if (!session) return;
        const values = await form.validateFields();
        const result = await saveAuthor(actorOf(session), { bio: "", coverId: "", title: "", code: "", ...values });
        message[explain(result, "已保存").type](explain(result, "已保存").text);
        if (result.ok) setAuthor(null);
      }} />}
      {source && <SourceModal form={sourceForm} onClose={() => setSource(null)} onOk={async () => {
        if (!session) return;
        const values = await sourceForm.validateFields();
        const result = await saveSource(actorOf(session), values);
        message[explain(result, "已登记").type](explain(result, "已登记").text);
        if (result.ok) setSource(null);
      }} />}
    </div>
  );
}

function AuthorModal({ form, onClose, onOk }: { form: ReturnType<typeof Form.useForm>[0]; onClose: () => void; onOk: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", display: "grid", placeItems: "center", zIndex: 20 }} onClick={onClose}>
      <div style={{ background: "#fff", padding: 20, width: 440, borderRadius: 12 }} onClick={(e) => e.stopPropagation()}>
        <h3>企业作者</h3>
        <Form form={form} layout="vertical">
          <Form.Item name="id" hidden><Input /></Form.Item>
          <Form.Item name="type" hidden><Input /></Form.Item>
          <Form.Item name="activation" hidden><Input /></Form.Item>
          <Form.Item name="code" hidden><Input /></Form.Item>
          <Form.Item name="coverId" hidden><Input /></Form.Item>
          <Form.Item name="name" label="公开署名" rules={[{ required: true }]}><Input maxLength={100} /></Form.Item>
          <Form.Item name="owner" label="维护归属" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="source" label="创建来源"><Input /></Form.Item>
          <Form.Item name="bio" label="公开简介"><Input.TextArea /></Form.Item>
          <Form.Item name="title" label="拟公开认证头衔"><Input maxLength={40} /></Form.Item>
          <Form.Item name="certification" label="认证状态"><Select options={["待核验", "已认证", "已拒绝", "—"].map((v) => ({ value: v, label: v }))} /></Form.Item>
          <Form.Item name="signatureStatus" label="署名状态"><Select options={[{ value: "可用", label: "可用" }, { value: "已暂停", label: "已暂停" }]} /></Form.Item>
        </Form>
        <Space><Button onClick={onClose}>取消</Button><Button type="primary" onClick={onOk}>保存</Button></Space>
      </div>
    </div>
  );
}

function SourceModal({ form, onClose, onOk }: { form: ReturnType<typeof Form.useForm>[0]; onClose: () => void; onOk: () => void }) {
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,.35)", display: "grid", placeItems: "center", zIndex: 20 }} onClick={onClose}>
      <div style={{ background: "#fff", padding: 20, width: 440, borderRadius: 12 }} onClick={(e) => e.stopPropagation()}>
        <h3>来源账号</h3>
        <Form form={form} layout="vertical">
          <Form.Item name="id" hidden><Input /></Form.Item>
          <Form.Item name="platform" label="来源平台" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="account" label="外部账号标识" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="verifyStatus" label="归属核验" initialValue="已核验"><Select options={["未核验", "已核验"].map((v) => ({ value: v, label: v }))} /></Form.Item>
          <Form.Item name="authStatus" label="作品授权" initialValue="未授权"><Select options={["未授权", "部分作品已授权", "已授权"].map((v) => ({ value: v, label: v }))} /></Form.Item>
          <Form.Item name="until" label="授权期限"><Input placeholder="YYYY-MM-DD，不默认永久" /></Form.Item>
        </Form>
        <Space><Button onClick={onClose}>取消</Button><Button type="primary" onClick={onOk}>保存</Button></Space>
      </div>
    </div>
  );
}
