import { emit, subscribe } from "./bus";
import { clearDatabase, deleteOne, getAll, getOne, putOne } from "./db";
import { columnNodeInUse, listNodes, migrateGraph, syncColumnNode } from "./graph";
import { seedAll } from "./seed";
import { hasRichContent, nowIso, scanContent, stripHtml, uid } from "./text";
import type {
  Actor,
  Application,
  AuditLog,
  Author,
  Category,
  Collection,
  Grant,
  Material,
  Perm,
  SearchKeyword,
  SensitiveWord,
  Snapshot,
  SourceAccount,
  Tag,
  TagRelation,
  Work,
  WorkKind,
} from "./types";
import { can, MEMBERS } from "./types";

export interface Ok<T> {
  ok: true;
  data: T;
}
export interface Err {
  ok: false;
  code: string;
  message: string;
}
export type Result<T> = Ok<T> | Err;

export { subscribe };
function fail(code: string, message: string): Err {
  return { ok: false, code, message };
}
function ok<T>(data: T): Ok<T> {
  return { ok: true, data };
}

let readyPromise: Promise<void> | null = null;

export function initCms(): Promise<void> {
  if (!readyPromise) {
    readyPromise = (async () => {
      const seeded = await getOne<{ id: string; value: boolean }>("meta", "seeded");
      if (!seeded?.value) await seedAll();
      await migrateGraph();
    })();
  }
  return readyPromise;
}

async function audit(actor: Actor | { name: string }, action: string, target: string, detail: string) {
  const row: AuditLog = { id: uid("log"), at: nowIso(), actor: actor.name, action, target, detail };
  await putOne("audits", row);
}

function assertPerm(actor: Actor, perm: Perm): Err | null {
  if (!can(actor.role, perm)) return fail("forbidden", "当前岗位无权执行此操作");
  return null;
}

export async function listWorks(): Promise<Work[]> {
  const rows = await getAll<Work>("works");
  return rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}
export async function getWork(id: string): Promise<Work | undefined> {
  return getOne<Work>("works", id);
}
export const listMaterials = () => getAll<Material>("materials");
export const listCategories = () => getAll<Category>("categories");
export const listTags = () => getAll<Tag>("tags");
export const listRelations = () => getAll<TagRelation>("relations");
export const listAuthors = () => getAll<Author>("authors");
export const listApplications = () => getAll<Application>("applications");
export const listSources = () => getAll<SourceAccount>("sources");
export const listCollections = () => getAll<Collection>("collections");
export const listGrants = () => getAll<Grant>("grants");
export const listWords = () => getAll<SensitiveWord>("words");
export const listKeywords = () => getAll<SearchKeyword>("keywords");
export const listAudits = async () => (await getAll<AuditLog>("audits")).sort((a, b) => b.at.localeCompare(a.at));

export function selectableAuthors(authors: Author[]): Author[] {
  return authors.filter((a) => a.signatureStatus === "可用" && (a.type === "企业" || a.activation === "已激活"));
}

export function categoryPath(cats: Category[], id: string): string {
  const map = new Map(cats.map((c) => [c.id, c]));
  const parts: string[] = [];
  let cur = map.get(id);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    parts.unshift(cur.name);
    cur = cur.parentId ? map.get(cur.parentId) : undefined;
  }
  return parts.join(" / ");
}

function cloneSnap(s: Snapshot): Snapshot {
  return JSON.parse(JSON.stringify(s)) as Snapshot;
}

export async function saveWork(actor: Actor, id: string, draft: Snapshot, authorId: string, expectedRev: number, kind: WorkKind = "article"): Promise<Result<Work>> {
  const denied = assertPerm(actor, "content.edit");
  if (denied) return denied;
  const authors = await listAuthors();
  const author = authors.find((a) => a.id === authorId);
  if (!author || !selectableAuthors([author]).length) return fail("author", "署名作者须为已获准且未暂停的作者");
  if (draft.title.trim().length > 160) return fail("title", "标题不能超过 160 字");
  const materials = await listMaterials();
  if (draft.coverId && !materials.find((m) => m.id === draft.coverId && m.type === "图片")) return fail("cover", "封面须是图片素材");
  if (id === "new") {
    const work = emptyWork(kind, actor, author);
    work.draft = normalizeDraft(draft);
    work.authorId = authorId;
    work.owner = author.type === "企业" ? author.name : "平台运营";
    work.updatedAt = nowIso();
    work.updatedBy = actor.name;
    await putOne("works", work);
    await audit(actor, "保存", work.code, work.draft.title || "未命名");
    emit();
    return ok(work);
  }
  const current = await getWork(id);
  if (!current) return fail("missing", "稿件不存在");
  if (current.rev !== expectedRev) {
    return fail("conflict", `修订号不一致（当前 ${current.rev}）。他人已保存，请先查看最新内容，本次不会覆盖。`);
  }
  current.draft = normalizeDraft(draft);
  current.authorId = authorId;
  current.owner = author.type === "企业" ? author.name : "平台运营";
  current.rev += 1;
  current.updatedAt = nowIso();
  current.updatedBy = actor.name;
  if (current.draft.distribution === "仅合集内") current.draft.syncWechat = false;
  await putOne("works", current);
  await audit(actor, "保存", current.code, current.draft.title || "未命名");
  emit();
  return ok(current);
}

