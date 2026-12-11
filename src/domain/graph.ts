import { emit } from "./bus";
import { getAll, getOne, putOne, deleteOne } from "./db";
import { nowIso, stripHtml, uid } from "./text";
import type { Actor, Category, GraphEdge, GraphNode, NodeStatus, NodeTypeDef, RelTypeDef, Snapshot, Tag, TagRelation, Work } from "./types";
import { can } from "./types";

export const COLUMN_TYPE_ID = "nt-column";

export const DEFAULT_NODE_TYPES: NodeTypeDef[] = [
  { id: "nt-column", name: "栏目", builtin: true, order: 0, status: "启用" },
  { id: "nt-topic", name: "话题", builtin: true, order: 1, status: "启用" },
  { id: "nt-person", name: "人物", builtin: true, order: 2, status: "启用" },
  { id: "nt-product", name: "产品或品牌", builtin: true, order: 3, status: "启用" },
  { id: "nt-place", name: "地点", builtin: true, order: 4, status: "启用" },
  { id: "nt-concept", name: "概念", builtin: true, order: 5, status: "启用" },
];

export const DEFAULT_REL_TYPES: RelTypeDef[] = [
  { id: "rt-belong", name: "属于", directed: true, builtin: true, order: 0, status: "启用" },
  { id: "rt-contain", name: "包含", directed: true, builtin: true, order: 1, status: "启用" },
  { id: "rt-mention", name: "提及", directed: true, builtin: true, order: 2, status: "启用" },
  { id: "rt-related", name: "相关", directed: false, builtin: true, order: 3, status: "启用" },
  { id: "rt-synonym", name: "同义", directed: false, builtin: true, order: 4, status: "启用" },
];

type Err = { ok: false; code: string; message: string };
type Ok<T> = { ok: true; data: T };
type Result<T> = Ok<T> | Err;

function fail(code: string, message: string): Err {
  return { ok: false, code, message };
}
function ok<T>(data: T): Ok<T> {
  return { ok: true, data };
}

async function audit(actor: { name: string }, action: string, target: string, detail: string) {
  await putOne("audits", { id: uid("log"), at: nowIso(), actor: actor.name, action, target, detail });
}

export const listNodes = () => getAll<GraphNode>("nodes");
export const listEdges = () => getAll<GraphEdge>("edges");
export const listNodeTypes = () => getAll<NodeTypeDef>("nodeTypes");
export const listRelTypes = () => getAll<RelTypeDef>("relTypes");

export async function ensureDefaultTypes(): Promise<void> {
  const nodeTypes = await listNodeTypes();
  const relTypes = await listRelTypes();
  for (const row of DEFAULT_NODE_TYPES) {
    if (!nodeTypes.some((item) => item.id === row.id)) await putOne("nodeTypes", row);
  }
  for (const row of DEFAULT_REL_TYPES) {
    if (!relTypes.some((item) => item.id === row.id)) await putOne("relTypes", row);
  }
}

