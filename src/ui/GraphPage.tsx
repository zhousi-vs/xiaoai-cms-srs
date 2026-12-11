import { Alert, App, Button, Form, Input, Modal, Select, Space, Table, Tabs } from "antd";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { actorOf, useAuth } from "../auth";
import { listAudits, listWorks } from "../domain/api";
import {
  approveNode,
  attachToColumn,
  directColumnIds,
  isColumnNode,
  unassignedNodes,
  deleteEdge,
  deleteNode,
  deleteNodeType,
  deleteRelType,
  listEdges,
  listNodeTypes,
  listNodes,
  listRelTypes,
  mergeNodes,
  rejectNode,
  saveEdge,
  saveNode,
  saveNodeType,
  saveRelType,
  setNodeStatus,
  setNodeTypeStatus,
  setRelTypeStatus,
  worksTouching,
} from "../domain/graph";
import { COLUMN_TYPE_ID } from "../domain/graph";
import { useDb } from "../domain/useDb";
import type { GraphEdge, GraphNode, NodeTypeDef, RelTypeDef, Work } from "../domain/types";
import { LoadError, Loading } from "./Guard";
import { GraphCanvas } from "./GraphCanvas";
import { StatusTag, explain } from "./widgets";

const COLORS: Record<string, string> = {
  栏目: "#e24b3b",
  话题: "#d48806",
  人物: "#2f6fde",
  产品或品牌: "#0c7d64",
  地点: "#6b3f55",
  概念: "#245c78",
};

function colorOf(name: string): string {
  return COLORS[name] || "#5c6b7a";
}

function kindPath(work: Work): string {
  if (work.kind === "note") return `/admin/notes/edit/${work.id}`;
  if (work.kind === "video") return `/admin/videos/edit/${work.id}`;
  return `/admin/articles/edit/${work.id}`;
}

export function GraphPage() {
  const { nodeId = "" } = useParams();
  if (nodeId) return <NodeDetail id={nodeId} />;
  return <GraphHome />;
}

function useGraph() {
  return useDb(async () => {
    const [nodes, edges, nodeTypes, relTypes, works, audits] = await Promise.all([
      listNodes(), listEdges(), listNodeTypes(), listRelTypes(), listWorks(), listAudits(),
    ]);
    return { nodes, edges, nodeTypes, relTypes, works, audits };
  });
}

