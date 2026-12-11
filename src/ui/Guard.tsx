import { Result, Spin } from "antd";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../auth";
import type { Perm } from "../domain/types";

export function Guard({ perm, children }: { perm?: Perm; children: React.ReactNode }) {
  const { session, logout, allowed } = useAuth();
  const location = useLocation();
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (session.expiresAt < Date.now()) {
    logout();
    return <Navigate to="/login" replace state={{ expired: true }} />;
  }
  if (perm && !allowed(perm) && !(perm === "collection.edit" && allowed("collection.publish"))) {
    return <Result status="403" title="无权限访问" subTitle="这个入口不在当前岗位的授权里。深链同样会被拒绝，不会显示成空数据。" />;
  }
  return <>{children}</>;
}

export function Loading({ tip = "正在读取" }: { tip?: string }) {
  return <div style={{ padding: 48, textAlign: "center" }}><Spin tip={tip} /></div>;
}

export function LoadError({ text, onRetry }: { text: string; onRetry: () => void }) {
  return <Result status="error" title="读取失败" subTitle={text || "请重试。这不是空数据。"} extra={<a onClick={onRetry}>重试</a>} />;
}