function emptyWork(kind: WorkKind, actor: Actor, author: Author): Work {
  const k = kind;
  return {
    id: uid("w"),
    kind: k,
    code: `XA${Math.floor(30000 + Math.random() * 5000)}`,
    rev: 1,
    authorId: author.id,
    owner: "平台运营",
    draft: normalizeDraft({ title: "" } as Snapshot),
    candidate: null,
    published: null,
    reviewStatus: "未送审",
    publishStatus: "未公开",
    publishedAt: "",
    submitterId: "",
    submitterName: "",
    submittedAt: "",
    rejectReason: "",
    withdrawReason: "",
    wechatStatus: "",
    safetyFlag: "",
    safetyHits: [],
    updatedAt: nowIso(),
    updatedBy: actor.name,
  };
}

function normalizeDraft(draft: Snapshot): Snapshot {
  const next = cloneSnap(draft);
  next.title = (next.title || "").trim();
  next.summary = (next.summary || "").trim();
  next.body = next.body || "";
  next.coverId = next.coverId || "";
  next.galleryIds = next.galleryIds || [];
  next.videoId = next.videoId || "";
  next.duration = next.duration || "";
  next.videoStatus = next.videoStatus || "";
  next.distribution = next.distribution || "";
  next.channels = next.channels || [];
  next.categoryId = next.categoryId || "";
  const linked = next.nodeIds?.length ? next.nodeIds : next.tagIds || [];
  next.nodeIds = [...new Set(linked)];
  next.tagIds = [...next.nodeIds];
  next.mounts = next.mounts || [];
  next.syncWechat = Boolean(next.syncWechat);
  if (next.distribution === "仅合集内") next.syncWechat = false;
  return next;
}

export async function submitWork(actor: Actor, id: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "content.submit");
  if (denied) return denied;
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.reviewStatus === "待审") return fail("state", "已有待审候选，请等待审核结论");
  const authors = await listAuthors();
  const author = authors.find((a) => a.id === work.authorId);
  if (!author || author.signatureStatus !== "可用") return fail("author", "署名已暂停或不可用，不能送审");
  const missing = validateForSubmit(work);
  if (missing) return fail("incomplete", missing);
  const materials = await listMaterials();
  const cover = materials.find((m) => m.id === work.draft.coverId);
  if (!cover || cover.processStatus !== "就绪" || cover.type !== "图片") return fail("cover", "封面须为已就绪的图片");
  if (work.kind === "note") {
    const bad = work.draft.galleryIds.some((gid) => {
      const m = materials.find((item) => item.id === gid);
      return !m || m.processStatus !== "就绪";
    });
    if (bad) return fail("gallery", "图集中有未就绪的图片");
  }
  if (work.kind === "video") {
    const video = materials.find((m) => m.id === work.draft.videoId);
    if (!video || video.processStatus !== "就绪") return fail("video", "主视频还在处理或不可播放，不能送审");
  }
  const taxonomyError = await invalidTaxonomy(work.draft);
  if (taxonomyError) return taxonomyError;
  const words = await listWords();
  const text = [work.draft.title, work.draft.summary, stripHtml(work.draft.body)].join("\n");
  const hits = scanContent(text, words);
  const blocked = hits.filter((h) => h.level === "block");
  if (blocked.length) return fail("safety", `命中阻断词「${blocked.map((h) => h.word).join("、")}」，不能送审。工作稿已保留。`);
  const reviewHits = hits.filter((h) => h.level === "review");
  work.candidate = cloneSnap(work.draft);
  work.reviewStatus = "待审";
  work.submitterId = actor.id;
  work.submitterName = actor.name;
  work.submittedAt = nowIso();
  work.rejectReason = "";
  work.safetyFlag = reviewHits.length ? "表述待核" : "";
  work.safetyHits = reviewHits.map((h) => h.word);
  work.updatedAt = nowIso();
  work.updatedBy = actor.name;
  work.rev += 1;
  await putOne("works", work);
  await audit(actor, "送审", work.code, work.draft.title);
  emit();
  return ok(work);
}