function GraphHome() {
  const { session, allowed } = useAuth();
  const { message, modal } = App.useApp();
  const data = useGraph();
  const [q, setQ] = useState("");
  const [typeId, setTypeId] = useState("");
  const [status, setStatus] = useState("");
  const [focus, setFocus] = useState("");
  const [editing, setEditing] = useState<GraphNode | null | "new">(null);
  if (data.loading) return <Loading />;
  if (data.error || !data.data) return <LoadError text={data.error} onRetry={data.reload} />;
  const { nodes, edges, nodeTypes, relTypes, works } = data.data;
  const typeName = (id: string) => nodeTypes.find((t) => t.id === id)?.name || "—";
  const active = nodes.filter((n) => n.status !== "已合并" && n.status !== "已归档");
  const keyword = q.trim();
  const rows = active.filter((n) => {
    if (typeId && n.typeId !== typeId) return false;
    if (status && n.status !== status) return false;
    if (!keyword) return true;
    return n.name.includes(keyword) || n.aliases.some((a) => a.includes(keyword)) || n.description.includes(keyword);
  });
  const canvas = visibleCanvas(nodes, edges, nodeTypes, relTypes, typeId, keyword);
  const focusNode = nodes.find((n) => n.id === focus);
  const loose = unassignedNodes(nodes, edges);
  const columnName = (id: string) => {
    const ids = directColumnIds(id, edges, nodes);
    if (!ids.length) return "";
    return ids.map((cid) => nodes.find((n) => n.id === cid)?.name || "").filter(Boolean).join("、");
  };
  return (
    <div className="stack-page">
      <div className="page-head">
        <div>
          <h2>知识图谱</h2>
          <p className="muted">栏目是顶层节点。其他节点用「属于」挂到栏目上，例如足三里属于部位护理。</p>
        </div>
        {allowed("graph.manage") && <Button type="primary" onClick={() => setEditing("new")}>新建节点</Button>}
        {!allowed("graph.manage") && allowed("graph.propose") && <Button type="primary" onClick={() => setEditing("new")}>提议节点</Button>}
      </div>
      {loose.length > 0 && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 12 }}
          message={`未归属 ${loose.length} 个`}
          description={<span className="wrap-cell">这些节点还没有「属于」任何栏目。{loose.map((n) => n.name).join("、")}。打开节点后可以归入栏目。</span>}
        />
      )}
      <Tabs
        items={[
          {
            key: "list",
            label: "节点",
            children: (
              <>
                <div className="graph-toolbar">
                  <Input allowClear placeholder="搜索名称、别名或说明" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240, maxWidth: "100%" }} />
                  <Select allowClear placeholder="类型" style={{ width: 140 }} value={typeId || undefined} onChange={(v) => setTypeId(v || "")} options={nodeTypes.map((t) => ({ value: t.id, label: t.name }))} />
                  <Select allowClear placeholder="状态" style={{ width: 120 }} value={status || undefined} onChange={(v) => setStatus(v || "")} options={["启用", "停用", "待审", "已驳回"].map((v) => ({ value: v, label: v }))} />
                </div>
                <Table
                  rowKey="id"
                  dataSource={rows}
                  scroll={{ x: "max-content" }}
                  locale={{ emptyText: keyword || typeId || status ? "没有匹配的节点" : "还没有节点" }}
                  columns={[
                    { title: "名称", render: (_v, row: GraphNode) => <Link to={`/admin/graph/${row.id}`}>{row.name}</Link> },
                    { title: "类型", render: (_v, row: GraphNode) => typeName(row.typeId) },
                    { title: "栏目", render: (_v, row: GraphNode) => isColumnNode(row) ? "顶层" : (columnName(row.id) || <StatusTag value="未归属" />) },
                    { title: "别名", render: (_v, row: GraphNode) => <span className="wrap-cell">{row.aliases.join("、") || "—"}</span> },
                    { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
                    { title: "内容", width: 72, render: (_v, row: GraphNode) => worksTouching(row, works).length },
                    { title: "关系", width: 72, render: (_v, row: GraphNode) => edges.filter((e) => e.fromId === row.id || e.toId === row.id).length },
                  ]}
                />
              </>
            ),
          },
          {
            key: "graph",
            label: "图谱",
            children: (
              <>
                <div className="graph-toolbar">
                  <Input allowClear placeholder="搜索并聚焦相关节点" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: 240, maxWidth: "100%" }} />
                  <Select allowClear placeholder="类型" style={{ width: 140 }} value={typeId || undefined} onChange={(v) => setTypeId(v || "")} options={nodeTypes.filter((t) => t.status === "启用").map((t) => ({ value: t.id, label: t.name }))} />
                  <div className="graph-legend">
                    {nodeTypes.filter((t) => t.status === "启用").map((t) => (
                      <span key={t.id}><i style={{ background: colorOf(t.name) }} />{t.name}</span>
                    ))}
                  </div>
                </div>
                <div className="graph-stage">
                  <GraphCanvas nodes={canvas.nodes} edges={canvas.edges} focusId={focus} onFocus={setFocus} />
                  <aside className="graph-side">
                    {!focusNode && <p className="muted">单击节点聚焦，再打开详情。拖动画布可以平移，滚轮缩放。</p>}
                    {focusNode && (
                      <>
                        <StatusTag value={typeName(focusNode.typeId)} />
                        <h3>{focusNode.name}</h3>
                        <p>{focusNode.description || "没有说明"}</p>
                        {focusNode.aliases.length > 0 && <p className="muted">别名：{focusNode.aliases.join("、")}</p>}
                        <Link to={`/admin/graph/${focusNode.id}`}><Button type="primary">打开详情</Button></Link>
                      </>
                    )}
                  </aside>
                </div>
              </>
            ),
          },
          {
            key: "pending",
            label: `待审 ${nodes.filter((n) => n.status === "待审").length}`,
            children: (
              <Table
                rowKey="id"
                dataSource={nodes.filter((n) => n.status === "待审" || n.status === "已驳回")}
                scroll={{ x: "max-content" }}
                locale={{ emptyText: "没有待审节点" }}
                columns={[
                  { title: "名称", render: (_v, row: GraphNode) => <Link to={`/admin/graph/${row.id}`}>{row.name}</Link> },
                  { title: "类型", render: (_v, row: GraphNode) => typeName(row.typeId) },
                  { title: "提议人", dataIndex: "proposedBy" },
                  { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
                  { title: "说明", render: (_v, row: GraphNode) => <span className="wrap-cell">{row.rejectReason || row.description || "—"}</span> },
                  {
                    title: "操作",
                    render: (_v, row: GraphNode) => row.status === "待审" && allowed("graph.approve") ? (
                      <Space>
                        <a onClick={async () => {
                          if (!session) return;
                          const result = await approveNode(actorOf(session), row.id);
                          message[explain(result, "已批准，可以关联到稿件").type](explain(result, "已批准，可以关联到稿件").text);
                        }}>批准</a>
                        <a onClick={() => {
                          let reason = "";
                          modal.confirm({
                            title: `驳回「${row.name}」`,
                            content: <Input.TextArea placeholder="驳回原因" onChange={(e) => { reason = e.target.value; }} />,
                            onOk: async () => {
                              if (!session) return;
                              const result = await rejectNode(actorOf(session), row.id, reason);
                              if (!result.ok) { message.error(result.message); throw new Error(result.message); }
                              message.success("已驳回");
                            },
                          });
                        }}>驳回</a>
                      </Space>
                    ) : "—",
                  },
                ]}
              />
            ),
          },
          ...(allowed("graph.schema") ? [{
            key: "schema",
            label: "类型",
            children: <SchemaPanel nodeTypes={nodeTypes} relTypes={relTypes} nodes={nodes} edges={edges} />,
          }] : []),
        ]}
      />
      <NodeModal
        open={editing !== null}
        initial={editing && editing !== "new" ? editing : undefined}
        nodeTypes={nodeTypes.filter((t) => t.status === "启用" && t.id !== COLUMN_TYPE_ID)}
        columns={nodes.filter((n) => isColumnNode(n) && n.status === "启用")}
        proposal={!allowed("graph.manage")}
        onClose={() => setEditing(null)}
      />
    </div>
  );
}

