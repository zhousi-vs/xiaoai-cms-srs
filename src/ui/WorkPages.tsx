import { App, Button, Form, Input, Modal, Select, Space, Upload } from "antd";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { actorOf, useAuth } from "../auth";
import {
  listAuthors,
  listCategories,
  listMaterials,
  listWorks,
  publishWork,
  saveWork,
  submitWork,
  uploadMaterial,
  withdrawWork,
  categoryPath,
  selectableAuthors,
} from "../domain/api";
import { attachToColumn, isColumnNode, listNodeTypes, listNodes, saveNode, suggestNodes } from "../domain/graph";
import { useDb } from "../domain/useDb";
import { formatTime, sanitizeHtml, stripHtml } from "../domain/text";
import type { Material, Snapshot, WorkKind } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { RichEditor } from "./RichEditor";
import { StatusTag, explain } from "./widgets";

const KIND_LABEL: Record<WorkKind, string> = { article: "文章", note: "笔记", video: "视频" };
const BASE: Record<WorkKind, string> = { article: "/admin/articles", note: "/admin/notes", video: "/admin/videos" };

function emptyDraft(): Snapshot {
  return { title: "", summary: "", body: "", coverId: "", galleryIds: [], videoId: "", duration: "", videoStatus: "", distribution: "", channels: [], categoryId: "", tagIds: [], nodeIds: [], mounts: [], syncWechat: false };
}

export function WorkList({ kind }: { kind: WorkKind }) {
  const { message, modal } = App.useApp();
  const { session, allowed } = useAuth();
  const data = useDb(async () => {
    const [works, authors, cats, materials] = await Promise.all([listWorks(), listAuthors(), listCategories(), listMaterials()]);
    return { works: works.filter((item) => item.kind === kind), authors, cats, materials };
  }, [kind]);
  const [filters, setFilters] = useState({ title: "", author: "" });
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const { works, authors, cats, materials } = data.data;
  const authorName = (id: string) => authors.find((item) => item.id === id)?.name || "—";
  const rows = works.filter((item) => {
    const title = item.draft.title || item.candidate?.title || item.published?.title || "";
    if (filters.title && !title.includes(filters.title.trim())) return false;
    if (filters.author && !authorName(item.authorId).includes(filters.author.trim())) return false;
    if (tab === "draft" && !(item.reviewStatus === "未送审" && item.publishStatus === "未公开")) return false;
    if (tab === "review" && item.reviewStatus !== "待审") return false;
    if (tab === "live" && item.publishStatus !== "已公开") return false;
    if (tab === "back" && item.reviewStatus !== "已退回") return false;
    if (tab === "off" && item.publishStatus !== "已撤下") return false;
    return true;
  });
  const pageSize = 20;
  const view = rows.slice((page - 1) * pageSize, page * pageSize);
  const tabs = [
    ["all", "全部"],
    ["draft", "草稿"],
    ["review", "审核中"],
    ["live", "已发布"],
    ["back", "已退回"],
    ["off", "已撤下"],
  ] as const;
  return (
    <div>
      <div className="page-head">
        <h2>{KIND_LABEL[kind]}</h2>
        {allowed("content.edit") && <Link to={`${BASE[kind]}/edit/new`}><Button type="primary">新建{KIND_LABEL[kind]}</Button></Link>}
      </div>
      <div className="tabs">
        {tabs.map(([key, label]) => <button key={key} className={`tab ${tab === key ? "active" : ""}`} onClick={() => { setTab(key); setPage(1); }}>{label}</button>)}
      </div>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input placeholder="搜索标题" value={filters.title} onChange={(e) => setFilters({ ...filters, title: e.target.value })} allowClear />
        <Input placeholder="作者" value={filters.author} onChange={(e) => setFilters({ ...filters, author: e.target.value })} allowClear />
      </Space>
      {view.length === 0 && <div className="empty-box">{filters.title || filters.author || tab !== "all" ? "没有匹配的内容" : "还没有内容，点击右上角新建"}</div>}
      {view.map((row) => {
        const title = row.draft.title || row.candidate?.title || row.published?.title || "未命名";
        const coverId = row.draft.coverId || row.candidate?.coverId || row.published?.coverId || "";
        const cover = materials.find((item) => item.id === coverId)?.dataUrl;
        return (
          <div className="content-row" key={row.id}>
            {cover ? <img src={cover} alt="" /> : <div className="thumb-fallback" />}
            <div>
              <h3>{title}</h3>
              <p>{authorName(row.authorId)} · {categoryPath(cats, row.draft.categoryId) || "未选栏目"} · {formatTime(row.publishedAt || row.updatedAt)}</p>
              <div className="tag-row">
                <StatusTag value={row.reviewStatus} />
                <StatusTag value={row.publishStatus} />
                {kind === "article" && row.wechatStatus && <StatusTag value={row.wechatStatus} />}
                {kind === "video" && <StatusTag value={row.draft.videoStatus} />}
              </div>
            </div>
            <div className="row-actions">
              <Link to={`${BASE[kind]}/edit/${row.id}`}>编辑</Link>
              {allowed("content.submit") && row.reviewStatus !== "待审" && <a onClick={async () => {
                if (!session) return;
                const result = await submitWork(actorOf(session), row.id);
                message[explain(result, "已送审，读者仍看不到这一版").type](explain(result, "已送审，读者仍看不到这一版").text);
              }}>送审</a>}
              {allowed("content.publish") && row.reviewStatus === "已通过" && row.publishStatus !== "已公开" && <a onClick={async () => {
                if (!session) return;
                const result = await publishWork(actorOf(session), row.id);
                message[explain(result, "已公开").type](explain(result, "已公开").text);
              }}>公开</a>}
              {allowed("content.withdraw") && row.publishStatus === "已公开" && <a onClick={() => {
                let reason = "";
                modal.confirm({
                  title: "撤下作品",
                  content: <Input.TextArea placeholder="撤下原因，必填" onChange={(e) => { reason = e.target.value; }} />,
                  okText: "撤下",
                  okButtonProps: { danger: true },
                  onOk: async () => {
                    if (!session) return;
                    const result = await withdrawWork(actorOf(session), row.id, reason);
                    if (!result.ok) { message.error(result.message); throw new Error(result.message); }
                    message.success("读者入口已关闭");
                  },
                });
              }}>撤下</a>}
              {allowed("review.view") && row.reviewStatus === "待审" && <Link to="/admin/review">去审核</Link>}
            </div>
          </div>
        );
      })}
      {rows.length > pageSize && (
        <Space>
          <Button disabled={page <= 1} onClick={() => setPage((n) => n - 1)}>上一页</Button>
          <span>{page} / {Math.ceil(rows.length / pageSize)}</span>
          <Button disabled={page >= Math.ceil(rows.length / pageSize)} onClick={() => setPage((n) => n + 1)}>下一页</Button>
        </Space>
      )}
    </div>
  );
}