function norm(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function usableNodes(nodes: GraphNode[]): GraphNode[] {
  return nodes.filter((n) => n.status !== "已合并" && n.status !== "已归档");
}

export function nodeLabel(nodes: GraphNode[], id: string): string {
  return nodes.find((n) => n.id === id)?.name || "已删除节点";
}

export function suggestNodes(title: string, body: string, nodes: GraphNode[]): GraphNode[] {
  const plain = `${title}\n${stripHtml(body)}`.replace(/\s+/g, "");
  if (plain.length < 2) return [];
  return nodes
    .filter((n) => n.status === "启用" && !n.categoryId && n.typeId !== COLUMN_TYPE_ID)
    .filter((n) => {
      const keys = [n.name, ...n.aliases].map((k) => k.replace(/\s+/g, "")).filter((k) => k.length >= 2);
      return keys.some((k) => plain.includes(k));
    })
    .slice(0, 8);
}

export function neighborIds(nodeId: string, edges: GraphEdge[]): string[] {
  const set = new Set<string>();
  for (const edge of edges) {
    if (edge.fromId === nodeId) set.add(edge.toId);
    if (edge.toId === nodeId) set.add(edge.fromId);
  }
  set.delete(nodeId);
  return [...set];
}

export function worksTouching(node: GraphNode, works: Work[]): Work[] {
  return works.filter((work) =>
    [work.draft, work.candidate, work.published].some((snap) => snap && linked(snap, node))
  );
}

export function linked(snap: Snapshot, node: GraphNode): boolean {
  if ((snap.nodeIds || []).includes(node.id)) return true;
  if (node.categoryId && snap.categoryId === node.categoryId) return true;
  return false;
}

function nameTaken(nodes: GraphNode[], name: string, exceptId = ""): GraphNode | undefined {
  const key = norm(name);
  return usableNodes(nodes).find((n) => n.id !== exceptId && (norm(n.name) === key || n.aliases.some((a) => norm(a) === key)));
}

export async function saveNodeType(actor: Actor, input: { id?: string; name: string }): Promise<Result<NodeTypeDef>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护节点类型");
  const name = norm(input.name);
  if (!name) return fail("name", "类型名称不能为空");
  if (name.length > 20) return fail("name", "类型名称不能超过 20 字");
  const all = await listNodeTypes();
  if (all.some((t) => t.id !== input.id && t.name === name)) return fail("dup", "已有同名类型");
  const prev = input.id ? all.find((t) => t.id === input.id) : undefined;
  if (prev?.id === COLUMN_TYPE_ID && name !== prev.name) return fail("builtin", "栏目类型不能改名");
  const row: NodeTypeDef = prev
    ? { ...prev, name }
    : { id: uid("nt"), name, builtin: false, order: all.length, status: "启用" };
  await putOne("nodeTypes", row);
  await audit(actor, prev ? "修改节点类型" : "新建节点类型", name, "");
  emit();
  return ok(row);
}

export async function setNodeTypeStatus(actor: Actor, id: string, status: "启用" | "停用"): Promise<Result<NodeTypeDef>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护节点类型");
  const row = await getOne<NodeTypeDef>("nodeTypes", id);
  if (!row) return fail("missing", "类型不存在");
  if (row.id === COLUMN_TYPE_ID) return fail("builtin", "栏目类型不能停用");
  row.status = status;
  await putOne("nodeTypes", row);
  await audit(actor, status === "停用" ? "停用节点类型" : "启用节点类型", row.name, "");
  emit();
  return ok(row);
}

export async function deleteNodeType(actor: Actor, id: string): Promise<Result<void>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护节点类型");
  const row = await getOne<NodeTypeDef>("nodeTypes", id);
  if (!row) return fail("missing", "类型不存在");
  if (row.builtin) return fail("builtin", "内置类型不能删除");
  const used = (await listNodes()).some((n) => n.typeId === id && n.status !== "已归档");
  if (used) return fail("ref", "仍有节点使用该类型，不能删除");
  await deleteOne("nodeTypes", id);
  await audit(actor, "删除节点类型", row.name, "");
  emit();
  return ok(undefined);
}

export async function saveRelType(actor: Actor, input: { id?: string; name: string; directed: boolean }): Promise<Result<RelTypeDef>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护关系类型");
  const name = norm(input.name);
  if (!name) return fail("name", "关系名称不能为空");
  if (name.length > 20) return fail("name", "关系名称不能超过 20 字");
  const all = await listRelTypes();
  if (all.some((t) => t.id !== input.id && t.name === name)) return fail("dup", "已有同名关系");
  const prev = input.id ? all.find((t) => t.id === input.id) : undefined;
  if (prev?.builtin && prev.directed !== input.directed) return fail("builtin", "内置关系的方向不能修改");
  const row: RelTypeDef = prev
    ? { ...prev, name }
    : { id: uid("rt"), name, directed: input.directed, builtin: false, order: all.length, status: "启用" };
  await putOne("relTypes", row);
  await audit(actor, prev ? "修改关系类型" : "新建关系类型", name, input.directed ? "有向" : "无向");
  emit();
  return ok(row);
}