async function invalidTaxonomy(snap: Snapshot): Promise<Err | null> {
  if (snap.categoryId) {
    const cats = await listCategories();
    const cat = cats.find((c) => c.id === snap.categoryId);
    if (!cat || cat.status !== "启用") return fail("category", "所选栏目已停用，请改选");
  }
  const nodes = await listNodes();
  const bad = (snap.nodeIds || []).find((id) => nodes.find((n) => n.id === id)?.status !== "启用");
  if (bad) return fail("node", "有知识节点已停用或尚未批准，请改选");
  return null;
}

function validateForSubmit(work: Work): string | null {
  const d = work.draft;
  if (!work.authorId) return "请选择署名作者";
  if (!d.title.trim()) return "请填写标题";
  if (d.title.trim().length > 160) return "标题不能超过 160 字";
  if (!d.channels.length) return "送审前至少选择 1 个阅读渠道";
  if (!d.distribution) return "请选择分发范围";
  if (!d.coverId) return "请选择封面";
  if (work.kind === "article" && !hasRichContent(d.body)) return "正文至少要有一段有效内容";
  if (work.kind === "note" && d.galleryIds.length < 1) return "图集至少一张已就绪的图片";
  if (work.kind === "video" && !d.videoId) return "请选择主视频";
  if (work.kind === "article" && d.syncWechat && !d.summary.trim()) return "勾选同步公众号时，摘要不能为空";
  return null;
}

function isSelf(actor: Actor, work: Work, authors: Author[]): boolean {
  if (work.submitterId && work.submitterId === actor.id) return true;
  const author = authors.find((a) => a.id === work.authorId);
  return !!author && author.name === actor.name;
}

export async function approveWork(actor: Actor, id: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "review.decide");
  if (denied) return denied;
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.reviewStatus !== "待审") return fail("state", "只能处理当前待审候选");
  const authors = await listAuthors();
  if (isSelf(actor, work, authors)) return fail("self", "不能审核本人提交或本人署名的稿件");
  work.reviewStatus = "已通过";
  work.updatedAt = nowIso();
  work.updatedBy = actor.name;
  work.rev += 1;
  await putOne("works", work);
  await audit(actor, "批准", work.code, "读者所见版本不变");
  emit();
  return ok(work);
}

export async function rejectWork(actor: Actor, id: string, reason: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "review.decide");
  if (denied) return denied;
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.reviewStatus !== "待审") return fail("state", "只能退回当前待审候选");
  const authors = await listAuthors();
  if (isSelf(actor, work, authors)) return fail("self", "不能审核本人提交或本人署名的稿件");
  work.reviewStatus = "已退回";
  work.rejectReason = reason.trim();
  work.updatedAt = nowIso();
  work.updatedBy = actor.name;
  work.rev += 1;
  await putOne("works", work);
  await audit(actor, "退回", work.code, work.rejectReason || "未填写原因");
  emit();
  return ok(work);
}

export async function publishWork(actor: Actor, id: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "content.publish");
  if (denied) return denied;
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.reviewStatus !== "已通过" || !work.candidate) return fail("state", "只能公开当前已通过的候选");
  const authors = await listAuthors();
  const author = authors.find((a) => a.id === work.authorId);
  if (!author || author.signatureStatus !== "可用") return fail("author", "署名已暂停，不能公开");
  const taxonomyError = await invalidTaxonomy(work.candidate);
  if (taxonomyError) return taxonomyError;
  work.published = cloneSnap(work.candidate);
  work.publishStatus = "已公开";
  work.publishedAt = nowIso();
  work.updatedAt = work.publishedAt;
  work.updatedBy = actor.name;
  work.rev += 1;
  if (work.kind === "article" && work.published.syncWechat && work.published.distribution === "公开目录") {
    work.wechatStatus = "pending 处理中";
    window.setTimeout(() => {
      void settleWechat(work.id);
    }, 1200);
  } else if (work.published.distribution === "仅合集内") {
    work.wechatStatus = "";
  }
  await putOne("works", work);
  await audit(actor, "公开", work.code, work.published.title);
  emit();
  return ok(work);
}

async function settleWechat(id: string) {
  const work = await getWork(id);
  if (!work || work.publishStatus !== "已公开" || work.wechatStatus !== "pending 处理中") return;
  work.wechatStatus = "published 已核实";
  await putOne("works", work);
  emit();
}

