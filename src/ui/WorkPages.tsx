import { App, Button, Form, Input, Modal, Select, Space, Table, Upload } from "antd";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { actorOf, useAuth } from "../auth";
import {
  listAuthors,
  listCategories,
  listMaterials,
  listTags,
  listWorks,
  publishWork,
  saveWork,
  submitWork,
  uploadMaterial,
  withdrawWork,
  categoryPath,
  selectableAuthors,
} from "../domain/api";
import { useDb } from "../domain/useDb";
import { formatTime } from "../domain/text";
import type { Material, Snapshot, Work, WorkKind } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { RichEditor } from "./RichEditor";
import { StatusTag, explain } from "./widgets";

const KIND_LABEL: Record<WorkKind, string> = { article: "文章", note: "笔记", video: "视频" };
const BASE: Record<WorkKind, string> = { article: "/admin/articles", note: "/admin/notes", video: "/admin/videos" };

function emptyDraft(): Snapshot {
  return { title: "", summary: "", body: "", coverId: "", galleryIds: [], videoId: "", duration: "", videoStatus: "", distribution: "", channels: [], categoryId: "", tagIds: [], mounts: [], syncWechat: false };
}

export function WorkList({ kind }: { kind: WorkKind }) {
  const { message, modal } = App.useApp();
  const { session, allowed } = useAuth();
  const data = useDb(async () => {
    const [works, authors, cats] = await Promise.all([listWorks(), listAuthors(), listCategories()]);
    return { works: works.filter((item) => item.kind === kind), authors, cats };
  }, [kind]);
  const [filters, setFilters] = useState({ title: "", author: "", review: "", publish: "" });
  const [pageSize, setPageSize] = useState(20);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const { works, authors, cats } = data.data;
  const authorName = (id: string) => authors.find((item) => item.id === id)?.name || "—";
  const rows = works.filter((item) => {
    const title = item.draft.title || item.candidate?.title || item.published?.title || "";
    if (filters.title && !title.includes(filters.title.trim())) return false;
    if (filters.author && !authorName(item.authorId).includes(filters.author.trim())) return false;
    if (filters.review && item.reviewStatus !== filters.review) return false;
    if (filters.publish && item.publishStatus !== filters.publish) return false;
    return true;
  });
  return (
    <div>
      <Space style={{ width: "100%", justifyContent: "space-between", marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>{KIND_LABEL[kind]}管理</h2>
        {allowed("content.edit") && <Link to={`${BASE[kind]}/edit/new`}><Button type="primary">新建{KIND_LABEL[kind]}</Button></Link>}
      </Space>
      <Space wrap style={{ marginBottom: 12 }}>
        <Input placeholder="标题" value={filters.title} onChange={(e) => setFilters({ ...filters, title: e.target.value })} allowClear />
        <Input placeholder="作者" value={filters.author} onChange={(e) => setFilters({ ...filters, author: e.target.value })} allowClear />
        <Select placeholder="审核状态" allowClear style={{ width: 140 }} value={filters.review || undefined} onChange={(v) => setFilters({ ...filters, review: v || "" })} options={["未送审", "待审", "已通过", "已退回", "已关闭"].map((v) => ({ value: v, label: v }))} />
        <Select placeholder="发布状态" allowClear style={{ width: 140 }} value={filters.publish || undefined} onChange={(v) => setFilters({ ...filters, publish: v || "" })} options={["未公开", "已公开", "已撤下"].map((v) => ({ value: v, label: v }))} />
        <Button onClick={() => setFilters({ title: "", author: "", review: "", publish: "" })}>重置</Button>
      </Space>
      <Table
        rowKey="id"
        dataSource={rows}
        locale={{ emptyText: filters.title || filters.author || filters.review || filters.publish ? "没有匹配的记录，可清筛选" : "暂无数据，点击新建" }}
        pagination={{ pageSize, showSizeChanger: true, pageSizeOptions: [20, 50, 100], onShowSizeChange: (_, size) => setPageSize(size) }}
        scroll={{ x: 1100 }}
        columns={[
          { title: "标题", dataIndex: ["draft", "title"], render: (_v, row: Work) => row.draft.title || row.candidate?.title || row.published?.title || "未命名" },
          { title: "署名", render: (_v, row: Work) => authorName(row.authorId) },
          { title: "分类", render: (_v, row: Work) => categoryPath(cats, row.draft.categoryId) || "—" },
          { title: "审核", dataIndex: "reviewStatus", render: (v: string) => <StatusTag value={v} /> },
          { title: "发布", dataIndex: "publishStatus", render: (v: string) => <StatusTag value={v} /> },
          { title: "公开时间", dataIndex: "publishedAt", render: (v: string) => formatTime(v), sorter: (a: Work, b: Work) => a.publishedAt.localeCompare(b.publishedAt) },
          ...(kind === "article" ? [{ title: "公众号", dataIndex: "wechatStatus", render: (v: string) => <StatusTag value={v} /> }] : []),
          ...(kind === "video" ? [{ title: "处理", render: (_v: unknown, row: Work) => <StatusTag value={row.draft.videoStatus} /> }] : []),
          {
            title: "操作",
            render: (_v, row: Work) => (
              <Space>
                <Link to={`${BASE[kind]}/edit/${row.id}`}>查看</Link>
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
              </Space>
            ),
          },
        ]}
      />
    </div>
  );
}

export function WorkEdit({ kind }: { kind: WorkKind }) {
  const { id = "new" } = useParams();
  const navigate = useNavigate();
  const { session, allowed } = useAuth();
  const { message } = App.useApp();
  const bundle = useDb(async () => {
    const [works, authors, cats, tags, materials] = await Promise.all([listWorks(), listAuthors(), listCategories(), listTags(), listMaterials()]);
    return { work: id === "new" ? undefined : works.find((item) => item.id === id), authors, cats, tags, materials };
  }, [id]);
  const [draft, setDraft] = useState<Snapshot>(emptyDraft);
  const [authorId, setAuthorId] = useState("");
  const [rev, setRev] = useState(0);
  const [workId, setWorkId] = useState(id);
  const [picker, setPicker] = useState<null | "cover" | "gallery" | "video">(null);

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
  const catOptions = bundle.data.cats.filter((c) => c.status === "启用").map((c) => ({ value: c.id, label: categoryPath(bundle.data!.cats, c.id) }));
  const tagOptions = bundle.data.tags.filter((t) => t.status === "启用").map((t) => ({ value: t.id, label: t.aliases.length ? `${t.name}（${t.aliases.join("、")}）` : t.name }));

  return (
    <div style={{ maxWidth: 920 }}>
      <Space style={{ marginBottom: 12 }}>
        <Link to={BASE[kind]}>返回列表</Link>
        <h2 style={{ margin: 0 }}>{id === "new" ? `新建${KIND_LABEL[kind]}` : draft.title || "编辑"}</h2>
        {bundle.data.work && <StatusTag value={bundle.data.work.reviewStatus} />}
        {bundle.data.work?.safetyFlag && <StatusTag value={bundle.data.work.safetyFlag} />}
      </Space>
      <Form layout="vertical" disabled={readOnly}>
        <Form.Item label="署名作者" required>
          <Select value={authorId || undefined} placeholder="搜索并选择" showSearch optionFilterProp="label" options={authors.map((a) => ({ value: a.id, label: a.name }))} onChange={setAuthorId} />
        </Form.Item>
        <Form.Item label="标题" required extra="去首尾空白后不能为空，最多 160 字">
          <Input value={draft.title} maxLength={160} onChange={(e) => patch({ title: e.target.value })} />
        </Form.Item>
        {kind !== "note" && (
          <Form.Item label={kind === "video" ? "简介" : "摘要"} extra={kind === "article" ? "勾选同步公众号时，送审必填" : "选填"}>
            <Input.TextArea rows={3} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
          </Form.Item>
        )}
        {kind !== "video" && (
          <Form.Item label="正文" required={kind === "article"} extra={kind === "note" ? "可以空，但不能代替图集" : "至少一段有效内容"}>
            <RichEditor value={draft.body} onChange={(body) => patch({ body })} />
          </Form.Item>
        )}
        <Form.Item label="封面" required>
          <Space>
            {cover && <img src={cover.dataUrl} alt="" width={96} height={64} style={{ objectFit: "cover", borderRadius: 8 }} />}
            <Button onClick={() => setPicker("cover")}>选择封面</Button>
          </Space>
        </Form.Item>
        {kind === "note" && (
          <Form.Item label="图集及顺序" required>
            <Space direction="vertical">
              {draft.galleryIds.map((gid, index) => {
                const item = materials.find((m) => m.id === gid);
                return (
                  <Space key={gid}>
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
        {kind === "video" && (
          <Form.Item label="主视频" required extra="处理中的视频不能送审">
            <Space>
              <span>{materials.find((m) => m.id === draft.videoId)?.title || "未选择"}</span>
              <StatusTag value={draft.videoStatus} />
              <span>{draft.duration}</span>
              <Button onClick={() => setPicker("video")}>选择视频</Button>
            </Space>
          </Form.Item>
        )}
        <Form.Item label="分类">
          <Select allowClear showSearch optionFilterProp="label" value={draft.categoryId || undefined} options={catOptions} onChange={(v) => patch({ categoryId: v || "" })} />
        </Form.Item>
        <Form.Item label="标签">
          <Select mode="multiple" value={draft.tagIds} options={tagOptions} onChange={(tagIds) => patch({ tagIds })} />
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
              <Space key={mount.id} wrap>
                <Select style={{ width: 140 }} value={mount.type} options={["门店 POI", "商品", "合集", "工具"].map((v) => ({ value: v, label: v }))} onChange={(type) => patch({ mounts: draft.mounts.map((item) => item.id === mount.id ? { ...item, type } : item) })} />
                <Input style={{ width: 240 }} value={mount.target} placeholder="目标名称" onChange={(e) => patch({ mounts: draft.mounts.map((item) => item.id === mount.id ? { ...item, target: e.target.value } : item) })} />
                <Button onClick={() => patch({ mounts: draft.mounts.filter((item) => item.id !== mount.id) })}>移除</Button>
              </Space>
            ))}
            <Button onClick={() => patch({ mounts: [...draft.mounts, { id: `mt-${Date.now()}`, type: "合集", target: "" }] })}>添加挂载</Button>
          </Space>
        </Form.Item>
        {!readOnly && (
          <Space>
            <Button type="primary" onClick={() => persist(false)}>保存</Button>
            <Button onClick={() => persist(true)}>送审</Button>
          </Space>
        )}
      </Form>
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