export async function setRelTypeStatus(actor: Actor, id: string, status: "启用" | "停用"): Promise<Result<RelTypeDef>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护关系类型");
  const row = await getOne<RelTypeDef>("relTypes", id);
  if (!row) return fail("missing", "关系类型不存在");
  if (row.builtin && status === "停用") return fail("builtin", "内置关系不能停用");
  row.status = status;
  await putOne("relTypes", row);
  await audit(actor, status === "停用" ? "停用关系类型" : "启用关系类型", row.name, "");
  emit();
  return ok(row);
}

export async function deleteRelType(actor: Actor, id: string): Promise<Result<void>> {
  if (!can(actor.role, "graph.schema")) return fail("forbidden", "只有管理员可以维护关系类型");
  const row = await getOne<RelTypeDef>("relTypes", id);
  if (!row) return fail("missing", "关系类型不存在");
  if (row.builtin) return fail("builtin", "内置关系不能删除");
  const used = (await listEdges()).some((e) => e.typeId === id);
  if (used) return fail("ref", "仍有关系使用该类型，不能删除");
  await deleteOne("relTypes", id);
  await audit(actor, "删除关系类型", row.name, "");
  emit();
  return ok(undefined);
}

export interface NodeInput {
  id?: string;
  name: string;
  typeId: string;
  aliases: string[];
  description: string;
}

function cleanAliases(aliases: string[], name: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of aliases) {
    const alias = norm(raw);
    if (!alias || alias === norm(name) || alias.length > 80 || seen.has(alias)) continue;
    seen.add(alias);
    out.push(alias);
  }
  return out;
}

export async function saveNode(actor: Actor, input: NodeInput, asProposal = false): Promise<Result<GraphNode>> {
  const manage = can(actor.role, "graph.manage");
  const propose = can(actor.role, "graph.propose");
  if (!manage && !(asProposal && propose)) return fail("forbidden", "当前岗位不能维护节点");
  const name = norm(input.name);
  if (!name) return fail("name", "节点名称不能为空");
  if (name.length > 80) return fail("name", "名称不能超过 80 字");
  if ((input.description || "").trim().length > 500) return fail("desc", "说明不能超过 500 字");
  const types = await listNodeTypes();
  const type = types.find((t) => t.id === input.typeId);
  if (!type || type.status !== "启用") return fail("type", "请选择已启用的节点类型");
  if (type.id === COLUMN_TYPE_ID) return fail("column", "栏目节点请在栏目页维护");
  const all = await listNodes();
  const prev = input.id ? all.find((n) => n.id === input.id) : undefined;
  if (input.id && !prev) return fail("missing", "节点不存在");
  if (prev?.categoryId) return fail("column", "栏目节点请在栏目页维护");
  if (prev && !manage) {
    if (prev.status !== "待审" || prev.proposedBy !== actor.name) return fail("forbidden", "只能修改自己尚未批准的节点");
  }
  const dup = nameTaken(all, name, prev?.id);
  if (dup) return fail("dup", `与已有节点「${dup.name}」重复`);
  for (const alias of input.aliases || []) {
    const hit = nameTaken(all, alias, prev?.id);
    if (hit && norm(alias) !== name) return fail("dup", `别名与节点「${hit.name}」重复`);
  }
  const aliases = cleanAliases(input.aliases || [], name);
  if (prev && norm(prev.name) !== name && !aliases.includes(prev.name)) aliases.unshift(prev.name);
  const now = nowIso();
  const row: GraphNode = prev
    ? {
        ...prev,
        name,
        typeId: input.typeId,
        aliases: aliases.slice(0, 12),
        description: (input.description || "").trim(),
        updatedAt: now,
      }
    : {
        id: uid("n"),
        name,
        typeId: input.typeId,
        aliases: aliases.slice(0, 12),
        description: (input.description || "").trim(),
        order: 0,
        status: manage && !asProposal ? "启用" : "待审",
        mergedInto: "",
        categoryId: "",
        proposedBy: manage && !asProposal ? "" : actor.name,
        rejectReason: "",
        createdAt: now,
        updatedAt: now,
      };
  await putOne("nodes", row);
  await audit(actor, prev ? "修改节点" : row.status === "待审" ? "提议节点" : "新建节点", name, type.name);
  emit();
  return ok(row);
}