export async function withdrawWork(actor: Actor, id: string, reason: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "content.withdraw");
  if (denied) return denied;
  if (!reason.trim()) return fail("reason", "请填写撤下原因");
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.publishStatus !== "已公开") return fail("state", "没有正在公开的版本");
  work.publishStatus = "已撤下";
  work.withdrawReason = reason.trim();
  if (work.reviewStatus === "待审") work.reviewStatus = "已关闭";
  if (work.wechatStatus) work.wechatStatus = "withdrawn 已撤回";
  work.updatedAt = nowIso();
  work.updatedBy = actor.name;
  work.rev += 1;
  await putOne("works", work);
  await audit(actor, "撤下", work.code, work.withdrawReason);
  emit();
  return ok(work);
}

export async function approveAndPublish(actor: Actor, id: string): Promise<Result<Work>> {
  if (!can(actor.role, "review.decide") || !can(actor.role, "content.publish")) {
    return fail("forbidden", "通过并公开需要同时具备审核权和发布权");
  }
  const approved = await approveWork(actor, id);
  if (!approved.ok) return approved;
  return publishWork(actor, id);
}

export async function retryWechat(actor: Actor, id: string): Promise<Result<Work>> {
  const denied = assertPerm(actor, "content.publish");
  if (denied) return denied;
  const work = await getWork(id);
  if (!work) return fail("missing", "稿件不存在");
  if (work.wechatStatus !== "failed 失败") return fail("state", "只有失败的同版任务可以重试");
  work.wechatStatus = "pending 处理中";
  await putOne("works", work);
  window.setTimeout(() => void settleWechat(work.id), 1200);
  await audit(actor, "重试公众号", work.code, "沿用原任务");
  emit();
  return ok(work);
}

export async function uploadMaterial(actor: Actor, file: File, folder: string): Promise<Result<Material>> {
  const denied = assertPerm(actor, "material.manage");
  if (denied) return denied;
  if (file.size > 30 * 1024 * 1024) return fail("size", "文件超过 30MB，未接收");
  const isImage = /^image\/(jpeg|png|webp|gif)$/.test(file.type);
  const isVideo = /^video\/(mp4|webm)$/.test(file.type);
  const material: Material = {
    id: uid("m"),
    title: file.name.replace(/\.[^.]+$/, ""),
    library: "平台库",
    folder: folder || "根目录",
    type: isVideo ? "视频" : "图片",
    source: "备用上传",
    processStatus: "处理中",
    poolStatus: "未入池",
    dataUrl: "",
    mime: file.type,
    copyright: "",
    reuseScope: "",
    alt: "",
    caption: "",
    failReason: "",
    createdAt: nowIso(),
  };
  if (!isImage && !isVideo) {
    material.processStatus = "失败";
    material.failReason = "格式未核准，请更换 jpg、png、webp、gif、mp4 或 webm";
    await putOne("materials", material);
    emit();
    return ok(material);
  }
  material.dataUrl = await readFile(file);
  await putOne("materials", material);
  emit();
  window.setTimeout(() => {
    void (async () => {
      const current = await getOne<Material>("materials", material.id);
      if (!current || current.processStatus !== "处理中") return;
      current.processStatus = "就绪";
      await putOne("materials", current);
      emit();
    })();
  }, isVideo ? 2000 : 400);
  await audit(actor, "上传素材", material.title, material.type);
  return ok(material);
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export async function poolMaterial(actor: Actor, id: string, patch: Pick<Material, "title" | "folder" | "copyright" | "reuseScope" | "alt" | "caption">): Promise<Result<Material>> {
  const denied = assertPerm(actor, "material.manage");
  if (denied) return denied;
  const material = await getOne<Material>("materials", id);
  if (!material) return fail("missing", "素材不存在");
  if (material.processStatus !== "就绪") return fail("state", "处理中或失败的素材不能归入素材库");
  if (!patch.title.trim()) return fail("title", "请填写库内标题");
  if (!patch.copyright.trim()) return fail("copyright", "请填写来源与版权证明");
  if (!patch.reuseScope.trim()) return fail("scope", "请填写复用范围");
  Object.assign(material, {
    title: patch.title.trim(),
    folder: patch.folder || "根目录",
    copyright: patch.copyright.trim(),
    reuseScope: patch.reuseScope.trim(),
    alt: patch.alt,
    caption: patch.caption,
    poolStatus: "已入池",
  });
  await putOne("materials", material);
  await audit(actor, "归入素材库", material.title, material.folder);
  emit();
  return ok(material);
}

export async function archiveMaterial(actor: Actor, id: string): Promise<Result<Material>> {
  const denied = assertPerm(actor, "material.manage");
  if (denied) return denied;
  const material = await getOne<Material>("materials", id);
  if (!material) return fail("missing", "素材不存在");
  const works = await listWorks();
  const used = works.some((w) => w.publishStatus === "已公开" && snapshotUses(w.published, id));
  const cols = await listCollections();
  const coverUsed = cols.some((c) => c.status === "已发布" && c.coverId === id);
  if (used || coverUsed) return fail("ref", "仍被公开版本引用，不能归档");
  material.processStatus = "已归档";
  await putOne("materials", material);
  await audit(actor, "归档素材", material.title, "");
  emit();
  return ok(material);
}

function snapshotUses(s: Snapshot | null, id: string): boolean {
  if (!s) return false;
  return s.coverId === id || s.videoId === id || s.galleryIds.includes(id);
}

export async function saveCategory(actor: Actor, input: { id?: string; name: string; order?: number }): Promise<Result<Category>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  const name = input.name.trim();
  if (!name) return fail("name", "栏目名称不能为空");
  if (name.length > 80) return fail("name", "栏目名称不能超过 80 字");
  const all = await listCategories();
  const siblings = all.filter((c) => c.id !== input.id && c.status !== "已归档");
  if (siblings.some((c) => c.name === name)) return fail("dup", "已有同名栏目");
  const prev = input.id ? all.find((c) => c.id === input.id) : undefined;
  if (input.id && !prev) return fail("missing", "栏目不存在");
  const row: Category = prev
    ? { ...prev, name, parentId: "", order: input.order ?? prev.order }
    : { id: uid("c"), name, parentId: "", order: input.order ?? siblings.length, status: "启用" };
  await putOne("categories", row);
  await syncColumnNode(row, prev?.name);
  await audit(actor, input.id ? "修改栏目" : "新建栏目", name, "同步图谱栏目节点");
  emit();
  return ok(row);
}

