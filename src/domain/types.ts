export type Role = "editor" | "reviewer" | "publisher" | "admin";

export type Perm =
  | "content.view"
  | "content.edit"
  | "content.submit"
  | "review.view"
  | "review.decide"
  | "content.publish"
  | "content.withdraw"
  | "material.manage"
  | "taxonomy.manage"
  | "graph.view"
  | "graph.propose"
  | "graph.approve"
  | "graph.schema"
  | "graph.manage"
  | "collection.edit"
  | "collection.publish"
  | "author.view"
  | "author.review"
  | "author.manage"
  | "safety.manage"
  | "audit.view"
  | "system.reset";

export interface Actor {
  id: string;
  name: string;
  role: Role;
}

export type ReviewStatus = "未送审" | "待审" | "已通过" | "已退回" | "已关闭";
export type PublishStatus = "未公开" | "已公开" | "已撤下";
export type Distribution = "公开目录" | "仅合集内";
export type WorkKind = "article" | "note" | "video";

export interface Mount {
  id: string;
  type: "门店 POI" | "商品" | "合集" | "工具";
  target: string;
}

export interface Snapshot {
  title: string;
  summary: string;
  body: string;
  coverId: string;
  galleryIds: string[];
  videoId: string;
  duration: string;
  videoStatus: "" | "处理中" | "就绪" | "失败";
  distribution: Distribution | "";
  channels: string[];
  categoryId: string;
  tagIds: string[];
  nodeIds: string[];
  mounts: Mount[];
  syncWechat: boolean;
}

export interface Work {
  id: string;
  kind: WorkKind;
  code: string;
  rev: number;
  authorId: string;
  owner: string;
  draft: Snapshot;
  candidate: Snapshot | null;
  published: Snapshot | null;
  reviewStatus: ReviewStatus;
  publishStatus: PublishStatus;
  publishedAt: string;
  submitterId: string;
  submitterName: string;
  submittedAt: string;
  rejectReason: string;
  withdrawReason: string;
  wechatStatus: "" | "pending 处理中" | "published 已核实" | "failed 失败" | "withdrawn 已撤回";
  safetyFlag: "" | "表述待核";
  safetyHits: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface Material {
  id: string;
  title: string;
  library: string;
  folder: string;
  type: "图片" | "视频";
  source: "备用上传" | "稿内上传" | "授权归库";
  processStatus: "已收到待核验" | "处理中" | "就绪" | "失败" | "已归档";
  poolStatus: "未入池" | "已入池";
  dataUrl: string;
  mime: string;
  copyright: string;
  reuseScope: string;
  alt: string;
  caption: string;
  failReason: string;
  createdAt: string;
}

export interface Category {
  id: string;
  name: string;
  parentId: string;
  order: number;
  status: "启用" | "停用" | "已归档";
}

export interface Tag {
  id: string;
  name: string;
  aliases: string[];
  order: number;
  status: "启用" | "停用" | "已合并";
  mergedInto: string;
}

export interface TagRelation {
  id: string;
  fromId: string;
  type: "上位词" | "相关" | "适用于" | "部位";
  toId: string;
}

export type NodeStatus = "启用" | "停用" | "待审" | "已驳回" | "已合并" | "已归档";

export interface NodeTypeDef {
  id: string;
  name: string;
  builtin: boolean;
  order: number;
  status: "启用" | "停用";
}

export interface RelTypeDef {
  id: string;
  name: string;
  directed: boolean;
  builtin: boolean;
  order: number;
  status: "启用" | "停用";
}

export interface GraphNode {
  id: string;
  name: string;
  typeId: string;
  aliases: string[];
  description: string;
  order: number;
  status: NodeStatus;
  mergedInto: string;
  categoryId: string;
  proposedBy: string;
  rejectReason: string;
  createdAt: string;
  updatedAt: string;
}

export interface GraphEdge {
  id: string;
  fromId: string;
  typeId: string;
  toId: string;
}

export interface Author {
  id: string;
  name: string;
  code: string;
  type: "个人" | "企业";
  owner: string;
  source: string;
  activation: "—" | "待审批" | "需补正" | "已激活" | "已暂停";
  certification: "—" | "待核验" | "已认证" | "已拒绝";
  title: string;
  bio: string;
  coverId: string;
  signatureStatus: "可用" | "已暂停" | "不可用";
}

export interface Application {
  id: string;
  userMask: string;
  name: string;
  source: string;
  status: "待审批" | "需补正" | "已通过" | "已退回";
  signed: string;
  submittedAt: string;
  reason: string;
}

export interface SourceAccount {
  id: string;
  platform: string;
  account: string;
  verifyStatus: "未核验" | "已核验";
  authStatus: "未授权" | "部分作品已授权" | "已授权";
  until: string;
}

export interface Collection {
  id: string;
  code: string;
  title: string;
  authorId: string;
  intro: string;
  coverId: string;
  status: "草稿" | "已发布" | "已撤回";
  itemIds: string[];
  publishedAt: string;
  rev: number;
  updatedAt: string;
}

export interface Grant {
  id: string;
  collectionId: string;
  memberName: string;
  memberPhone: string;
  status: "已开通" | "已撤销";
  grantedBy: string;
  grantedAt: string;
  revokedBy: string;
  revokedAt: string;
}

export interface SensitiveWord {
  id: string;
  word: string;
  level: "block" | "review" | "mask";
  enabled: boolean;
}

export interface SearchKeyword {
  id: string;
  word: string;
  channel: string;
  enabled: boolean;
  order: number;
}

export interface AuditLog {
  id: string;
  at: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface Member {
  name: string;
  phone: string;
}

export const MEMBERS: Member[] = [
  { name: "林小满", phone: "13800002610" },
  { name: "周晚宁", phone: "15900008841" },
  { name: "陈清和", phone: "18600000933" },
];

export const CHANNELS = ["小程序"];
export const HEALTH_TEXT = "内容仅作养生参考，不替代诊疗。";

export interface Account {
  id: string;
  name: string;
  role: Role;
  password: string;
  title: string;
}

export const ACCOUNTS: Account[] = [
  { id: "user-editor", name: "林知夏", role: "editor", password: "linzhixia", title: "编辑 · 内容运营" },
  { id: "user-reviewer", name: "周审言", role: "reviewer", password: "zhoushenyan", title: "审核员" },
  { id: "user-publisher", name: "陈发布", role: "publisher", password: "chenfabu", title: "发布员" },
  { id: "user-admin", name: "安可", role: "admin", password: "admin123", title: "管理员" },
];

const ROLE_PERMS: Record<Role, Perm[] | "*"> = {
  admin: "*",
  editor: [
    "content.view",
    "content.edit",
    "content.submit",
    "material.manage",
    "taxonomy.manage",
    "graph.view",
    "graph.propose",
    "collection.edit",
    "author.view",
    "author.manage",
  ],
  reviewer: ["content.view", "review.view", "review.decide", "author.view", "author.review", "audit.view", "graph.view", "graph.approve"],
  publisher: ["content.view", "content.publish", "content.withdraw", "collection.publish", "author.view", "graph.view"],
};

export function can(role: Role, perm: Perm): boolean {
  const list = ROLE_PERMS[role];
  return list === "*" || list.includes(perm);
}

export function hasPublishAndReview(role: Role): boolean {
  return can(role, "review.decide") && can(role, "content.publish");
}