export async function setNodeStatus(actor: Actor, id: string, status: "启用" | "停用"): Promise<Result<GraphNode>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以启停节点");
  const row = await getOne<GraphNode>("nodes", id);
  if (!row) return fail("missing", "节点不存在");
  if (row.categoryId) return fail("column", "栏目节点请在栏目页启停");
  if (row.status === "已合并" || row.status === "已归档") return fail("state", "已合并或已归档的节点不能启停");
  row.status = status;
  row.updatedAt = nowIso();
  await putOne("nodes", row);
  await audit(actor, status === "停用" ? "停用节点" : "启用节点", row.name, "");
  emit();
  return ok(row);
}

export async function approveNode(actor: Actor, id: string): Promise<Result<GraphNode>> {
  if (!can(actor.role, "graph.approve")) return fail("forbidden", "当前岗位不能批准节点");
  const row = await getOne<GraphNode>("nodes", id);
  if (!row) return fail("missing", "节点不存在");
  if (row.status !== "待审") return fail("state", "只能批准待审节点");
  row.status = "启用";
  row.rejectReason = "";
  row.updatedAt = nowIso();
  await putOne("nodes", row);
  await audit(actor, "批准节点", row.name, `提议人 ${row.proposedBy || "—"}`);
  emit();
  return ok(row);
}

export async function rejectNode(actor: Actor, id: string, reason: string): Promise<Result<GraphNode>> {
  if (!can(actor.role, "graph.approve")) return fail("forbidden", "当前岗位不能驳回节点");
  if (!reason.trim()) return fail("reason", "请填写驳回原因");
  const row = await getOne<GraphNode>("nodes", id);
  if (!row) return fail("missing", "节点不存在");
  if (row.status !== "待审") return fail("state", "只能驳回待审节点");
  row.status = "已驳回";
  row.rejectReason = reason.trim();
  row.updatedAt = nowIso();
  await putOne("nodes", row);
  await audit(actor, "驳回节点", row.name, row.rejectReason);
  emit();
  return ok(row);
}

export async function nodeUsage(id: string): Promise<{ works: number; edges: number }> {
  const works = await getAll<Work>("works");
  const edges = await listEdges();
  const workCount = works.filter((w) => [w.draft, w.candidate, w.published].some((s) => s && (s.nodeIds || []).includes(id))).length;
  const edgeCount = edges.filter((e) => e.fromId === id || e.toId === id).length;
  return { works: workCount, edges: edgeCount };
}

export async function columnNodeInUse(categoryId: string): Promise<boolean> {
  const node = (await listNodes()).find((n) => n.categoryId === categoryId);
  if (!node) return false;
  const usage = await nodeUsage(node.id);
  return usage.edges > 0;
}

export async function deleteNode(actor: Actor, id: string): Promise<Result<void>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以删除节点");
  const row = await getOne<GraphNode>("nodes", id);
  if (!row) return fail("missing", "节点不存在");
  if (row.categoryId) return fail("column", "栏目节点请在栏目页删除");
  const usage = await nodeUsage(id);
  if (usage.works || usage.edges) return fail("ref", "节点仍被内容或关系使用，不能删除");
  row.status = "已归档";
  row.updatedAt = nowIso();
  await putOne("nodes", row);
  await audit(actor, "删除节点", row.name, "归档，不物理删除");
  emit();
  return ok(undefined);
}