export async function setCategoryStatus(actor: Actor, id: string, status: "启用" | "停用"): Promise<Result<Category>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  const row = await getOne<Category>("categories", id);
  if (!row) return fail("missing", "栏目不存在");
  row.status = status;
  row.parentId = "";
  await putOne("categories", row);
  await syncColumnNode(row);
  await audit(actor, status === "停用" ? "停用栏目" : "启用栏目", row.name, "不撤下已有作品");
  emit();
  return ok(row);
}

export async function archiveCategory(actor: Actor, id: string): Promise<Result<Category>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  const all = await listCategories();
  const row = all.find((c) => c.id === id);
  if (!row) return fail("missing", "栏目不存在");
  const works = await listWorks();
  const used = works.some((w) => [w.draft, w.candidate, w.published].some((s) => s?.categoryId === id) && w.publishStatus !== "已撤下");
  if (used) return fail("ref", "仍有稿件挂在此栏目下，不能删除");
  if (await columnNodeInUse(id)) return fail("ref", "对应的图谱节点仍有关系，请先在知识图谱里去掉关系");
  row.status = "已归档";
  row.parentId = "";
  await putOne("categories", row);
  await syncColumnNode(row);
  await audit(actor, "归档栏目", row.name, "不物理删除");
  emit();
  return ok(row);
}

export async function saveTag(actor: Actor, input: { id?: string; name: string; order: number }): Promise<Result<Tag>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  const name = input.name.trim();
  if (!name) return fail("name", "标准名称不能为空");
  if (name.length > 80) return fail("name", "名称不能超过 80 字");
  const all = await listTags();
  const dup = all.find((t) => t.id !== input.id && (t.name === name || t.aliases.includes(name)));
  if (dup) return fail("dup", `与已有词「${dup.name}」重复`);
  let row: Tag;
  if (input.id) {
    row = all.find((t) => t.id === input.id) as Tag;
    if (row.name !== name) row.aliases = [...new Set([...row.aliases, row.name])];
    row.name = name;
    row.order = input.order;
  } else {
    row = { id: uid("t"), name, aliases: [], order: input.order || 0, status: "启用", mergedInto: "" };
  }
  await putOne("tags", row);
  await audit(actor, input.id ? "修改标签" : "新建标签", name, "");
  emit();
  return ok(row);
}

export async function setTagStatus(actor: Actor, id: string, status: "启用" | "停用"): Promise<Result<Tag>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  const row = await getOne<Tag>("tags", id);
  if (!row) return fail("missing", "标签不存在");
  row.status = status;
  await putOne("tags", row);
  await audit(actor, status === "停用" ? "停用标签" : "启用标签", row.name, "");
  emit();
  return ok(row);
}

