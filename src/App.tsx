import { useEffect, useState } from "react";
import { HashRouter, Navigate, Route, Routes } from "react-router-dom";
import { Spin } from "antd";
import { AuthProvider } from "./auth";
import { initCms } from "./domain/api";
import { Guard } from "./ui/Guard";
import { AdminLayout } from "./ui/AdminLayout";
import { LoginPage } from "./ui/LoginPage";
import { Dashboard } from "./ui/Dashboard";
import { WorkEdit, WorkList } from "./ui/WorkPages";
import { ReviewPage } from "./ui/ReviewPage";
import { MaterialPage } from "./ui/MaterialPage";
import { CategoryPage } from "./ui/TaxonomyPage";
import { GraphPage } from "./ui/GraphPage";
import { CollectionPage } from "./ui/CollectionPage";
import { AuthorPage } from "./ui/AuthorPage";
import { AuditPage, SafetyPage } from "./ui/SafetyPage";
import { MiniApp } from "./mini/MiniApp";

export function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    initCms().then(() => setReady(true)).catch((err: unknown) => setError(err instanceof Error ? err.message : "无法打开本地数据库"));
  }, []);
  if (error) return <div style={{ padding: 24 }}>读取失败：{error}</div>;
  if (!ready) return <div style={{ padding: 80, textAlign: "center" }}><Spin tip="正在准备内容库" /></div>;
  return (
    <AuthProvider>
      <HashRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/mini/*" element={<MiniApp />} />
          <Route path="/admin" element={<Guard><AdminLayout /></Guard>}>
            <Route index element={<Dashboard />} />
            <Route path="articles" element={<Guard perm="content.view"><WorkList kind="article" /></Guard>} />
            <Route path="articles/edit/:id" element={<Guard perm="content.view"><WorkEdit kind="article" /></Guard>} />
            <Route path="notes" element={<Guard perm="content.view"><WorkList kind="note" /></Guard>} />
            <Route path="notes/edit/:id" element={<Guard perm="content.view"><WorkEdit kind="note" /></Guard>} />
            <Route path="videos" element={<Guard perm="content.view"><WorkList kind="video" /></Guard>} />
            <Route path="videos/edit/:id" element={<Guard perm="content.view"><WorkEdit kind="video" /></Guard>} />
            <Route path="review" element={<Guard perm="review.view"><ReviewPage /></Guard>} />
            <Route path="materials" element={<Guard perm="material.manage"><MaterialPage /></Guard>} />
            <Route path="categories" element={<Guard perm="taxonomy.manage"><CategoryPage /></Guard>} />
            <Route path="tags" element={<Navigate to="/admin/graph" replace />} />
            <Route path="graph" element={<Guard perm="graph.view"><GraphPage /></Guard>} />
            <Route path="graph/:nodeId" element={<Guard perm="graph.view"><GraphPage /></Guard>} />
            <Route path="collections" element={<Guard perm="collection.edit"><CollectionPage /></Guard>} />
            <Route path="authors" element={<Guard perm="author.view"><AuthorPage /></Guard>} />
            <Route path="safety" element={<Guard perm="safety.manage"><SafetyPage /></Guard>} />
            <Route path="audit" element={<Guard perm="audit.view"><AuditPage /></Guard>} />
          </Route>
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      </HashRouter>
    </AuthProvider>
  );
}