function reaches(edges: GraphEdge[], typeId: string, start: string, goal: string): boolean {
  const adj = new Map<string, string[]>();
  for (const edge of edges) {
    if (edge.typeId !== typeId) continue;
    const list = adj.get(edge.fromId) || [];
    list.push(edge.toId);
    adj.set(edge.fromId, list);
  }
  const stack = [start];
  const seen = new Set<string>();
  while (stack.length) {
    const cur = stack.pop() as string;
    if (cur === goal) return true;
    if (seen.has(cur)) continue;
    seen.add(cur);
    for (const next of adj.get(cur) || []) stack.push(next);
  }
  return false;
}

export async function saveEdge(actor: Actor, fromId: string, typeId: string, toId: string): Promise<Result<GraphEdge>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以维护关系");
  if (!fromId || !toId || !typeId) return fail("required", "请选择关系和两端节点");
  if (fromId === toId) return fail("self", "不能把节点关联到自身");
  const types = await listRelTypes();
  const type = types.find((t) => t.id === typeId);
  if (!type || type.status !== "启用") return fail("type", "关系类型不可用");
  const nodes = await listNodes();
  const from = nodes.find((n) => n.id === fromId);
  const to = nodes.find((n) => n.id === toId);
  if (!from || !to || from.status !== "启用" || to.status !== "启用") return fail("node", "关系两端都须是启用节点");
  let a = fromId;
  let b = toId;
  if (!type.directed && a > b) {
    a = toId;
    b = fromId;
  }
  const edges = await listEdges();
  if (edges.some((e) => e.typeId === typeId && ((e.fromId === a && e.toId === b) || (!type.directed && e.fromId === b && e.toId === a)))) {
    return fail("dup", "这条关系已经存在");
  }
  if (type.directed && (type.name === "属于" || type.name === "包含") && reaches(edges, typeId, b, a)) {
    return fail("cycle", `「${type.name}」不能成环`);
  }
  const row: GraphEdge = { id: uid("e"), fromId: a, typeId, toId: b };
  await putOne("edges", row);
  await audit(actor, "新增关系", `${from.name} ${type.name} ${to.name}`, type.directed ? "有向" : "无向");
  emit();
  return ok(row);
}

export async function deleteEdge(actor: Actor, id: string): Promise<Result<void>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以删除关系");
  const row = await getOne<GraphEdge>("edges", id);
  if (!row) return fail("missing", "关系不存在");
  await deleteOne("edges", id);
  const nodes = await listNodes();
  const type = (await listRelTypes()).find((t) => t.id === row.typeId);
  await audit(actor, "删除关系", `${nodeLabel(nodes, row.fromId)} ${type?.name || ""} ${nodeLabel(nodes, row.toId)}`, "");
  emit();
  return ok(undefined);
}

export async function mergeNodes(actor: Actor, sourceId: string, targetId: string): Promise<Result<GraphNode>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以合并节点");
  if (sourceId === targetId) return fail("self", "不能合并到自身");
  const nodes = await listNodes();
  const source = nodes.find((n) => n.id === sourceId);
  const target = nodes.find((n) => n.id === targetId);
  if (!source || !target) return fail("missing", "节点不存在");
  if (source.categoryId || target.categoryId) return fail("column", "栏目节点不参与合并，请在栏目页处理");
  if (source.status === "已合并" || target.status === "已合并" || source.status === "已归档" || target.status === "已归档") {
    return fail("state", "已合并或已归档的节点不能再合并");
  }
  const works = await getAll<Work>("works");
  for (const work of works) {
    let changed = false;
    for (const snap of [work.draft, work.candidate, work.published]) {
      if (!snap || !(snap.nodeIds || []).includes(sourceId)) continue;
      snap.nodeIds = [...new Set(snap.nodeIds.map((id) => (id === sourceId ? targetId : id)))];
      snap.tagIds = [...snap.nodeIds];
      changed = true;
    }
    if (changed) await putOne("works", work);
  }
  target.aliases = cleanAliases([...target.aliases, source.name, ...source.aliases], target.name);
  target.updatedAt = nowIso();
  source.status = "已合并";
  source.mergedInto = targetId;
  source.updatedAt = target.updatedAt;
  await putOne("nodes", target);
  await putOne("nodes", source);
  const edges = await listEdges();
  const seen = new Set<string>();
  for (const edge of edges) {
    if (edge.fromId === sourceId) edge.fromId = targetId;
    if (edge.toId === sourceId) edge.toId = targetId;
    const type = (await listRelTypes()).find((t) => t.id === edge.typeId);
    if (type && !type.directed && edge.fromId > edge.toId) {
      const swap = edge.fromId;
      edge.fromId = edge.toId;
      edge.toId = swap;
    }
    const key = `${edge.typeId}|${edge.fromId}|${edge.toId}`;
    if (edge.fromId === edge.toId || seen.has(key)) await deleteOne("edges", edge.id);
    else {
      seen.add(key);
      await putOne("edges", edge);
    }
  }
  await audit(actor, "合并节点", `${source.name} → ${target.name}`, "稿件编号已改写并去重");
  emit();
  return ok(target);
}