function visibleCanvas(nodes: GraphNode[], edges: GraphEdge[], nodeTypes: NodeTypeDef[], relTypes: RelTypeDef[], typeId: string, keyword: string) {
  let pool = nodes.filter((n) => n.status === "启用");
  const narrow = (ids: Set<string>) => {
    const extra = new Set<string>();
    edges.forEach((e) => {
      if (ids.has(e.fromId)) extra.add(e.toId);
      if (ids.has(e.toId)) extra.add(e.fromId);
    });
    return pool.filter((n) => ids.has(n.id) || extra.has(n.id));
  };
  if (typeId) pool = narrow(new Set(pool.filter((n) => n.typeId === typeId).map((n) => n.id)));
  if (keyword) pool = narrow(new Set(pool.filter((n) => n.name.includes(keyword) || n.aliases.some((a) => a.includes(keyword))).map((n) => n.id)));
  const idset = new Set(pool.map((n) => n.id));
  return {
    nodes: pool.map((n) => ({ id: n.id, name: n.name, typeName: nodeTypes.find((t) => t.id === n.typeId)?.name || "", color: colorOf(nodeTypes.find((t) => t.id === n.typeId)?.name || "") })),
    edges: edges.filter((e) => idset.has(e.fromId) && idset.has(e.toId)).map((e) => ({
      id: e.id,
      fromId: e.fromId,
      toId: e.toId,
      label: relTypes.find((t) => t.id === e.typeId)?.name || "",
      directed: relTypes.find((t) => t.id === e.typeId)?.directed !== false,
    })),
  };
}

