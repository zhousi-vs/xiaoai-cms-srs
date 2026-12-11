import { Alert, Button, Form, Input } from "antd";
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

  if (session) navigate("/admin", { replace: true });

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="brand-mark">艾</div>
        <h1>登录晓艾</h1>
        <p style={{ color: "#8c8c8c", marginTop: 0 }}>内容运营后台。稿件保存在这台浏览器里。</p>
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
            <Input size="large" autoComplete="username" />
          </Form.Item>
          <Form.Item name="password" label="密码" rules={[{ required: true, message: "请输入密码" }]}>
            <Input.Password size="large" autoComplete="current-password" />
          </Form.Item>
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 12 }} />}
          <Button type="primary" htmlType="submit" block size="large">登录</Button>
        </Form>
        <p style={{ color: "#8c8c8c", margin: "18px 0 8px" }}>演示账号，点击即可进入</p>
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
              <div style={{ color: "#8c8c8c" }}>密码 {account.password}</div>
            </Button>
          ))}
        </div>
        <div style={{ marginTop: 16 }}><a href={`${import.meta.env.BASE_URL}doc/`} target="_blank" rel="noreferrer">查看需求文档</a></div>
      </div>
    </div>
  );
}