export function WorkEdit({ kind }: { kind: WorkKind }) {
  const { id = "new" } = useParams();
  const navigate = useNavigate();
  const { session, allowed } = useAuth();
  const { message } = App.useApp();
  const bundle = useDb(async () => {
    const [works, authors, cats, nodes, materials, nodeTypes] = await Promise.all([listWorks(), listAuthors(), listCategories(), listNodes(), listMaterials(), listNodeTypes()]);
    return { work: id === "new" ? undefined : works.find((item) => item.id === id), authors, cats, nodes, materials, nodeTypes };
  }, [id]);
  const [draft, setDraft] = useState<Snapshot>(emptyDraft);
  const [authorId, setAuthorId] = useState("");
  const [rev, setRev] = useState(0);
  const [workId, setWorkId] = useState(id);
  const [picker, setPicker] = useState<null | "cover" | "gallery" | "video">(null);
  const [nodeOpen, setNodeOpen] = useState(false);
  const [nodeForm] = Form.useForm();

  useEffect(() => {
    if (!bundle.data) return;
    const work = bundle.data.work;
    if (work) {
      setDraft(work.draft);
      setAuthorId(work.authorId);
      setRev(work.rev);
      setWorkId(work.id);
    }
  }, [bundle.data]);

  const materials = bundle.data?.materials || [];
  const cover = materials.find((item) => item.id === draft.coverId);

  const patch = (partial: Partial<Snapshot>) => setDraft((prev) => ({ ...prev, ...partial, syncWechat: (partial.distribution ?? prev.distribution) === "仅合集内" ? false : (partial.syncWechat ?? prev.syncWechat) }));

  async function persist(thenSubmit: boolean) {
    if (!session) return;
    const saved = await saveWork(actorOf(session), workId, draft, authorId, workId === "new" ? 0 : rev, kind);
    if (!saved.ok) { message.error(saved.message); return; }
    setWorkId(saved.data.id);
    setRev(saved.data.rev);
    if (!thenSubmit) {
      message.success("已保存");
      if (id === "new") navigate(`${BASE[kind]}/edit/${saved.data.id}`, { replace: true });
      return;
    }
    const submitted = await submitWork(actorOf(session), saved.data.id);
    message[explain(submitted, "已送审").type](explain(submitted, "已送审").text);
    if (submitted.ok) setRev(submitted.data.rev);
  }

  if (bundle.loading) return <Loading />;
  if (bundle.error || !bundle.data) return <LoadError text={bundle.error} onRetry={bundle.reload} />;
  if (id !== "new" && !bundle.data.work) return <LoadError text="稿件不存在" onRetry={bundle.reload} />;
  const readOnly = !allowed("content.edit");
  const authors = selectableAuthors(bundle.data.authors);
  const columns = bundle.data.cats.filter((c) => c.status === "启用" && !c.parentId).sort((a, b) => a.order - b.order);
  const catOptions = columns.map((c) => ({ value: c.id, label: c.name }));
  const knowledge = bundle.data.nodes.filter((n) => n.status === "启用" && !n.categoryId);
  const nodeOptions = knowledge.map((n) => ({ value: n.id, label: n.aliases.length ? `${n.name}（${n.aliases.join("、")}）` : n.name }));
  const suggestions = suggestNodes(draft.title, draft.body, bundle.data.nodes).filter((n) => !(draft.nodeIds || []).includes(n.id));

  const authorLabel = authors.find((item) => item.id === authorId)?.name || "未署名";
  return (
    <div className="editor-page">
      <div className="editor-bar">
        <Link to={BASE[kind]}>返回</Link>
        <b style={{ marginLeft: 8 }}>{id === "new" ? `新建${KIND_LABEL[kind]}` : "编辑"}</b>
        {bundle.data.work && <StatusTag value={bundle.data.work.reviewStatus} />}
        {bundle.data.work?.safetyFlag && <StatusTag value={bundle.data.work.safetyFlag} />}
        <div className="spacer" />
        {!readOnly && <>
          <Button onClick={() => persist(false)}>保存</Button>
          <Button type="primary" onClick={() => persist(true)}>送审</Button>
        </>}
      </div>
      <Form layout="vertical" disabled={readOnly} className="editor-grid">
        <div className="editor-main">
        <Form.Item label="标题" required extra="去首尾空白后不能为空，最多 160 字" className="title-item">
          <Input.TextArea value={draft.title} maxLength={160} autoSize={{ minRows: 1, maxRows: 4 }} placeholder="请输入标题" bordered={false} onChange={(e) => patch({ title: e.target.value })} />
        </Form.Item>
        {kind !== "video" && (
          <Form.Item label="正文" required={kind === "article"} extra={kind === "note" ? "可以空，但不能代替图集" : "至少一段有效内容"}>
            <RichEditor value={draft.body} onChange={(body) => patch({ body })} />
          </Form.Item>
        )}
        {kind === "video" && (
          <Form.Item label="主视频" required extra="处理中的视频不能送审">
            <Space wrap>
              <span>{materials.find((m) => m.id === draft.videoId)?.title || "未选择"}</span>
              <StatusTag value={draft.videoStatus} />
              <span>{draft.duration}</span>
              <Button onClick={() => setPicker("video")}>选择视频</Button>
            </Space>
          </Form.Item>
        )}
        </div>
        <div className="editor-side">
        <Form.Item label="署名作者" required>
          <Select value={authorId || undefined} placeholder="搜索并选择" showSearch optionFilterProp="label" options={authors.map((a) => ({ value: a.id, label: a.name }))} onChange={setAuthorId} />
        </Form.Item>
        <Form.Item label="封面" required>
          <Space direction="vertical">
            {cover && <img src={cover.dataUrl} alt="" width={160} height={100} style={{ objectFit: "cover", borderRadius: 8 }} />}
            <Button onClick={() => setPicker("cover")}>选择封面</Button>
          </Space>
        </Form.Item>
        {kind !== "note" && (
          <Form.Item label={kind === "video" ? "简介" : "摘要"} extra={kind === "article" ? "勾选同步公众号时，送审必填" : "选填"}>
            <Input.TextArea rows={3} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
          </Form.Item>
        )}
        {kind === "note" && (
          <Form.Item label="图集及顺序" required>
            <Space direction="vertical">
              {draft.galleryIds.map((gid, index) => {
                const item = materials.find((m) => m.id === gid);
                return (
                  <Space key={gid} wrap>
                    {item && <img src={item.dataUrl} alt="" width={48} height={48} style={{ objectFit: "cover" }} />}
                    <span>{item?.title}</span>
                    <Button size="small" disabled={index === 0} onClick={() => {
                      const next = draft.galleryIds.slice();
                      [next[index - 1], next[index]] = [next[index], next[index - 1]];
                      patch({ galleryIds: next, coverId: next[0] });
                    }}>上移</Button>
                    <Button size="small" onClick={() => {
                      const next = draft.galleryIds.filter((itemId) => itemId !== gid);
                      patch({ galleryIds: next, coverId: draft.coverId === gid ? next[0] || "" : draft.coverId });
                    }}>移除</Button>
                  </Space>
                );
              })}
              <Button onClick={() => setPicker("gallery")}>添加图片</Button>
            </Space>
          </Form.Item>
        )}
        <Form.Item label="栏目" extra="单选。用于小程序导航，可不选。">
          <Select disabled={readOnly} allowClear showSearch optionFilterProp="label" placeholder="选择栏目" value={draft.categoryId || undefined} options={catOptions} onChange={(v) => patch({ categoryId: v || "" })} />
        </Form.Item>
        <Form.Item label="关联知识节点" extra="按标题和正文里的名称、别名给出建议，点一下加入。">
          <Select disabled={readOnly} mode="multiple" allowClear showSearch optionFilterProp="label" placeholder="搜索节点或别名" value={draft.nodeIds || []} options={nodeOptions} onChange={(nodeIds) => patch({ nodeIds })} />
          {!readOnly && suggestions.length > 0 && (
            <div className="suggest-row">
              {suggestions.map((n) => (
                <button key={n.id} type="button" className="suggest-chip" onClick={() => patch({ nodeIds: [...new Set([...(draft.nodeIds || []), n.id])] })}>{n.name}</button>
              ))}
            </div>
          )}
          {!readOnly && (allowed("graph.manage") || allowed("graph.propose")) && (
            <Button style={{ marginTop: 8 }} onClick={() => { nodeForm.resetFields(); setNodeOpen(true); }}>{allowed("graph.manage") ? "新建节点" : "提议节点"}</Button>
          )}
        </Form.Item>
        <Form.Item label="阅读渠道" required extra="一期只开放小程序">
          <Select mode="multiple" value={draft.channels} options={[{ value: "小程序", label: "小程序" }]} onChange={(channels) => patch({ channels })} />
        </Form.Item>
        <Form.Item label="分发范围" required>
          <Select value={draft.distribution || undefined} options={[{ value: "公开目录", label: "公开目录" }, { value: "仅合集内", label: "仅合集内" }]} onChange={(distribution) => patch({ distribution })} />
        </Form.Item>
        {kind === "article" && (
          <Form.Item label="同步公众号" extra={draft.distribution === "仅合集内" ? "仅合集内的作品不能外发，已清除该选项" : "勾选不是发布命令"}>
            <Select disabled={draft.distribution === "仅合集内"} value={draft.syncWechat ? "yes" : "no"} options={[{ value: "yes", label: "同步" }, { value: "no", label: "不同步" }]} onChange={(v) => patch({ syncWechat: v === "yes" })} />
          </Form.Item>
        )}
        <Form.Item label="挂载">
          <Space direction="vertical" style={{ width: "100%" }}>
            {draft.mounts.map((mount) => (
              <Space key={mount.id} direction="vertical" style={{ width: "100%" }}>
                <Select style={{ width: "100%" }} value={mount.type} options={["门店 POI", "商品", "合集", "工具"].map((v) => ({ value: v, label: v }))} onChange={(type) => patch({ mounts: draft.mounts.map((item) => item.id === mount.id ? { ...item, type } : item) })} />
                <Input value={mount.target} placeholder="目标名称" onChange={(e) => patch({ mounts: draft.mounts.map((item) => item.id === mount.id ? { ...item, target: e.target.value } : item) })} />
                <Button onClick={() => patch({ mounts: draft.mounts.filter((item) => item.id !== mount.id) })}>移除</Button>
              </Space>
            ))}
            <Button onClick={() => patch({ mounts: [...draft.mounts, { id: `mt-${Date.now()}`, type: "合集", target: "" }] })}>添加挂载</Button>
          </Space>
        </Form.Item>
        </div>
        <aside className="editor-phone">
          <div style={{ color: "#8c8c8c", marginBottom: 8 }}>手机预览</div>
          <div className="editor-phone-screen">
            {cover && <img src={cover.dataUrl} alt="" />}
            <div>
              <h3>{draft.title || "标题"}</h3>
              <div style={{ color: "#999", fontSize: 12 }}>{authorLabel}</div>
              <p>{draft.summary}</p>
              <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(draft.body) || `<p style="color:#bbb">${stripHtml(draft.body) || "正文会显示在这里"}</p>` }} />
            </div>
          </div>
        </aside>
      </Form>
      <Modal
        title={allowed("graph.manage") ? "新建知识节点" : "提议知识节点"}
        open={nodeOpen}
        onCancel={() => setNodeOpen(false)}
        onOk={async () => {
          if (!session) return;
          const values = await nodeForm.validateFields();
          const aliases = String(values.aliases || "").split(/[,，、]/).map((item: string) => item.trim()).filter(Boolean);
          const proposal = !allowed("graph.manage");
          const result = await saveNode(actorOf(session), { name: values.name, typeId: values.typeId, aliases, description: values.description || "" }, proposal);
          if (result.ok && !proposal && values.columnId) await attachToColumn(actorOf(session), result.data.id, values.columnId);
          message[explain(result, proposal ? "已提交。批准前不能选用；未挂栏目时记在未归属" : "已创建并选中").type](explain(result, proposal ? "已提交。批准前不能选用；未挂栏目时记在未归属" : "已创建并选中").text);
          if (result.ok && !proposal) patch({ nodeIds: [...new Set([...(draft.nodeIds || []), result.data.id])] });
          if (result.ok) setNodeOpen(false);
        }}
      >
        <Form form={nodeForm} layout="vertical">
          <Form.Item name="name" label="名称" rules={[{ required: true, message: "必填" }]}><Input maxLength={80} /></Form.Item>
          <Form.Item name="typeId" label="类型" rules={[{ required: true, message: "必选" }]}>
            <Select options={(bundle.data?.nodeTypes || []).filter((t) => t.status === "启用" && t.id !== "nt-column").map((t) => ({ value: t.id, label: t.name }))} />
          </Form.Item>
          <Form.Item name="aliases" label="别名"><Input placeholder="用顿号分开" /></Form.Item>
          <Form.Item name="description" label="说明"><Input.TextArea rows={3} maxLength={500} /></Form.Item>
          {allowed("graph.manage") && <Form.Item name="columnId" label="属于栏目"><Select allowClear showSearch optionFilterProp="label" options={(bundle.data?.nodes || []).filter((n) => isColumnNode(n) && n.status === "启用").map((n) => ({ value: n.id, label: n.name }))} /></Form.Item>}
        </Form>
      </Modal>
      <MaterialModal
        open={picker != null}
        type={picker === "video" ? "视频" : "图片"}
        materials={materials}
        onClose={() => setPicker(null)}
        onPick={(material) => {
          if (picker === "cover") patch({ coverId: material.id });
          if (picker === "gallery") patch({ galleryIds: [...draft.galleryIds, material.id], coverId: draft.coverId || material.id });
          if (picker === "video") patch({ videoId: material.id, videoStatus: material.processStatus === "就绪" ? "就绪" : "处理中", duration: material.processStatus === "就绪" ? "03:20" : "" });
          setPicker(null);
        }}
      />
    </div>
  );
}