function NodeModal({ open, initial, nodeTypes, columns, proposal, onClose }: { open: boolean; initial?: GraphNode; nodeTypes: NodeTypeDef[]; columns: GraphNode[]; proposal: boolean; onClose: () => void }) {
  const { session } = useAuth();
  const { message } = App.useApp();
  const [form] = Form.useForm();
  return (
    <Modal
      title={initial ? "编辑节点" : proposal ? "提议节点" : "新建节点"}
      open={open}
      destroyOnHidden
      onCancel={onClose}
      onOk={async () => {
        if (!session) return;
        const values = await form.validateFields();
        const aliases = String(values.aliases || "").split(/[,，、]/).map((s: string) => s.trim()).filter(Boolean);
        const result = await saveNode(actorOf(session), { id: initial?.id, name: values.name, typeId: values.typeId, aliases, description: values.description || "" }, proposal);
        if (result.ok && values.columnId && !proposal) await attachToColumn(actorOf(session), result.data.id, values.columnId);
        const extra = proposal && !initial ? "已提交。批准前不能选用；还没挂到栏目时会记在未归属。" : values.columnId ? "已保存，并属于所选栏目" : "已保存";
        message[explain(result, extra).type](explain(result, extra).text);
        if (result.ok) onClose();
      }}
    >
      <Form form={form} layout="vertical" initialValues={initial ? { ...initial, aliases: initial.aliases.join("、") } : { typeId: nodeTypes[0]?.id }}>
        <Form.Item name="name" label="名称" rules={[{ required: true, message: "必填" }]}><Input maxLength={80} /></Form.Item>
        <Form.Item name="typeId" label="类型" rules={[{ required: true, message: "必选" }]}><Select options={nodeTypes.map((t) => ({ value: t.id, label: t.name }))} /></Form.Item>
        <Form.Item name="aliases" label="别名" extra="用顿号或逗号分开"><Input /></Form.Item>
        <Form.Item name="description" label="说明"><Input.TextArea rows={3} maxLength={500} /></Form.Item>
        {!proposal && <Form.Item name="columnId" label="属于栏目" extra="不选则会进入未归属待办"><Select allowClear showSearch optionFilterProp="label" options={columns.map((c) => ({ value: c.id, label: c.name }))} /></Form.Item>}
      </Form>
    </Modal>
  );
}

