import { useEffect, useState, type ReactNode } from "react";
import { Button, Dropdown, Layout, Modal } from "antd";
import { App } from "antd";
import {
  AppstoreOutlined,
  AuditOutlined,
  FileTextOutlined,
  FolderOpenOutlined,
  LogoutOutlined,
  MenuOutlined,
  MobileOutlined,
  PlusOutlined,
  SafetyOutlined,
  NodeIndexOutlined,
  TeamOutlined,
  VideoCameraOutlined,
  ReadOutlined,
} from "@ant-design/icons";
import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth, actorOf } from "../auth";
import { exportData, importData, resetDemo } from "../domain/api";
import type { Perm } from "../domain/types";

const { Sider, Header, Content } = Layout;

const GROUPS: { title: string; items: { key: string; label: string; perm: Perm; icon: ReactNode }[] }[] = [
  { title: "概览", items: [{ key: "/admin", label: "工作台", perm: "content.view", icon: <AppstoreOutlined /> }] },
  {
    title: "内容",
    items: [
      { key: "/admin/articles", label: "文章", perm: "content.view", icon: <FileTextOutlined /> },
      { key: "/admin/notes", label: "笔记", perm: "content.view", icon: <ReadOutlined /> },
      { key: "/admin/videos", label: "视频", perm: "content.view", icon: <VideoCameraOutlined /> },
      { key: "/admin/collections", label: "合集", perm: "collection.edit", icon: <ReadOutlined /> },
    ],
  },
  {
    title: "审核与素材",
    items: [
      { key: "/admin/review", label: "内容审核", perm: "review.view", icon: <AuditOutlined /> },
      { key: "/admin/materials", label: "素材库", perm: "material.manage", icon: <FolderOpenOutlined /> },
    ],
  },
  {
    title: "运营",
    items: [
      { key: "/admin/categories", label: "栏目", perm: "taxonomy.manage", icon: <AppstoreOutlined /> },
      { key: "/admin/graph", label: "知识图谱", perm: "graph.view", icon: <NodeIndexOutlined /> },
      { key: "/admin/authors", label: "创作者", perm: "author.view", icon: <TeamOutlined /> },
      { key: "/admin/safety", label: "内容安全", perm: "safety.manage", icon: <SafetyOutlined /> },
      { key: "/admin/audit", label: "审计日志", perm: "audit.view", icon: <AuditOutlined /> },
    ],
  },
];

export function AdminLayout() {
  const { session, logout, allowed } = useAuth();
  const { message } = App.useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [narrow, setNarrow] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const visible = (perm: Perm, key: string) => allowed(perm) || (key === "/admin/collections" && allowed("collection.publish"));
  const active = (key: string) => location.pathname === key || (key !== "/admin" && location.pathname.startsWith(key));

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 992px)");
    const apply = () => {
      setNarrow(mq.matches);
      if (mq.matches) setNavOpen(false);
    };
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => { setNavOpen(false); }, [location.pathname]);

  return (
    <Layout style={{ minHeight: "100vh", background: "#f5f6f8" }}>
      {narrow && navOpen && <button className="nav-mask" type="button" aria-label="关闭菜单" onClick={() => setNavOpen(false)} />}
      <Sider className="admin-sider" collapsed={narrow && !navOpen} collapsedWidth={0} trigger={null} width={216} theme="light">
        <div className="brand"><div className="brand-mark">艾</div><div><b>晓艾</b><span>内容运营</span></div></div>
        {allowed("content.edit") && (
          <Dropdown
            menu={{
              items: [
                { key: "article", label: <Link to="/admin/articles/edit/new">写文章</Link> },
                { key: "note", label: <Link to="/admin/notes/edit/new">发笔记</Link> },
                { key: "video", label: <Link to="/admin/videos/edit/new">发视频</Link> },
              ],
            }}
          >
            <button className="publish-cta" type="button"><PlusOutlined /> 新建内容</button>
          </Dropdown>
        )}
        {GROUPS.map((group) => {
          const items = group.items.filter((item) => visible(item.perm, item.key));
          if (!items.length) return null;
          return (
            <div key={group.title}>
              <div className="nav-group">{group.title}</div>
              {items.map((item) => (
                <Link key={item.key} to={item.key} className={`nav-link ${active(item.key) ? "active" : ""}`}>
                  {item.icon}<span>{item.label}</span>
                </Link>
              ))}
            </div>
          );
        })}
      </Sider>
      <Layout style={{ background: "transparent" }}>
        <Header className="admin-top">
          {narrow && <Button type="text" icon={<MenuOutlined />} aria-label="打开菜单" onClick={() => setNavOpen(true)} />}
          <div style={{ flex: 1 }} />
          <Link to="/mini"><Button type="text" icon={<MobileOutlined />}>小程序</Button></Link>
          <Button className="doc-link" type="text" href={`${import.meta.env.BASE_URL}doc/`} target="_blank">需求文档</Button>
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
              <Button type="text">数据</Button>
            </Dropdown>
          )}
          <div className="who">
            <div className="avatar">{session?.name.slice(0, 1)}</div>
            <div className="who-meta">{session?.name}<small>{session?.title}</small></div>
          </div>
          <Button type="text" icon={<LogoutOutlined />} onClick={() => { logout(); navigate("/login"); }} />
        </Header>
        <Content className="admin-content">
          <Outlet />
        </Content>
      </Layout>
    </Layout>
  );
}