export async function syncColumnNode(cat: Category, previousName?: string): Promise<void> {
  await ensureDefaultTypes();
  const nodes = await listNodes();
  const now = nowIso();
  const status: NodeStatus = cat.status === "停用" ? "停用" : cat.status === "已归档" ? "已归档" : "启用";
  let node = nodes.find((n) => n.categoryId === cat.id);
  if (!node) {
    node = {
      id: `n-col-${cat.id}`,
      name: cat.name,
      typeId: COLUMN_TYPE_ID,
      aliases: [],
      description: "栏目节点，用于小程序导航，并作为图谱的顶层节点。",
      order: cat.order,
      status,
      mergedInto: "",
      categoryId: cat.id,
      proposedBy: "",
      rejectReason: "",
      createdAt: now,
      updatedAt: now,
    };
  } else {
    if (previousName && previousName !== cat.name && !node.aliases.includes(previousName)) node.aliases = [...node.aliases, previousName];
    node.name = cat.name;
    node.order = cat.order;
    node.status = status;
    node.updatedAt = now;
  }
  await putOne("nodes", node);
}

export function isColumnNode(node: GraphNode): boolean {
  return node.typeId === COLUMN_TYPE_ID || Boolean(node.categoryId);
}

export function directColumnIds(nodeId: string, edges: GraphEdge[], nodes: GraphNode[]): string[] {
  const cols = new Set(nodes.filter((n) => isColumnNode(n)).map((n) => n.id));
  return edges.filter((e) => e.typeId === "rt-belong" && e.fromId === nodeId && cols.has(e.toId)).map((e) => e.toId);
}

export function unassignedNodes(nodes: GraphNode[], edges: GraphEdge[]): GraphNode[] {
  return nodes.filter((n) => !isColumnNode(n) && n.status !== "已合并" && n.status !== "已归档" && n.status !== "已驳回" && directColumnIds(n.id, edges, nodes).length === 0);
}

export async function attachToColumn(actor: Actor, nodeId: string, columnId: string): Promise<Result<GraphEdge>> {
  if (!can(actor.role, "graph.manage")) return fail("forbidden", "只有管理员可以把节点归入栏目");
  const nodes = await listNodes();
  const node = nodes.find((n) => n.id === nodeId);
  const column = nodes.find((n) => n.id === columnId);
  if (!node || !column || !isColumnNode(column)) return fail("column", "请选择栏目");
  if (isColumnNode(node)) return fail("column", "栏目是顶层节点，不再属于另一个栏目");
  if (node.status === "已合并" || node.status === "已归档") return fail("state", "已合并或已归档的节点不能归入栏目");
  const edges = await listEdges();
  const existing = edges.find((e) => e.typeId === "rt-belong" && e.fromId === nodeId && e.toId === columnId);
  if (existing) return ok(existing);
  const row: GraphEdge = { id: uid("e"), fromId: nodeId, typeId: "rt-belong", toId: columnId };
  await putOne("edges", row);
  await audit(actor, "归入栏目", node.name, column.name);
  emit();
  return ok(row);
}