export async function saveRelation(actor: Actor, fromId: string, type: TagRelation["type"], toId: string): Promise<Result<TagRelation>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  if (fromId === toId) return fail("self", "不能把标签关联到自身");
  const all = await listRelations();
  if (all.some((r) => r.fromId === fromId && r.toId === toId && r.type === type)) return fail("dup", "关系已存在");
  if (type === "相关" && all.some((r) => r.type === "相关" && r.fromId === toId && r.toId === fromId)) return fail("dup", "相关关系只记一次");
  const row: TagRelation = { id: uid("rel"), fromId, type, toId };
  await putOne("relations", row);
  await audit(actor, "新增标签关系", type, "");
  emit();
  return ok(row);
}

export async function deleteRelation(actor: Actor, id: string): Promise<Result<void>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  await deleteOne("relations", id);
  await audit(actor, "删除标签关系", id, "");
  emit();
  return ok(undefined);
}

export async function mergeTags(actor: Actor, sourceId: string, targetId: string): Promise<Result<Tag>> {
  const denied = assertPerm(actor, "taxonomy.manage");
  if (denied) return denied;
  if (sourceId === targetId) return fail("self", "不能合并到自身");
  const tags = await listTags();
  const source = tags.find((t) => t.id === sourceId);
  const target = tags.find((t) => t.id === targetId);
  if (!source || !target) return fail("missing", "标签不存在");
  const works = await listWorks();
  for (const work of works) {
    [work.draft, work.candidate, work.published].forEach((s) => {
      if (!s) return;
      if (s.tagIds.includes(sourceId)) s.tagIds = [...new Set(s.tagIds.map((id) => (id === sourceId ? targetId : id)))];
    });
    await putOne("works", work);
  }
  target.aliases = [...new Set([...target.aliases, ...source.aliases, source.name])];
  source.status = "已合并";
  source.mergedInto = targetId;
  await putOne("tags", target);
  await putOne("tags", source);
  const relations = await listRelations();
  for (const rel of relations) {
    if (rel.fromId === sourceId) rel.fromId = targetId;
    if (rel.toId === sourceId) rel.toId = targetId;
    if (rel.fromId === rel.toId) await deleteOne("relations", rel.id);
    else await putOne("relations", rel);
  }
  await audit(actor, "合并标签", `${source.name} → ${target.name}`, "");
  emit();
  return ok(target);
}

export async function saveCollection(actor: Actor, input: Collection): Promise<Result<Collection>> {
  const denied = assertPerm(actor, "collection.edit");
  if (denied) return denied;
  const authors = await listAuthors();
  if (!selectableAuthors(authors).some((a) => a.id === input.authorId)) return fail("author", "请选择已获准的责任作者");
  if (input.title.trim().length > 160) return fail("title", "标题不能超过 160 字");
  const current = input.id ? await getOne<Collection>("collections", input.id) : undefined;
  if (current && current.rev !== input.rev) return fail("conflict", "合集已被他人修改，请刷新后再保存");
  const row: Collection = {
    ...input,
    id: input.id || uid("col"),
    code: input.code || `HJ${Math.floor(30000 + Math.random() * 1000)}`,
    title: input.title.trim(),
    rev: (current?.rev || 0) + 1,
    updatedAt: nowIso(),
    status: current?.status || "草稿",
    publishedAt: current?.publishedAt || "",
    itemIds: [...new Set(input.itemIds)],
  };
  await putOne("collections", row);
  await audit(actor, "保存合集", row.title || "未命名", "");
  emit();
  return ok(row);
}

export async function publishCollection(actor: Actor, id: string): Promise<Result<Collection>> {
  const denied = assertPerm(actor, "collection.publish");
  if (denied) return denied;
  const row = await getOne<Collection>("collections", id);
  if (!row) return fail("missing", "合集不存在");
  if (!row.title.trim()) return fail("title", "发布前必须填写标题");
  if (!row.coverId) return fail("cover", "发布前必须选择封面");
  const materials = await listMaterials();
  const cover = materials.find((m) => m.id === row.coverId);
  if (!cover || cover.processStatus !== "就绪" || cover.type !== "图片") return fail("cover", "封面须为已就绪的图片");
  if (!row.itemIds.length) return fail("items", "目录不能为空");
  const works = await listWorks();
  for (const itemId of row.itemIds) {
    const work = works.find((w) => w.id === itemId);
    if (!work || work.publishStatus !== "已公开") return fail("items", "目录中的作品必须已发布");
    if (work.kind === "video") return fail("video", "视频合集默认关闭，不能发布含视频的目录");
  }
  row.status = "已发布";
  row.publishedAt = nowIso();
  row.rev += 1;
  await putOne("collections", row);
  await audit(actor, "发布合集", row.title, `${row.itemIds.length} 条`);
  emit();
  return ok(row);
}

