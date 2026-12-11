import { useEffect, useRef, useState } from "react";
import { forceCenter, forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimNode, type Simulation } from "d3-force";

export interface CanvasNode {
  id: string;
  name: string;
  typeName: string;
  color: string;
}

export interface CanvasEdge {
  id: string;
  fromId: string;
  toId: string;
  label: string;
  directed: boolean;
}

interface LiveNode extends SimNode {
  id: string;
  name: string;
  typeName: string;
  color: string;
}

export function GraphCanvas({
  nodes,
  edges,
  focusId,
  onFocus,
}: {
  nodes: CanvasNode[];
  edges: CanvasEdge[];
  focusId: string;
  onFocus: (id: string) => void;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 640, h: 480 });
  const [pan, setPan] = useState({ x: 40, y: 24, k: 1 });
  const [frame, setFrame] = useState(0);
  const live = useRef<LiveNode[]>([]);
  const simRef = useRef<Simulation<LiveNode> | null>(null);
  const panRef = useRef(pan);
  panRef.current = pan;
  const drag = useRef<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const panDrag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const apply = () => setSize({ w: Math.max(280, el.clientWidth), h: Math.max(320, el.clientHeight) });
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const signature = `${nodes.map((n) => n.id).join("|")}::${edges.map((e) => e.id).join("|")}::${size.w}x${size.h}`;

  useEffect(() => {
    const prev = new Map(live.current.map((n) => [n.id, n]));
    const sn: LiveNode[] = nodes.map((n, i) => {
      const old = prev.get(n.id);
      const angle = (i / Math.max(nodes.length, 1)) * Math.PI * 2;
      const ring = 40 + (i % 5) * 28;
      return {
        ...n,
        x: old?.x ?? size.w / 2 + Math.cos(angle) * ring,
        y: old?.y ?? size.h / 2 + Math.sin(angle) * ring,
        vx: old?.vx ?? 0,
        vy: old?.vy ?? 0,
        fx: null,
        fy: null,
      };
    });
    live.current = sn;
    const byId = new Map(sn.map((n) => [n.id, n]));
    const links = edges
      .filter((e) => byId.has(e.fromId) && byId.has(e.toId))
      .map((e) => ({ source: e.fromId, target: e.toId }));
    const sim = forceSimulation(sn)
      .force("link", forceLink<LiveNode>(links).id((d) => d.id).distance(78).strength(0.65))
      .force("charge", forceManyBody().strength(-160))
      .force("center", forceCenter(size.w / 2, size.h / 2))
      .force("x", forceX(size.w / 2).strength(0.07))
      .force("y", forceY(size.h / 2).strength(0.09))
      .force("collide", forceCollide().radius(38));
    sim.stop();
    for (let step = 0; step < 180; step += 1) sim.tick();
    simRef.current = sim;
    if (sn.length) {
      const pad = 64;
      const xs = sn.map((n) => n.x ?? 0);
      const ys = sn.map((n) => n.y ?? 0);
      const minX = Math.min(...xs) - pad;
      const maxX = Math.max(...xs) + pad;
      const minY = Math.min(...ys) - pad;
      const maxY = Math.max(...ys) + 28;
      const k = Math.min(size.w / Math.max(120, maxX - minX), size.h / Math.max(120, maxY - minY), 1.25);
      const cx = (minX + maxX) / 2;
      const cy = (minY + maxY) / 2;
      setPan({ k, x: size.w / 2 - cx * k, y: size.h / 2 - cy * k });
    }
    let raf = 0;
    sim.on("tick", () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        setFrame((n) => n + 1);
      });
    });
    setFrame((n) => n + 1);
    return () => {
      sim.stop();
      if (raf) cancelAnimationFrame(raf);
    };
    // signature captures the inputs that should rebuild the layout
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  function toWorld(clientX: number, clientY: number) {
    const rect = wrapRef.current?.getBoundingClientRect();
    const view = panRef.current;
    if (!rect) return { x: 0, y: 0 };
    return { x: (clientX - rect.left - view.x) / view.k, y: (clientY - rect.top - view.y) / view.k };
  }

  function zoomBy(factor: number) {
    setPan((prev) => {
      const k = Math.min(2.8, Math.max(0.35, prev.k * factor));
      const cx = size.w / 2;
      const cy = size.h / 2;
      const wx = (cx - prev.x) / prev.k;
      const wy = (cy - prev.y) / prev.k;
      return { k, x: cx - wx * k, y: cy - wy * k };
    });
  }

  const focused = new Set<string>();
  if (focusId) {
    focused.add(focusId);
    edges.forEach((e) => {
      if (e.fromId === focusId) focused.add(e.toId);
      if (e.toId === focusId) focused.add(e.fromId);
    });
  }
  const pos = new Map(live.current.map((n) => [n.id, n]));
  void frame;

  return (
    <div className="graph-canvas" ref={wrapRef}>
      <div className="graph-zoom">
        <button type="button" onClick={() => zoomBy(1.15)} aria-label="放大">+</button>
        <button type="button" onClick={() => zoomBy(0.87)} aria-label="缩小">−</button>
        <button type="button" onClick={() => setPan({ x: 40, y: 24, k: 1 })}>复位</button>
      </div>
      {nodes.length === 0 && <div className="graph-empty">没有可显示的节点。换个筛选，或先新建节点。</div>}
      <svg
        width={size.w}
        height={size.h}
        role="img"
        aria-label="知识图谱"
        onWheel={(e) => {
          e.preventDefault();
          const rect = wrapRef.current?.getBoundingClientRect();
          if (!rect) return;
          const factor = e.deltaY < 0 ? 1.08 : 0.92;
          setPan((prev) => {
            const k = Math.min(2.8, Math.max(0.35, prev.k * factor));
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;
            const wx = (mx - prev.x) / prev.k;
            const wy = (my - prev.y) / prev.k;
            return { k, x: mx - wx * k, y: my - wy * k };
          });
        }}
        onPointerDown={(e) => {
          if ((e.target as Element).closest(".g-node")) return;
          (e.currentTarget as Element).setPointerCapture(e.pointerId);
          panDrag.current = { x: e.clientX, y: e.clientY, px: panRef.current.x, py: panRef.current.y };
        }}
        onPointerMove={(e) => {
          if (drag.current) {
            const moved = Math.abs(e.clientX - drag.current.x) + Math.abs(e.clientY - drag.current.y) > 4;
            if (moved) drag.current.moved = true;
            const world = toWorld(e.clientX, e.clientY);
            const n = live.current.find((item) => item.id === drag.current?.id);
            if (n) {
              n.fx = world.x;
              n.fy = world.y;
              n.x = world.x;
              n.y = world.y;
            }
            simRef.current?.alphaTarget(0.25).restart();
            setFrame((v) => v + 1);
          } else if (panDrag.current) {
            const dx = e.clientX - panDrag.current.x;
            const dy = e.clientY - panDrag.current.y;
            setPan((prev) => ({ ...prev, x: panDrag.current!.px + dx, y: panDrag.current!.py + dy }));
          }
        }}
        onPointerUp={() => {
          if (drag.current && !drag.current.moved) onFocus(drag.current.id);
          const n = live.current.find((item) => item.id === drag.current?.id);
          if (n) {
            n.fx = null;
            n.fy = null;
          }
          drag.current = null;
          panDrag.current = null;
          simRef.current?.alphaTarget(0);
        }}
      >
        <g transform={`translate(${pan.x} ${pan.y}) scale(${pan.k})`}>
          {edges.map((edge) => {
            const a = pos.get(edge.fromId);
            const b = pos.get(edge.toId);
            if (!a?.x || !b?.x || a.y == null || b.y == null) return null;
            const dim = focusId && !focused.has(edge.fromId) && !focused.has(edge.toId);
            return (
              <line
                key={edge.id}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke={dim ? "#eadfdf" : "#c9c9c9"}
                strokeWidth={edge.directed ? 1.4 : 1.8}
                markerEnd={edge.directed ? "url(#arrow)" : undefined}
              />
            );
          })}
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
              <path d="M 0 0 L 10 5 L 0 10 z" fill="#b0b0b0" />
            </marker>
          </defs>
          {live.current.map((n) => {
            if (n.x == null || n.y == null) return null;
            const dim = focusId && !focused.has(n.id);
            const active = n.id === focusId;
            const short = n.name.length > 8 ? `${n.name.slice(0, 7)}…` : n.name;
            return (
              <g
                key={n.id}
                className="g-node"
                transform={`translate(${n.x} ${n.y})`}
                opacity={dim ? 0.2 : 1}
                style={{ cursor: "pointer" }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  (e.currentTarget as Element).setPointerCapture(e.pointerId);
                  drag.current = { id: n.id, x: e.clientX, y: e.clientY, moved: false };
                  n.fx = n.x;
                  n.fy = n.y;
                  simRef.current?.alphaTarget(0.25).restart();
                }}
              >
                <title>{`${n.name} · ${n.typeName}`}</title>
                <circle r={active ? 24 : 20} fill={n.color} stroke={active ? "#1f1f1f" : "#fff"} strokeWidth={active ? 3 : 2} />
                <text textAnchor="middle" y={5} fill="#fff" fontSize={11} fontWeight={650} style={{ pointerEvents: "none" }}>{n.typeName.slice(0, 2)}</text>
                <text textAnchor="middle" y={38} fill="#333" fontSize={12} style={{ pointerEvents: "none" }}>{short}</text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
