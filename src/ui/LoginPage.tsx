import { Button, Card, Form, Input, Typography, Alert } from "antd";
import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ACCOUNTS } from "../domain/types";
import { useAuth } from "../auth";

export function LoginPage() {
  const { login, session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const expired = Boolean((location.state as { expired?: boolean } | null)?.expired);
  const [error, setError] = useState("");
  const [form] = Form.useForm<{ name: string; password: string }>();

  if (session) {
    navigate("/admin", { replace: true });
  }

  return (
    <div className="login-page">
      <section className="login-hero">
        <div>晓艾 · 养生内容</div>
        <h1>内容管理系统</h1>
        <p>图文、笔记、视频的编辑、审核、发布与分发。数据保存在这台浏览器里，刷新后仍然在。</p>
        <p>需求原文可随时查阅。</p>
        <Button href={`${import.meta.env.BASE_URL}doc/`} target="_blank">查看需求文档</Button>
      </section>
      <section className="login-panel">
        <Card className="login-card" title="员工登录">
          {expired && <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="登录已过期，请重新登录。未提交的编辑不会自动上传。" />}
          <Form
            form={form}
            layout="vertical"
            onFinish={(values) => {
              const message = login(values.name, values.password);
              setError(message || "");
              if (!message) navigate("/admin");
            }}
          >
            <Form.Item name="name" label="姓名" rules={[{ required: true, message: "请输入姓名" }]}>
              <Input autoComplete="username" />
            </Form.Item>
            <Form.Item name="password" label="密码" rules={[{ required: true, message: "请输入密码" }]}>
              <Input.Password autoComplete="current-password" />
            </Form.Item>
            {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
            <Button type="primary" htmlType="submit" block>登录</Button>
          </Form>
          <Typography.Paragraph type="secondary" style={{ marginTop: 16, marginBottom: 0 }}>演示账号，点击即可填入</Typography.Paragraph>
          <div className="account-grid">
            {ACCOUNTS.map((account) => (
              <Button
                key={account.id}
                className="account-btn"
                onClick={() => {
                  form.setFieldsValue({ name: account.name, password: account.password });
                  const message = login(account.name, account.password);
                  setError(message || "");
                  if (!message) navigate("/admin");
                }}
              >
                <b>{account.name}</b> · {account.title}
                <div>密码 {account.password}</div>
              </Button>
            ))}
          </div>
        </Card>
      </section>
    </div>
  );
}