function NodeDetail({ id }: { id: string }) {
  const navigate = useNavigate();
  const { session, allowed } = useAuth();
  const { message, modal } = App.useApp();
  const data = useGraph();
  const [editing, setEditing] = useState(false);
  const [mergeOpen, setMergeOpen] = useState(false);
  const [relForm] = Form.useForm();
  const [mergeForm] = Form.useForm();
  const pack = data.data;
  const node = pack?.nodes.find((n) => n.id === id);
  const audits = useMemo(() => (pack?.audits || []).filter((log) => log.target === node?.name || log.detail.includes(node?.name || "___")).slice(0, 8), [pack, node]);
  if (data.loading) return <Loading />;
  if (data.error || !pack) return <LoadError text={data.error} onRetry={data.reload} />;
  if (!node) return <LoadError text="节点不存在" onRetry={data.reload} />;
  const typeName = pack.nodeTypes.find((t) => t.id === node.typeId)?.name || "—";
  const relName = (typeId: string) => pack.relTypes.find((t) => t.id === typeId)?.name || "关系";
  const nameOf = (nid: string) => pack.nodes.find((n) => n.id === nid)?.name || "—";
  const relations = pack.edges.filter((e) => e.fromId === node.id || e.toId === node.id);
  const linked = worksTouching(node, pack.works);
  const canEdit = allowed("graph.manage") || (allowed("graph.propose") && node.status === "待审" && node.proposedBy === session?.name);
  const targets = pack.nodes.filter((n) => n.status === "启用" && n.id !== node.id);
  return (
    <div className="stack-page">
      <div className="page-head">
        <div>
          <Link to="/admin/graph">返回图谱</Link>
          <h2>{node.name}</h2>
          <Space wrap>
            <StatusTag value={typeName} />
            <StatusTag value={node.status} />
            {node.proposedBy && <span className="muted">提议人 {node.proposedBy}</span>}
          </Space>
        </div>
        <Space wrap>
          {canEdit && !node.categoryId && <Button onClick={() => setEditing(true)}>编辑</Button>}
          {allowed("graph.manage") && !node.categoryId && node.status !== "已合并" && (
            <>
              <Button onClick={async () => {
                if (!session || node.status === "待审" || node.status === "已驳回") return;
                const next = node.status === "停用" ? "启用" : "停用";
                const result = await setNodeStatus(actorOf(session), node.id, next);
                message[explain(result, "已更新").type](explain(result, "已更新").text);
              }}>{node.status === "停用" ? "启用" : "停用"}</Button>
              <Button onClick={() => setMergeOpen(true)}>合并</Button>
              <Button danger onClick={async () => {
                if (!session) return;
                const result = await deleteNode(actorOf(session), node.id);
                message[explain(result, "已归档").type](explain(result, "已归档").text);
                if (result.ok) navigate("/admin/graph");
              }}>删除</Button>
            </>
          )}
          {allowed("graph.approve") && node.status === "待审" && (
            <>
              <Button type="primary" onClick={async () => {
                if (!session) return;
                const result = await approveNode(actorOf(session), node.id);
                message[explain(result, "已批准").type](explain(result, "已批准").text);
              }}>批准</Button>
              <Button onClick={() => {
                let reason = "";
                modal.confirm({
                  title: "驳回节点",
                  content: <Input.TextArea placeholder="原因" onChange={(e) => { reason = e.target.value; }} />,
                  onOk: async () => {
                    if (!session) return;
                    const result = await rejectNode(actorOf(session), node.id, reason);
                    if (!result.ok) { message.error(result.message); throw new Error(result.message); }
                  },
                });
              }}>驳回</Button>
            </>
          )}
        </Space>
      </div>
      <div className="detail-grid">
        <section className="panel">
          <h3>说明</h3>
          {!isColumnNode(node) && directColumnIds(node.id, pack.edges, pack.nodes).length === 0 && (
            <Alert type="warning" showIcon style={{ marginBottom: 12 }} message="未归属" description="还没有「属于」任何栏目。选一个栏目后，这条关系会补上。" />
          )}
          {allowed("graph.manage") && !isColumnNode(node) && node.status !== "已合并" && node.status !== "已归档" && (
            <Space wrap style={{ marginBottom: 12 }}>
              <Select
                style={{ minWidth: 160 }}
                placeholder="归入栏目"
                options={pack.nodes.filter((n) => isColumnNode(n) && (n.status === "启用" || n.status === "停用")).map((n) => ({ value: n.id, label: n.name }))}
                onChange={async (columnId) => {
                  if (!session || !columnId) return;
                  const result = await attachToColumn(actorOf(session), node.id, columnId);
                  message[explain(result, "已挂到栏目").type](explain(result, "已挂到栏目").text);
                }}
              />
            </Space>
          )}
          <p>{node.description || "没有说明"}</p>
          <p>别名：{node.aliases.join("、") || "—"}</p>
          {node.rejectReason && <p>驳回原因：{node.rejectReason}</p>}
          {node.mergedInto && <p>已并入 <Link to={`/admin/graph/${node.mergedInto}`}>{nameOf(node.mergedInto)}</Link></p>}
          {node.categoryId && <p className="muted">这是栏目节点，名称和启停请到栏目页修改。</p>}
        </section>
        <section className="panel">
          <h3>关系</h3>
          <Table
            size="small"
            rowKey="id"
            pagination={false}
            dataSource={relations}
            scroll={{ x: "max-content" }}
            locale={{ emptyText: "还没有关系" }}
            columns={[
              { title: "起点", render: (_v, row: GraphEdge) => <Link to={`/admin/graph/${row.fromId}`}>{nameOf(row.fromId)}</Link> },
              { title: "关系", render: (_v, row: GraphEdge) => relName(row.typeId) },
              { title: "终点", render: (_v, row: GraphEdge) => <Link to={`/admin/graph/${row.toId}`}>{nameOf(row.toId)}</Link> },
              { title: "方向", render: (_v, row: GraphEdge) => (pack.relTypes.find((t) => t.id === row.typeId)?.directed ? "有向" : "无向") },
              {
                title: "",
                render: (_v, row: GraphEdge) => allowed("graph.manage") ? <a onClick={async () => {
                  if (!session) return;
                  const result = await deleteEdge(actorOf(session), row.id);
                  message[explain(result, "已删除关系").type](explain(result, "已删除关系").text);
                }}>删除</a> : null,
              },
            ]}
          />
          {allowed("graph.manage") && node.status === "启用" && (
            <Form
              form={relForm}
              layout="vertical"
              className="rel-form"
              onFinish={async (values) => {
                if (!session) return;
                const type = pack.relTypes.find((t) => t.id === values.typeId);
                const fromId = !type?.directed || values.role !== "end" ? node.id : values.otherId;
                const toId = fromId === node.id ? values.otherId : node.id;
                const result = await saveEdge(actorOf(session), fromId, values.typeId, toId);
                message[explain(result, "已添加关系").type](explain(result, "已添加关系").text);
                if (result.ok) relForm.resetFields();
              }}
            >
              <Form.Item name="typeId" label="关系" rules={[{ required: true, message: "必选" }]}>
                <Select options={pack.relTypes.filter((t) => t.status === "启用").map((t) => ({ value: t.id, label: `${t.name}（${t.directed ? "有向" : "无向"}）` }))} />
              </Form.Item>
              <Form.Item name="role" label="当前节点" initialValue="start">
                <Select options={[{ value: "start", label: "作为起点" }, { value: "end", label: "作为终点" }]} />
              </Form.Item>
              <Form.Item name="otherId" label="另一端" rules={[{ required: true, message: "必选" }]}>
                <Select showSearch optionFilterProp="label" options={targets.map((n) => ({ value: n.id, label: n.name }))} />
              </Form.Item>
              <Button htmlType="submit">添加关系</Button>
            </Form>
          )}
        </section>
        <section className="panel">
          <h3>关联内容</h3>
          {linked.length === 0 && <p className="muted">还没有稿件挂到这个节点。</p>}
          {linked.map((work) => (
            <Link key={work.id} className="todo-item" to={kindPath(work)}>
              <span className="wrap-cell">{work.draft.title || work.published?.title || "未命名"}</span>
              <span><StatusTag value={work.kind === "note" ? "笔记" : work.kind === "video" ? "视频" : "文章"} /> <StatusTag value={work.publishStatus} /></span>
            </Link>
          ))}
        </section>
        <section className="panel">
          <h3>变更记录</h3>
          {audits.length === 0 && <p className="muted">还没有相关审计。</p>}
          {audits.map((log) => (
            <div key={log.id} className="todo-item">
              <span className="wrap-cell">{log.action} · {log.actor}<br /><small className="muted">{log.detail}</small></span>
              <span className="muted">{log.at.slice(0, 16).replace("T", " ")}</span>
            </div>
          ))}
          {allowed("audit.view") && <Link to="/admin/audit">查看全部审计</Link>}
        </section>
      </div>
      <NodeModal open={editing} initial={node} nodeTypes={pack.nodeTypes.filter((t) => t.status === "启用" && t.id !== COLUMN_TYPE_ID)} columns={pack.nodes.filter((n) => isColumnNode(n) && n.status === "启用")} proposal={!allowed("graph.manage")} onClose={() => setEditing(false)} />
      <Modal title={`把「${node.name}」合并到`} open={mergeOpen} onCancel={() => setMergeOpen(false)} onOk={async () => {
        if (!session) return;
        const values = await mergeForm.validateFields();
        const result = await mergeNodes(actorOf(session), node.id, values.targetId);
        message[explain(result, "已合并。旧名称会变成别名，稿件引用已改写。").type](explain(result, "已合并。旧名称会变成别名，稿件引用已改写。").text);
        if (result.ok) navigate(`/admin/graph/${values.targetId}`);
      }}>
        <Form form={mergeForm}>
          <Form.Item name="targetId" label="保留的节点" rules={[{ required: true, message: "必选" }]}>
            <Select showSearch optionFilterProp="label" options={pack.nodes.filter((n) => n.id !== node.id && !n.categoryId && n.status !== "已合并" && n.status !== "已归档").map((n) => ({ value: n.id, label: n.name }))} />
          </Form.Item>
        </Form>
      </Modal>
    </div>
  );
}