const CONCEPT_GROUPS = [
  ["三伏", "三伏灸", "伏灸"],
  ["肩颈", "颈椎"],
  ["睡眠"],
];

function conceptKey(name: string): string {
  const key = norm(name);
  const group = CONCEPT_GROUPS.find((item) => item.includes(key));
  return group ? group[0] : key;
}

export async function migrateGraph(): Promise<void> {
  await ensureDefaultTypes();
  const done = await getOne<{ id: string; value: boolean }>("meta", "graph-v2");
  if (done?.value) return;
  const existing = await listNodes();
  if (existing.length === 0) {
    await migrateTags();
    await migrateRelations();
    await foldCategoryTree();
    await backfillWorks();
  } else {
    await repairColumnContains();
  }
  await putOne("meta", { id: "graph-v1", value: true });
  await putOne("meta", { id: "graph-v2", value: true });
}

async function migrateTags(): Promise<void> {
  const tags = await getAll<Tag>("tags");
  const nodes = await listNodes();
  const now = nowIso();
  for (const tag of tags) {
    if (nodes.some((n) => n.id === tag.id)) continue;
    const status: NodeStatus = tag.status === "已合并" ? "已合并" : tag.status === "停用" ? "停用" : "启用";
    const row: GraphNode = {
      id: tag.id,
      name: tag.name,
      typeId: "nt-topic",
      aliases: tag.aliases || [],
      description: "由原标签迁入。",
      order: tag.order || 0,
      status,
      mergedInto: tag.mergedInto || "",
      categoryId: "",
      proposedBy: "",
      rejectReason: "",
      createdAt: now,
      updatedAt: now,
    };
    await putOne("nodes", row);
    nodes.push(row);
  }
}

async function migrateRelations(): Promise<void> {
  const rels = await getAll<TagRelation>("relations");
  const map: Record<string, string> = { 上位词: "rt-belong", 相关: "rt-related", 适用于: "rt-mention", 部位: "rt-mention" };
  const edges = await listEdges();
  const undirected = new Set(["rt-related", "rt-synonym"]);
  for (const rel of rels) {
    const typeId = map[rel.type];
    if (!typeId) continue;
    let fromId = rel.fromId;
    let toId = rel.toId;
    if (undirected.has(typeId) && fromId > toId) [fromId, toId] = [toId, fromId];
    if (fromId === toId) continue;
    if (edges.some((e) => e.typeId === typeId && e.fromId === fromId && e.toId === toId)) continue;
    const row: GraphEdge = { id: rel.id || uid("e"), fromId, typeId, toId };
    await putOne("edges", row);
    edges.push(row);
  }
}