export async function withdrawCollection(actor: Actor, id: string): Promise<Result<Collection>> {
  const denied = assertPerm(actor, "collection.publish");
  if (denied) return denied;
  const row = await getOne<Collection>("collections", id);
  if (!row) return fail("missing", "合集不存在");
  if (row.status !== "已发布") return fail("state", "只有已发布的合集可以撤回");
  row.status = "已撤回";
  row.rev += 1;
  await putOne("collections", row);
  await audit(actor, "撤回合集", row.title, "独立公开作品仍可阅读");
  emit();
  return ok(row);
}

export async function grantAccess(actor: Actor, collectionId: string, phone: string): Promise<Result<Grant>> {
  const denied = assertPerm(actor, "collection.edit");
  if (denied) return denied;
  const member = MEMBERS.find((m) => m.phone === phone);
  if (!member) return fail("member", "请先从会员名单中选择，不能把搜索词直接当作授权对象");
  const grants = await listGrants();
  let row = grants.find((g) => g.collectionId === collectionId && g.memberPhone === phone);
  if (!row) {
    row = { id: uid("g"), collectionId, memberName: member.name, memberPhone: phone, status: "已开通", grantedBy: actor.name, grantedAt: nowIso(), revokedBy: "", revokedAt: "" };
  } else {
    row.status = "已开通";
    row.grantedBy = actor.name;
    row.grantedAt = nowIso();
    row.revokedBy = "";
    row.revokedAt = "";
  }
  await putOne("grants", row);
  await audit(actor, "授予合集资格", member.name, phone);
  emit();
  return ok(row);
}

export async function revokeAccess(actor: Actor, id: string): Promise<Result<Grant>> {
  const denied = assertPerm(actor, "collection.edit");
  if (denied) return denied;
  const row = await getOne<Grant>("grants", id);
  if (!row) return fail("missing", "资格记录不存在");
  row.status = "已撤销";
  row.revokedBy = actor.name;
  row.revokedAt = nowIso();
  await putOne("grants", row);
  await audit(actor, "撤销合集资格", row.memberName, "保留历史完成记录");
  emit();
  return ok(row);
}

export async function saveAuthor(actor: Actor, input: Author): Promise<Result<Author>> {
  const denied = assertPerm(actor, "author.manage");
  if (denied) return denied;
  if (input.type === "个人" && !input.id) return fail("personal", "页面没有「新建个人作者」。个人档案来自激活审批。");
  if (!input.name.trim()) return fail("name", "公开署名不能为空");
  if (input.name.trim().length > 100) return fail("name", "公开署名不能超过 100 字");
  const row: Author = {
    ...input,
    id: input.id || uid("a"),
    name: input.name.trim(),
    code: input.code || `AU${Math.floor(3000 + Math.random() * 1000)}`,
    activation: input.type === "企业" ? "—" : input.activation,
  };
  await putOne("authors", row);
  await audit(actor, input.id ? "修改作者" : "新建企业作者", row.name, "");
  emit();
  return ok(row);
}

export async function setAuthorSignature(actor: Actor, id: string, status: "可用" | "已暂停"): Promise<Result<Author>> {
  const denied = assertPerm(actor, "author.manage");
  if (denied) return denied;
  const row = await getOne<Author>("authors", id);
  if (!row) return fail("missing", "作者不存在");
  row.signatureStatus = status;
  if (row.type === "个人") row.activation = status === "已暂停" ? "已暂停" : "已激活";
  await putOne("authors", row);
  await audit(actor, status === "已暂停" ? "暂停署名" : "恢复署名", row.name, "不撤下旧作");
  emit();
  return ok(row);
}

