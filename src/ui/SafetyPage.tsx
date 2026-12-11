import { App, Button, Form, Input, Select, Space, Table, Tabs } from "antd";
import { useState } from "react";
import { actorOf, useAuth } from "../auth";
import { deleteWord, listAudits, listKeywords, listWords, saveKeyword, saveWord } from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime } from "../domain/text";
import { LoadError, Loading } from "./Guard";

export function SafetyPage() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(async () => ({ words: await listWords(), keywords: await listKeywords() }));
  const [form] = Form.useForm();
  const [open, setOpen] = useState(false);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  return (
    <div>
      <h2 style={{ marginTop: 0 }}>内容安全</h2>
      <p>送审时扫描标题、摘要和正文。阻断词不能送审；提示词可以送审，但审核列表会标成「表述待核」。</p>
      <Tabs items={[{
        key: "words",
        label: "敏感词",
        children: <>
          <Button type="primary" style={{ marginBottom: 12 }} onClick={() => { form.resetFields(); form.setFieldsValue({ level: "block", enabled: true }); setOpen(true); }}>新增</Button>
          <Table rowKey="id" dataSource={data.data.words} columns={[
            { title: "词", dataIndex: "word" },
            { title: "级别", dataIndex: "level", render: (v: string) => ({ block: "阻断", review: "提示", mask: "掩码" })[v] || v },
            { title: "启用", dataIndex: "enabled", render: (v: boolean) => v ? "是" : "否" },
            { title: "操作", render: (_v, row) => <a onClick={async () => { if (!session) return; await deleteWord(actorOf(session), row.id); }}>删除</a> },
          ]} />
          {open && <Form form={form} layout="inline" style={{ marginTop: 12, rowGap: 8 }} onFinish={async (values) => {
            if (!session) return;
            const result = await saveWord(actorOf(session), { id: "", ...values });
            message[result.ok ? "success" : "error"](result.ok ? "已保存" : result.message);
            if (result.ok) setOpen(false);
          }}>
            <Form.Item name="word" rules={[{ required: true }]}><Input placeholder="至少 2 个字" /></Form.Item>
            <Form.Item name="level"><Select style={{ width: 120 }} options={[{ value: "block", label: "阻断" }, { value: "review", label: "提示" }, { value: "mask", label: "掩码" }]} /></Form.Item>
            <Form.Item name="enabled" hidden><Input /></Form.Item>
            <Button htmlType="submit" type="primary">保存</Button>
          </Form>}
        </>,
      }, {
        key: "kw",
        label: "搜索词",
        children: <KeywordTable />,
      }]} />
    </div>
  );
}

function KeywordTable() {
  const { session } = useAuth();
  const { message } = App.useApp();
  const data = useDb(listKeywords);
  const [word, setWord] = useState("");
  if (!data.data) return null;
  return (
    <div>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input value={word} placeholder="新词，同一渠道不重复" onChange={(e) => setWord(e.target.value)} />
        <Button onClick={async () => {
          if (!session) return;
          const result = await saveKeyword(actorOf(session), { id: "", word, channel: "小程序", enabled: true, order: data.data!.length });
          message[result.ok ? "success" : "error"](result.ok ? "已加入下拉词" : result.message);
          if (result.ok) setWord("");
        }}>添加</Button>
      </Space>
      <Table rowKey="id" dataSource={data.data} columns={[
        { title: "词条", dataIndex: "word" },
        { title: "渠道", dataIndex: "channel" },
        { title: "顺序", dataIndex: "order" },
      ]} />
    </div>
  );
}

export function AuditPage() {
  const data = useDb(listAudits);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  return (
    <div>
      <h2 style={{ marginTop: 0 }}>审计日志</h2>
      <Table rowKey="id" dataSource={data.data} locale={{ emptyText: "暂无记录" }} columns={[
        { title: "时间", dataIndex: "at", render: (v: string) => formatTime(v) },
        { title: "操作人", dataIndex: "actor" },
        { title: "动作", dataIndex: "action" },
        { title: "对象", dataIndex: "target" },
        { title: "说明", dataIndex: "detail" },
      ]} />
    </div>
  );
}
