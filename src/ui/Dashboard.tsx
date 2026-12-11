import { Link } from "react-router-dom";
import { listMaterials, listWorks, publicWorks } from "../domain/api";
import { useDb } from "../domain/useDb";
import { LoadError, Loading } from "./Guard";
import { StatusTag } from "./widgets";
import { useAuth } from "../auth";

export function Dashboard() {
  const { session, allowed } = useAuth();
  const works = useDb(listWorks);
  const materials = useDb(listMaterials);
  if (works.loading || materials.loading) return <Loading />;
  if (works.error || !works.data) return <LoadError text={works.error} onRetry={works.reload} />;
  const pending = works.data.filter((item) => item.reviewStatus === "待审");
  const returned = works.data.filter((item) => item.reviewStatus === "已退回");
  const visible = publicWorks(works.data).length;
  const ready = (materials.data || []).filter((item) => item.processStatus === "就绪").length;
  return (
    <div>
      <div className="page-head">
        <div>
          <div style={{ color: "#8c8c8c" }}>工作台</div>
          <h2>你好，{session?.name}</h2>
        </div>
      </div>
      <div className="stat-grid">
        <div className="stat-card"><span>待审核</span><b>{pending.length}</b></div>
        <div className="stat-card"><span>被退回</span><b>{returned.length}</b></div>
        <div className="stat-card"><span>目录可见</span><b>{visible}</b></div>
        <div className="stat-card"><span>就绪素材</span><b>{ready}</b></div>
      </div>
      {allowed("content.edit") && (
        <div className="quick-grid">
          <Link className="quick-card" to="/admin/articles/edit/new"><strong>写文章</strong><span>图文，可同步公众号</span></Link>
          <Link className="quick-card" to="/admin/notes/edit/new"><strong>发笔记</strong><span>以图集为主体</span></Link>
          <Link className="quick-card" to="/admin/videos/edit/new"><strong>发视频</strong><span>上传后等待处理完成</span></Link>
        </div>
      )}
      <div className="dash-grid">
        <div className="panel">
          <b>最近内容</b>
          {works.data.slice(0, 6).map((item) => (
            <Link key={item.id} className="todo-item" to={item.kind === "note" ? `/admin/notes/edit/${item.id}` : item.kind === "video" ? `/admin/videos/edit/${item.id}` : `/admin/articles/edit/${item.id}`}>
              <span>{item.draft.title || "未命名"}</span>
              <span><StatusTag value={item.reviewStatus} /> <StatusTag value={item.publishStatus} /></span>
            </Link>
          ))}
          {works.data.length === 0 && <div className="empty-box">还没有稿件</div>}
        </div>
        <div className="panel">
          <b>待办</b>
          <div style={{ marginTop: 8, color: "#8c8c8c" }}>待审核</div>
          {pending.slice(0, 4).map((item) => <Link key={item.id} className="todo-item" to="/admin/review"><span>{item.draft.title}</span><StatusTag value="待审" /></Link>)}
          {pending.length === 0 && <p style={{ color: "#8c8c8c" }}>暂无待审</p>}
          <div style={{ color: "#8c8c8c" }}>被退回</div>
          {returned.slice(0, 4).map((item) => <Link key={item.id} className="todo-item" to={`/admin/articles/edit/${item.id}`}><span>{item.draft.title}</span><StatusTag value="已退回" /></Link>)}
          {returned.length === 0 && <p style={{ color: "#8c8c8c" }}>没有被退回的稿件</p>}
        </div>
      </div>
    </div>
  );
}