async function foldCategoryTree(): Promise<void> {
  const cats = await getAll<Category>("categories");
  const byId = new Map(cats.map((c) => [c.id, c]));
  const nodes = await listNodes();
  const edges = await listEdges();
  const childTo = new Map<string, { rootId: string; nodeId: string }>();
  for (const cat of cats) {
    if (cat.status === "已归档" || cat.parentId) continue;
    await syncColumnNode(cat);
  }
  const refreshed = await listNodes();
  nodes.splice(0, nodes.length, ...refreshed);
  for (const cat of cats) {
    if (!cat.parentId || cat.status === "已归档") continue;
    const root = rootCategory(cat, byId);
    const column = nodes.find((n) => n.categoryId === root.id);
    let node = nodes.find((n) => !isColumnNode(n) && n.status !== "已归档" && namesOf(n).some((name) => conceptKey(name) === conceptKey(cat.name)));
    if (node) {
      const extra = CONCEPT_GROUPS.find((group) => group.includes(norm(cat.name))) || [cat.name];
      for (const alias of extra) {
        if (norm(alias) !== norm(node.name) && !node.aliases.includes(alias)) node.aliases.push(alias);
      }
      if (node.status === "停用" && cat.status === "启用") node.status = "启用";
      node.updatedAt = nowIso();
      await putOne("nodes", node);
    } else if (column) {
      const now = nowIso();
      node = {
        id: `n-from-${cat.id}`,
        name: cat.name,
        typeId: "nt-topic",
        aliases: [],
        description: "由原栏目的子分类迁入，挂在顶层栏目下。",
        order: cat.order,
        status: cat.status === "停用" ? "停用" : "启用",
        mergedInto: "",
        categoryId: "",
        proposedBy: "",
        rejectReason: "",
        createdAt: now,
        updatedAt: now,
      };
      await putOne("nodes", node);
      nodes.push(node);
    }
    if (node && column) {
      const exists = edges.some((e) => e.typeId === "rt-belong" && e.fromId === node!.id && e.toId === column.id);
      if (!exists) {
        const edge: GraphEdge = { id: uid("e"), fromId: node.id, typeId: "rt-belong", toId: column.id };
        await putOne("edges", edge);
        edges.push(edge);
      }
      childTo.set(cat.id, { rootId: root.id, nodeId: node.id });
    }
    cat.status = "已归档";
    cat.parentId = "";
    await putOne("categories", cat);
  }
  if (!childTo.size) return;
  const works = await getAll<Work>("works");
  for (const work of works) {
    let changed = false;
    for (const snap of [work.draft, work.candidate, work.published]) {
      if (!snap) continue;
      const mapped = childTo.get(snap.categoryId);
      if (!mapped) continue;
      const prior = snap.nodeIds?.length ? snap.nodeIds : snap.tagIds || [];
      snap.categoryId = mapped.rootId;
      snap.nodeIds = [...new Set([...prior, mapped.nodeId])];
      snap.tagIds = [...snap.nodeIds];
      changed = true;
    }
    if (changed) await putOne("works", work);
  }
}

function namesOf(node: GraphNode): string[] {
  return [node.name, ...node.aliases];
}

function rootCategory(cat: Category, byId: Map<string, Category>): Category {
  let cur = cat;
  const seen = new Set<string>();
  while (cur.parentId && !seen.has(cur.id)) {
    seen.add(cur.id);
    const parent = byId.get(cur.parentId);
    if (!parent) break;
    cur = parent;
  }
  return cur;
}

async function repairColumnContains(): Promise<void> {
  const nodes = await listNodes();
  const edges = await listEdges();
  const colIds = new Set(nodes.filter((n) => isColumnNode(n)).map((n) => n.id));
  for (const edge of [...edges]) {
    if (edge.typeId !== "rt-contain" || !colIds.has(edge.fromId) || colIds.has(edge.toId)) continue;
    const exists = edges.some((e) => e.typeId === "rt-belong" && e.fromId === edge.toId && e.toId === edge.fromId);
    if (!exists) {
      const row: GraphEdge = { id: uid("e"), fromId: edge.toId, typeId: "rt-belong", toId: edge.fromId };
      await putOne("edges", row);
      edges.push(row);
    }
    await deleteOne("edges", edge.id);
  }
}

async function backfillWorks(): Promise<void> {
  const works = await getAll<Work>("works");
  for (const work of works) {
    let changed = false;
    for (const snap of [work.draft, work.candidate, work.published]) {
      if (!snap) continue;
      if (!snap.nodeIds) snap.nodeIds = [];
      if (snap.nodeIds.length === 0 && snap.tagIds?.length) {
        snap.nodeIds = [...snap.tagIds];
        changed = true;
      }
      if (!snap.tagIds || snap.tagIds.join() !== snap.nodeIds.join()) {
        snap.tagIds = [...snap.nodeIds];
        changed = true;
      }
    }
    if (changed) await putOne("works", work);
  }
}

export function publicNodeWorks(node: GraphNode, works: Work[]): Work[] {
  return works.filter((work) => {
    if (work.publishStatus !== "已公开" || !work.published || work.published.distribution !== "公开目录") return false;
    return linked(work.published, node);
  });
}