function SchemaPanel({ nodeTypes, relTypes, nodes, edges }: { nodeTypes: NodeTypeDef[]; relTypes: RelTypeDef[]; nodes: GraphNode[]; edges: GraphEdge[] }) {
  const { session } = useAuth();
  const { message } = App.useApp();
  const [nodeForm] = Form.useForm();
  const [relForm] = Form.useForm();
  return (
    <div className="detail-grid">
      <section className="panel">
        <h3>节点类型</h3>
        <Form form={nodeForm} layout="inline" className="inline-form" onFinish={async (values) => {
          if (!session) return;
          const result = await saveNodeType(actorOf(session), { name: values.name });
          message[explain(result, "已添加类型").type](explain(result, "已添加类型").text);
          if (result.ok) nodeForm.resetFields();
        }}>
          <Form.Item name="name" rules={[{ required: true, message: "必填" }]}><Input placeholder="新类型，例如穴位" maxLength={20} /></Form.Item>
          <Button htmlType="submit">添加</Button>
        </Form>
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={[...nodeTypes].sort((a, b) => a.order - b.order)}
          scroll={{ x: "max-content" }}
          columns={[
            { title: "名称", dataIndex: "name" },
            { title: "内置", render: (_v, row: NodeTypeDef) => row.builtin ? "是" : "否" },
            { title: "节点", render: (_v, row: NodeTypeDef) => nodes.filter((n) => n.typeId === row.id && n.status !== "已归档").length },
            { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
            {
              title: "操作",
              render: (_v, row: NodeTypeDef) => (
                <Space>
                  {row.id !== COLUMN_TYPE_ID && <a onClick={async () => {
                    if (!session) return;
                    const result = await setNodeTypeStatus(actorOf(session), row.id, row.status === "停用" ? "启用" : "停用");
                    message[explain(result, "已更新").type](explain(result, "已更新").text);
                  }}>{row.status === "停用" ? "启用" : "停用"}</a>}
                  {!row.builtin && <a onClick={async () => {
                    if (!session) return;
                    const result = await deleteNodeType(actorOf(session), row.id);
                    message[explain(result, "已删除").type](explain(result, "已删除").text);
                  }}>删除</a>}
                </Space>
              ),
            },
          ]}
        />
      </section>
      <section className="panel">
        <h3>关系类型</h3>
        <Form form={relForm} layout="inline" className="inline-form" onFinish={async (values) => {
          if (!session) return;
          const result = await saveRelType(actorOf(session), { name: values.name, directed: values.directed === "yes" });
          message[explain(result, "已添加关系类型").type](explain(result, "已添加关系类型").text);
          if (result.ok) relForm.resetFields();
        }}>
          <Form.Item name="name" rules={[{ required: true, message: "必填" }]}><Input placeholder="新关系" maxLength={20} /></Form.Item>
          <Form.Item name="directed" initialValue="yes"><Select style={{ width: 100 }} options={[{ value: "yes", label: "有向" }, { value: "no", label: "无向" }]} /></Form.Item>
          <Button htmlType="submit">添加</Button>
        </Form>
        <Table
          size="small"
          rowKey="id"
          pagination={false}
          dataSource={[...relTypes].sort((a, b) => a.order - b.order)}
          scroll={{ x: "max-content" }}
          columns={[
            { title: "名称", dataIndex: "name" },
            { title: "方向", render: (_v, row: RelTypeDef) => row.directed ? "有向" : "无向" },
            { title: "条数", render: (_v, row: RelTypeDef) => edges.filter((e) => e.typeId === row.id).length },
            { title: "状态", dataIndex: "status", render: (v: string) => <StatusTag value={v} /> },
            {
              title: "操作",
              render: (_v, row: RelTypeDef) => !row.builtin ? (
                <Space>
                  <a onClick={async () => {
                    if (!session) return;
                    const result = await setRelTypeStatus(actorOf(session), row.id, row.status === "停用" ? "启用" : "停用");
                    message[explain(result, "已更新").type](explain(result, "已更新").text);
                  }}>{row.status === "停用" ? "启用" : "停用"}</a>
                  <a onClick={async () => {
                    if (!session) return;
                    const result = await deleteRelType(actorOf(session), row.id);
                    message[explain(result, "已删除").type](explain(result, "已删除").text);
                  }}>删除</a>
                </Space>
              ) : "内置",
            },
          ]}
        />
      </section>
    </div>
  );
}
