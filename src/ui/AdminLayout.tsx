import type { ReactNode } from "react";
import { Button, Dropdown, Layout, Menu, Modal, Space, Typography } from "antd";
import { App } from "antd";
import {
  AppstoreOutlined,
  AuditOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  LogoutOutlined,
  MobileOutlined,
  SafetyOutlined,
  TagsOutlined,
  TeamOutlined,
  VideoCameraOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth, actorOf } from "../auth";
import { exportData, importData, resetDemo } from "../domain/api";
import type { Perm } from "../domain/types";

const { Sider, Header, Content } = Layout;

const ITEMS: { key: string; label: string; perm: Perm; icon: ReactNode }[] = [
  { key: "/admin", label: "工作台", perm: "content.view", icon: <AppstoreOutlined /> },
  { key: "/admin/articles", label: "文章管理", perm: "content.view", icon: <FileTextOutlined /> },
  { key: "/admin/notes", label: "图文笔记", perm: "content.view", icon: <ReadOutlined /> },
  { key: "/admin/videos", label: "视频管理", perm: "content.view", icon: <VideoCameraOutlined /> },
  { key: "/admin/review", label: "内容审核", perm: "review.view", icon: <AuditOutlined /> },
  { key: "/admin/materials", label: "素材中心", perm: "material.manage", icon: <FolderOpenOutlined /> },
  { key: "/admin/categories", label: "内容分类", perm: "taxonomy.manage", icon: <AppstoreOutlined /> },
  { key: "/admin/tags", label: "内容标签", perm: "taxonomy.manage", icon: <TagsOutlined /> },
  { key: "/admin/collections", label: "合集管理", perm: "collection.edit", icon: <ReadOutlined /> },
  { key: "/admin/authors", label: "创作者", perm: "author.view", icon: <TeamOutlined /> },
  { key: "/admin/safety", label: "内容安全", perm: "safety.manage", icon: <SafetyOutlined /> },
  { key: "/admin/audit", label: "审计日志", perm: "audit.view", icon: <AuditOutlined /> },
];

export function AdminLayout() {
  const { session, logout, allowed } = useAuth();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const selected = ITEMS.map((item) => item.key)
    .filter((key) => location.pathname === key || (key !== "/admin" && location.pathname.startsWith(key)))
    .sort((a, b) => b.length - a.length)[0];

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <Sider breakpoint="lg" collapsedWidth={0} theme="dark" width={220} style={{ background: "#143028" }}>
        <div style={{ color: "#fff", padding: "18px 16px 8px" }}>
          <div style={{ fontWeight: 700 }}>晓艾 CMS</div>
          <div style={{ color: "#9fb8ae", fontSize: 12 }}>内容运营</div>
        </div>
        <Menu
          theme="dark"
          mode="inline"
          selectedKeys={[selected || "/admin"]}
          style={{ background: "transparent" }}
          items={ITEMS.filter((item) => allowed(item.perm) || (item.key === "/admin/collections" && allowed("collection.publish"))).map((item) => ({
            key: item.key,
            icon: item.icon,
            label: <Link to={item.key}>{item.label}</Link>,
          }))}
        />
      </Sider>
      <Layout>
        <Header style={{ background: "#fff", display: "flex", alignItems: "center", gap: 12, padding: "0 16px", borderBottom: "1px solid #e6eeea" }}>
          <Typography.Text type="secondary">内容管理系统</Typography.Text>
          <div style={{ flex: 1 }} />
          <Space>
            <Link to="/mini"><Button icon={<MobileOutlined />}>小程序</Button></Link>
            <Button href={`${import.meta.env.BASE_URL}doc/`} target="_blank">需求文档</Button>
            {session && allowed("system.reset") && (
              <Dropdown
                menu={{
                  items: [
                    { key: "export", label: "导出 JSON" },
                    { key: "import", label: "导入 JSON" },
                    { key: "reset", label: "重置演示数据", danger: true },
                  ],
                  onClick: async ({ key }) => {
                    if (!session) return;
                    if (key === "export") {
                      const text = await exportData();
                      const blob = new Blob([text], { type: "application/json" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "xiaoai-cms.json";
                      a.click();
                      URL.revokeObjectURL(url);
                    }
                    if (key === "import") {
                      const input = document.createElement("input");
                      input.type = "file";
                      input.accept = "application/json";
                      input.onchange = async () => {
                        const file = input.files?.[0];
                        if (!file) return;
                        const result = await importData(actorOf(session), await file.text());
                        message[result.ok ? "success" : "error"](result.ok ? "已导入" : result.message);
                      };
                      input.click();
                    }
                    if (key === "reset") {
                      Modal.confirm({
                        title: "重置演示数据？",
                        content: "本机的内容、素材和日志会清掉，并恢复初始示例。",
                        okText: "重置",
                        okButtonProps: { danger: true },
                        onOk: async () => {
                          const result = await resetDemo(actorOf(session));
                          message[result.ok ? "success" : "error"](result.ok ? "已恢复演示数据" : result.message);
                        },
                      });
                    }
                  },
                }}
              >
                <Button>数据</Button>
              </Dropdown>
            )}
            <span>{session?.name} · {session?.title}</span>
            <Button icon={<LogoutOutlined />} onClick={() => { logout(); navigate("/login"); }}>退出</Button>
          </Space>
        </Header>
        <Content style={{ padding: 20 }}>
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