export async function decideApplication(actor: Actor, id: string, pass: boolean, reason: string): Promise<Result<Application>> {
  const denied = assertPerm(actor, "author.review");
  if (denied) return denied;
  const row = await getOne<Application>("applications", id);
  if (!row) return fail("missing", "申请不存在");
  if (row.status !== "待审批" && row.status !== "需补正") return fail("state", "这份申请已经有结论");
  if (!pass && !reason.trim()) return fail("reason", "退回补正必须填写原因");
  if (pass && !row.signed.includes("已签署")) return fail("sign", "没有本人有效签署，不能通过");
  row.status = pass ? "已通过" : "需补正";
  row.reason = reason.trim();
  await putOne("applications", row);
  if (pass) {
    const authors = await listAuthors();
    let author = authors.find((a) => a.name === row.name && a.type === "个人");
    if (!author) {
      author = {
        id: uid("a"),
        name: row.name,
        code: `AU${Math.floor(4000 + Math.random() * 1000)}`,
        type: "个人",
        owner: "平台运营",
        source: "用户申请",
        activation: "已激活",
        certification: "—",
        title: "",
        bio: "",
        coverId: "",
        signatureStatus: "可用",
      };
    } else {
      author.activation = "已激活";
      author.signatureStatus = "可用";
    }
    await putOne("authors", author);
  }
  await audit(actor, pass ? "通过激活" : "退回补正", row.name, row.reason);
  emit();
  return ok(row);
}

export async function saveSource(actor: Actor, input: SourceAccount): Promise<Result<SourceAccount>> {
  const denied = assertPerm(actor, "author.manage");
  if (denied) return denied;
  if (!input.platform.trim() || !input.account.trim()) return fail("required", "请填写平台和外部账号");
  const all = await listSources();
  if (all.some((s) => s.id !== input.id && s.platform === input.platform && s.account === input.account)) return fail("dup", "同一平台同一账号不能重复绑定");
  const row = { ...input, id: input.id || uid("src") };
  await putOne("sources", row);
  await audit(actor, "登记来源账号", row.account, row.authStatus);
  emit();
  return ok(row);
}

export async function saveWord(actor: Actor, input: SensitiveWord): Promise<Result<SensitiveWord>> {
  const denied = assertPerm(actor, "safety.manage");
  if (denied) return denied;
  const word = input.word.trim();
  if (word.length < 2) return fail("len", "阻断或提示词至少 2 个字，避免误伤单字");
  const row = { ...input, id: input.id || uid("wd"), word };
  await putOne("words", row);
  await audit(actor, "维护敏感词", word, input.level);
  emit();
  return ok(row);
}

export async function deleteWord(actor: Actor, id: string): Promise<Result<void>> {
  const denied = assertPerm(actor, "safety.manage");
  if (denied) return denied;
  await deleteOne("words", id);
  emit();
  return ok(undefined);
}

export async function saveKeyword(actor: Actor, input: SearchKeyword): Promise<Result<SearchKeyword>> {
  const denied = assertPerm(actor, "safety.manage");
  if (denied) return denied;
  const word = input.word.trim();
  if (!word || word.length > 80) return fail("word", "词条不能为空，且不超过 80 字");
  const all = await listKeywords();
  if (all.some((k) => k.id !== input.id && k.channel === input.channel && k.word === word)) return fail("dup", "同一渠道内词条不能重复");
  const row = { ...input, id: input.id || uid("kw"), word };
  await putOne("keywords", row);
  emit();
  return ok(row);
}

export async function resetDemo(actor: Actor): Promise<Result<void>> {
  const denied = assertPerm(actor, "system.reset");
  if (denied) return denied;
  await clearDatabase();
  readyPromise = null;
  await initCms();
  emit();
  return ok(undefined);
}

const DUMP_STORES = ["works", "materials", "categories", "tags", "relations", "collections", "grants", "authors", "applications", "sources", "audits", "words", "keywords", "nodes", "edges", "nodeTypes", "relTypes"] as const;

export async function exportData(): Promise<string> {
  const dump: Record<string, unknown> = {};
  for (const name of DUMP_STORES) dump[name] = await getAll(name);
  return JSON.stringify({ version: 2, exportedAt: nowIso(), ...dump }, null, 2);
}

export async function importData(actor: Actor, json: string): Promise<Result<void>> {
  const denied = assertPerm(actor, "system.reset");
  if (denied) return denied;
  let data: Record<string, { id: string }[]>;
  try {
    data = JSON.parse(json) as Record<string, { id: string }[]>;
  } catch {
    return fail("json", "文件不是有效的 JSON");
  }
  await clearDatabase();
  for (const name of DUMP_STORES) {
    for (const row of data[name] || []) await putOne(name, row);
  }
  await putOne("meta", { id: "seeded", value: true });
  await migrateGraph();
  emit();
  return ok(undefined);
}

export function publicWorks(works: Work[]): Work[] {
  return works.filter((w) => w.publishStatus === "已公开" && w.published && w.published.distribution === "公开目录");
}

export function readerSnapshot(work: Work): Snapshot | null {
  if (work.publishStatus !== "已公开" || !work.published) return null;
  return work.published;
}