function MaterialModal({ open, type, materials, onClose, onPick }: { open: boolean; type: "图片" | "视频"; materials: Material[]; onClose: () => void; onPick: (m: Material) => void }) {
  const { session } = useAuth();
  const { message } = App.useApp();
  const ready = useMemo(() => materials.filter((item) => item.type === type && item.processStatus === "就绪"), [materials, type]);
  return (
    <Modal title={type === "图片" ? "选择图片" : "选择视频"} open={open} onCancel={onClose} footer={null} width={720}>
      <Upload
        accept={type === "图片" ? "image/jpeg,image/png,image/webp,image/gif" : "video/mp4,video/webm"}
        showUploadList={false}
        beforeUpload={async (file) => {
          if (!session) return false;
          const result = await uploadMaterial(actorOf(session), file, type === "图片" ? "封面" : "视频");
          message[explain(result, "已接收，处理完成后可选用").type](explain(result, "已接收，处理完成后可选用").text);
          return false;
        }}
      >
        <Button style={{ marginBottom: 12 }}>上传新文件</Button>
      </Upload>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
        {ready.map((item) => (
          <button key={item.id} onClick={() => onPick(item)} style={{ border: "1px solid #e6eeea", background: "#fff", borderRadius: 8, padding: 6, textAlign: "left" }}>
            {item.type === "图片" && <img src={item.dataUrl} alt="" style={{ width: "100%", height: 72, objectFit: "cover" }} />}
            <div>{item.title}</div>
          </button>
        ))}
      </div>
      {ready.length === 0 && <p>没有已入池且就绪的{type}。可以先上传，处理完成后再归入素材库。</p>}
    </Modal>
  );
}
