import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Input } from "antd";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { listAuthors, listCategories, listCollections, listGrants, listKeywords, listMaterials, listWorks, publicWorks } from "../domain/api";
import { listEdges, listNodes, listNodeTypes, neighborIds } from "../domain/graph";
import { useDb } from "../domain/useDb";
import { HEALTH_TEXT, MEMBERS, type Author, type GraphEdge, type GraphNode, type Snapshot, type Work } from "../domain/types";
import { formatTime, sanitizeHtml } from "../domain/text";

const READER_KEY = "xiaoai-reader";
const HISTORY_KEY = "xiaoai-search-history";

function useReader() {
  const [reader, setReader] = useState<string>(localStorage.getItem(READER_KEY) || "");
  const login = (phone: string) => { localStorage.setItem(READER_KEY, phone); setReader(phone); };
  const logout = () => { localStorage.removeItem(READER_KEY); setReader(""); };
  return { reader, login, logout, member: MEMBERS.find((m) => m.phone === reader) };
}

function useCatalog() {
  return useDb(async () => {
    const [works, authors, cats, nodes, edges, nodeTypes, materials, cols, grants, keywords] = await Promise.all([
      listWorks(), listAuthors(), listCategories(), listNodes(), listEdges(), listNodeTypes(), listMaterials(), listCollections(), listGrants(), listKeywords(),
    ]);
    return { works, authors, cats, nodes, edges, nodeTypes, materials, cols, grants, keywords };
  });
}

function coverOf(materials: { id: string; dataUrl: string }[], id: string) {
  return materials.find((m) => m.id === id)?.dataUrl || "";
}

function showCount(id: string): number {
  let n = 0;
  for (const ch of id) n = (n * 33 + ch.charCodeAt(0)) % 900;
  return 18 + n;
}

function Icon({ d, size = 22 }: { d: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function IconSearch() {
  return <Icon d="M11 19a8 8 0 1 1 0-16 8 8 0 0 1 0 16zM21 21l-4.3-4.3" />;
}
function IconHome() {
  return <Icon d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" />;
}
function IconCompass() {
  return <Icon d="M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM14.5 9.5l-1 4-4 1 1-4z" />;
}
function IconBell() {
  return <Icon d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2H4.5zM10 19a2 2 0 0 0 4 0" />;
}
function IconUser() {
  return <Icon d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4zM5 20a7 7 0 0 1 14 0" />;
}
function IconHeart({ on }: { on?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 4.6-7 9-7 9z" fill={on ? "#FF2442" : "none"} stroke={on ? "#FF2442" : "currentColor"} strokeWidth="1.7" />
    </svg>
  );
}
function IconStar({ on }: { on?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.5l2.4 5 5.6.8-4 4 1 5.5L12 16.8 6.9 18.8l1-5.5-4-4 5.6-.8z" fill={on ? "#FF2442" : "none"} stroke={on ? "#FF2442" : "currentColor"} strokeWidth="1.6" />
    </svg>
  );
}
function IconChat() {
  return <Icon size={18} d="M5 17.5V7.5A2.5 2.5 0 0 1 7.5 5h9A2.5 2.5 0 0 1 19 7.5v6A2.5 2.5 0 0 1 16.5 16H9z" />;
}
function IconPlay() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" fill="#fff" />
    </svg>
  );
}

const DockCtx = createContext<(info: { id: string } | null) => void>(() => {});
const SkinCtx = createContext<(dark: boolean) => void>(() => {});

function Shell({ children }: { children: ReactNode }) {
  const [dock, setDock] = useState<{ id: string } | null>(null);
  const [dark, setDark] = useState(false);
  const [plus, setPlus] = useState(false);
  return (
    <SkinCtx.Provider value={setDark}>
    <DockCtx.Provider value={setDock}>
      <div className="phone-page">
        <div className={`phone xhs ${dark ? "xhs-dark" : ""}`}>
          <div className="phone-screen">
            <div className="xhs-status"><span>9:41</span><Link to="/admin">后台</Link></div>
            <div className="phone-body">{children}</div>
            {dock && !dark && <DetailDock id={dock.id} />}
            <nav className="xhs-tabbar">
              <NavLink to="/mini" end className={({ isActive }) => isActive ? "on" : ""}><IconHome /><span>首页</span></NavLink>
              <NavLink to="/mini/notes" className={({ isActive }) => isActive ? "on" : ""}><IconCompass /><span>发现</span></NavLink>
              <button type="button" className="xhs-plus" aria-label="更多入口" onClick={() => setPlus(true)}><span>+</span></button>
              <NavLink to="/mini/inbox" className={({ isActive }) => isActive ? "on" : ""}><IconBell /><span>消息</span></NavLink>
              <NavLink to="/mini/me" className={({ isActive }) => isActive ? "on" : ""}><IconUser /><span>我</span></NavLink>
            </nav>
            {plus && (
              <div className="xhs-mask" role="presentation" onClick={() => setPlus(false)}>
                <div className="xhs-sheet" onClick={(e) => e.stopPropagation()}>
                  <Link to="/mini/videos" onClick={() => setPlus(false)}>视频</Link>
                  <Link to="/mini/notes" onClick={() => setPlus(false)}>笔记</Link>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DockCtx.Provider>
    </SkinCtx.Provider>
  );
}

function DetailDock({ id }: { id: string }) {
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const base = showCount(id);
  return (
    <div className="xhs-dock">
      <div className="xhs-dock-input">说点什么...</div>
      <button type="button" onClick={() => setLiked((v) => !v)}><IconHeart on={liked} />{base + (liked ? 1 : 0)}</button>
      <button type="button" onClick={() => setSaved((v) => !v)}><IconStar on={saved} />{saved ? 1 : 0}</button>
      <button type="button"><IconChat />{Math.max(1, base % 17)}</button>
    </div>
  );
}

export function MiniApp() {
  return (
    <Shell>
      <Routes>
        <Route index element={<Home />} />
        <Route path="videos" element={<Videos />} />
        <Route path="notes" element={<Notes />} />
        <Route path="detail/:id" element={<Detail />} />
        <Route path="author/:id" element={<AuthorHome />} />
        <Route path="search" element={<Search />} />
        <Route path="topic/:id" element={<Topic />} />
        <Route path="collection/:id" element={<CollectionWatch />} />
        <Route path="inbox" element={<Placeholder title="消息" text="暂无新消息" />} />
        <Route path="me" element={<Me />} />
        <Route path="activate" element={<Activate />} />
      </Routes>
    </Shell>
  );
}

function Placeholder({ title, text }: { title: string; text: string }) {
  return <div className="xhs-empty"><b>{title}</b><p>{text}</p></div>;
}

function Me() {
  const reader = useReader();
  return (
    <div className="xhs-me">
      <div className="xhs-avatar lg">我</div>
      <h2>{reader.member?.name || "未登录"}</h2>
      <p>这里是阅读账号。合集资格仍在合集页登录。</p>
      <Link to="/mini/collection/col-1">去看合集</Link>
    </div>
  );
}

function BackButton() {
  const nav = useNavigate();
  return <button type="button" className="xhs-backbtn" aria-label="返回" onClick={() => nav(-1)}>‹</button>;
}

function BackRow({ extra }: { extra?: ReactNode }) {
  return (
    <div className="xhs-back">
      <BackButton />
      <span className="xhs-back-gap" />
      {extra}
    </div>
  );
}

function Home() {
  const data = useCatalog();
  const [cat, setCat] = useState("");
  const [top, setTop] = useState<"关注" | "发现" | "附近">("发现");
  if (!data.data) return <p className="xhs-pad">{data.error || "加载中"}</p>;
  const pack = data.data;
  const tops = pack.cats.filter((c) => !c.parentId && c.status === "启用").sort((a, b) => a.order - b.order);
  const works = publicWorks(pack.works).filter((w) => !cat || inColumn(w.published?.categoryId || "", cat, pack.cats));
  return (
    <div className="xhs-home">
      <div className="xhs-top">
        <span />
        <div className="xhs-seg">
          {(["关注", "发现", "附近"] as const).map((name) => (
            <button key={name} type="button" className={top === name ? "on" : ""} onClick={() => setTop(name)}>{name}</button>
          ))}
        </div>
        <Link to="/mini/search" aria-label="搜索"><IconSearch /></Link>
      </div>
      {top === "发现" && (
        <div className="xhs-channels">
          <button type="button" className={cat ? "" : "on"} onClick={() => setCat("")}>全部</button>
          {tops.map((c) => <button key={c.id} type="button" className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>{c.name}</button>)}
        </div>
      )}
      {top !== "发现" && <div className="xhs-empty"><b>{top}</b><p>{top === "关注" ? "还没有关注的作者" : "附近暂无内容 · 杭州"}</p></div>}
      {top === "发现" && <div className="xhs-loc">杭州 · 门店 12</div>}
      {top === "发现" && works.length === 0 && <p className="xhs-pad">该分栏无作品</p>}
      {top === "发现" && <div className="waterfall">{works.map((w) => <FeedCard key={w.id} work={w} materials={pack.materials} authors={pack.authors} />)}</div>}
    </div>
  );
}

function inColumn(categoryId: string, selected: string, cats: { id: string; parentId: string }[]): boolean {
  let cur = cats.find((c) => c.id === categoryId);
  const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) {
    if (cur.id === selected) return true;
    seen.add(cur.id);
    cur = cur.parentId ? cats.find((c) => c.id === cur?.parentId) : undefined;
  }
  return false;
}

function FeedCard({ work, materials, authors }: { work: Work; materials: { id: string; dataUrl: string }[]; authors: { id: string; name: string }[] }) {
  const snap = work.published as Snapshot;
  const name = authors.find((a) => a.id === work.authorId)?.name || "晓艾";
  return (
    <Link className="feed-card" to={`/mini/detail/${work.id}`}>
      <span className="xhs-cover">
        <img src={coverOf(materials, snap.coverId)} alt="" />
        {work.kind === "video" && <i className="xhs-play"><IconPlay /></i>}
      </span>
      <b>{snap.title}</b>
      <span className="xhs-meta">
        <i className="xhs-avatar">{name.slice(0, 1)}</i>
        <em>{name}</em>
        <span className="xhs-like"><IconHeart />{showCount(work.id)}</span>
      </span>
    </Link>
  );
}

function Videos() {
  const data = useCatalog();
  const [playing, setPlaying] = useState("");
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const pack = data.data;
  const rows = publicWorks(pack.works).filter((w) => w.kind === "video");
  return (
    <div className="xhs-videos">
      <BackRow extra={<b>视频</b>} />
      {rows.map((w) => {
        const video = pack.materials.find((m) => m.id === w.published?.videoId);
        const author = pack.authors.find((a) => a.id === w.authorId);
        return (
          <div key={w.id} className="xhs-vcard">
            {playing === w.id && video?.mime.startsWith("video/") ? <video src={video.dataUrl} controls autoPlay /> : <img src={coverOf(pack.materials, w.published?.coverId || "")} alt="" />}
            <div className="xhs-vcard-copy">
              <b>{w.published?.title}</b>
              <div>
                <Button size="small" autoInsertSpace={false} onClick={() => setPlaying(playing === w.id ? "" : w.id)}>{playing === w.id ? "暂停" : "播放"}</Button>
                <Link to={`/mini/author/${w.authorId}`}>{author?.name || "作者"}</Link>
                <Link to={`/mini/detail/${w.id}`}>详情</Link>
              </div>
            </div>
          </div>
        );
      })}
      {rows.length === 0 && <p className="xhs-pad">暂无公开视频</p>}
    </div>
  );
}

function Notes() {
  const data = useCatalog();
  const [tag, setTag] = useState("");
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const topicType = data.data.nodeTypes.find((t) => t.name === "话题")?.id;
  const tags = data.data.nodes.filter((t) => t.status === "启用" && t.typeId === topicType);
  const rows = publicWorks(data.data.works).filter((w) => w.kind === "note" && (!tag || (w.published?.nodeIds || []).includes(tag)));
  return (
    <div>
      <div className="xhs-channels">
        <button type="button" className={tag ? "" : "on"} onClick={() => setTag("")}>全部</button>
        {tags.map((t) => <button key={t.id} type="button" className={tag === t.id ? "on" : ""} onClick={() => setTag(t.id)}>{t.name}</button>)}
      </div>
      <div className="waterfall">
        {rows.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}
      </div>
      {rows.length === 0 && <p className="xhs-pad">没有笔记</p>}
    </div>
  );
}

function Detail() {
  const { id = "" } = useParams();
  const data = useCatalog();
  const setDock = useContext(DockCtx);
  const work = data.data?.works.find((w) => w.id === id);
  const snap = work && work.publishStatus === "已公开" ? work.published : null;
  const visible = Boolean(work && snap && snap.distribution === "公开目录" && work.kind !== "video");
  useEffect(() => {
    setDock(visible && work ? { id: work.id } : null);
    return () => setDock(null);
  }, [visible, work?.id, setDock]);
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  if (!work || !snap) return <div className="xhs-empty"><h3>内容不可用</h3><p>草稿、待审、已撤下、仅合集内或找不到的内容都不展示正文。</p></div>;
  if (snap.distribution !== "公开目录") return <div className="xhs-empty"><h3>内容不可用</h3><p>这篇只在合集内阅读。</p></div>;
  if (work.kind === "video") return <VideoDetail work={work} snap={snap} pack={data.data} />;
  return <NoteDetail work={work} snap={snap} pack={data.data} />;
}

function NoteDetail({ work, snap, pack }: { work: Work; snap: Snapshot; pack: NonNullable<ReturnType<typeof useCatalog>["data"]> }) {
  const author = pack.authors.find((a) => a.id === work.authorId);
  const images = work.kind === "note" && snap.galleryIds.length ? snap.galleryIds : snap.coverId ? [snap.coverId] : [];
  const [idx, setIdx] = useState(0);
  const [follow, setFollow] = useState(false);
  const safeIdx = Math.min(idx, Math.max(images.length - 1, 0));
  const nodes = (snap.nodeIds || []).map((nid) => pack.nodes.find((n) => n.id === nid && n.status === "启用")).filter((n): n is GraphNode => Boolean(n));
  return (
    <div className="xhs-note">
      <div className="xhs-authorbar">
        <BackButton />
        <Link className="xhs-author" to={`/mini/author/${work.authorId}`}><i className="xhs-avatar">{(author?.name || "艾").slice(0, 1)}</i>{author?.name}</Link>
        <button type="button" className={`xhs-follow ${follow ? "on" : ""}`} onClick={() => setFollow((v) => !v)}>{follow ? "已关注" : "关注"}</button>
      </div>
      {images.length > 0 && (
        <button type="button" className="xhs-slide" onClick={() => setIdx((n) => (n + 1) % images.length)}>
          <img src={coverOf(pack.materials, images[safeIdx])} alt="" />
          {images.length > 1 && <span className="xhs-dots">{images.map((_, i) => <i key={i} className={i === safeIdx ? "on" : ""} />)}</span>}
        </button>
      )}
      <div className="xhs-article">
        <h2>{snap.title}</h2>
        <div className="xhs-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(snap.body) }} />
        <div className="xhs-hashes">
          {nodes.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}
        </div>
        {snap.mounts.filter((m) => m.target).map((m) => (
          <div key={m.id} className="xhs-mount">
            {m.type === "合集" ? <Link to="/mini/collection/col-1">{m.type} · {m.target}</Link> : <span>{m.type} · {m.target}</span>}
          </div>
        ))}
        <p className="xhs-sub">{formatTime(work.publishedAt)} · 杭州</p>
        <div className="xhs-health"><b>健康声明</b><div>{HEALTH_TEXT}</div></div>
        <Related works={relatedWorks(work, pack.works, pack.edges)} materials={pack.materials} authors={pack.authors} />
      </div>
    </div>
  );
}

function VideoDetail({ work, snap, pack }: { work: Work; snap: Snapshot; pack: NonNullable<ReturnType<typeof useCatalog>["data"]> }) {
  const setDark = useContext(SkinCtx);
  useEffect(() => {
    setDark(true);
    return () => setDark(false);
  }, [setDark]);
  const author = pack.authors.find((a) => a.id === work.authorId);
  const video = pack.materials.find((m) => m.id === snap.videoId);
  const [liked, setLiked] = useState(false);
  const [saved, setSaved] = useState(false);
  const base = showCount(work.id);
  return (
    <div className="xhs-immersive">
      <BackRow />
      <div className="xhs-stage">
        {video?.mime.startsWith("video/") ? <video src={video.dataUrl} controls poster={coverOf(pack.materials, snap.coverId)} /> : <img src={coverOf(pack.materials, snap.coverId)} alt="" />}
        <div className="xhs-vrail">
          <button type="button" onClick={() => setLiked((v) => !v)}><IconHeart on={liked} /><span>{base + (liked ? 1 : 0)}</span></button>
          <button type="button" onClick={() => setSaved((v) => !v)}><IconStar on={saved} /><span>{saved ? 1 : 0}</span></button>
          <button type="button"><IconChat /><span>{Math.max(1, base % 17)}</span></button>
        </div>
        <div className="xhs-vcaption">
          <Link to={`/mini/author/${work.authorId}`}>@{author?.name}</Link>
          <p>{snap.title}</p>
        </div>
      </div>
      <div className="xhs-after">
        <Related works={relatedWorks(work, pack.works, pack.edges)} materials={pack.materials} authors={pack.authors} />
      </div>
    </div>
  );
}

function Related({ works, materials, authors }: { works: Work[]; materials: { id: string; dataUrl: string }[]; authors: { id: string; name: string }[] }) {
  if (!works.length) return null;
  return (
    <div className="mp-related">
      <b>相关推荐</b>
      <p>根据知识图谱里的相邻节点</p>
      <div className="waterfall">{works.map((w) => <FeedCard key={w.id} work={w} materials={materials} authors={authors} />)}</div>
    </div>
  );
}

function relatedWorks(work: Work, works: Work[], edges: GraphEdge[]): Work[] {
  const mine = new Set(work.published?.nodeIds || []);
  const neigh = new Set<string>();
  mine.forEach((nid) => neighborIds(nid, edges).forEach((n) => { if (!mine.has(n)) neigh.add(n); }));
  const score = (item: Work) => {
    let value = 0;
    (item.published?.nodeIds || []).forEach((nid) => {
      if (neigh.has(nid)) value += 2;
      if (mine.has(nid)) value += 1;
    });
    return value;
  };
  return publicWorks(works)
    .filter((item) => item.id !== work.id && score(item) > 0)
    .sort((a, b) => score(b) - score(a) || b.publishedAt.localeCompare(a.publishedAt))
    .slice(0, 6);
}

function Topic() {
  const { id = "" } = useParams();
  const data = useCatalog();
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const pack = data.data;
  const node = pack.nodes.find((n) => n.id === id);
  if (!node || node.status !== "启用") return <div className="xhs-empty"><h3>内容不可用</h3><p>这个节点未公开，或已经合并、停用。</p></div>;
  const works = publicWorks(pack.works).filter((w) => w.published && ((w.published.nodeIds || []).includes(node.id) || (node.categoryId && w.published.categoryId === node.categoryId)));
  const neighbors = neighborIds(node.id, pack.edges)
    .map((nid) => pack.nodes.find((n) => n.id === nid))
    .filter((n): n is GraphNode => Boolean(n && n.status === "启用"));
  return (
    <div>
      <BackRow />
      <div className="xhs-topic">
        <h2># {node.name}</h2>
        {node.description && <p>{node.description}</p>}
        {node.aliases.length > 0 && <p className="xhs-sub">别名 {node.aliases.join("、")}</p>}
        <p className="xhs-sub">{works.length} 篇笔记</p>
        <div className="xhs-hashes">
          {neighbors.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}
        </div>
      </div>
      {works.length === 0 && <p className="xhs-pad">还没有挂到这里的公开内容。</p>}
      <div className="waterfall">{works.map((w) => <FeedCard key={w.id} work={w} materials={pack.materials} authors={pack.authors} />)}</div>
    </div>
  );
}

function AuthorHome() {
  const { id = "" } = useParams();
  const data = useCatalog();
  const [tab, setTab] = useState<"笔记" | "收藏">("笔记");
  const [follow, setFollow] = useState(false);
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const author = data.data.authors.find((a) => a.id === id);
  if (!author || (author.type === "个人" && author.activation !== "已激活") || author.signatureStatus === "不可用") return <p className="xhs-pad">作者未公开</p>;
  const works = publicWorks(data.data.works).filter((w) => w.authorId === id);
  const likes = works.reduce((sum, w) => sum + showCount(w.id), 0);
  return (
    <div>
      <BackRow />
      <Profile author={author} notes={works.length} likes={likes} follow={follow} onFollow={() => setFollow((v) => !v)} />
      <div className="xhs-tabs">
        <button type="button" className={tab === "笔记" ? "on" : ""} onClick={() => setTab("笔记")}>笔记</button>
        <button type="button" className={tab === "收藏" ? "on" : ""} onClick={() => setTab("收藏")}>收藏</button>
      </div>
      {tab === "收藏" && <p className="xhs-pad">还没有收藏</p>}
      {tab === "笔记" && works.length === 0 && <p className="xhs-pad">暂无作品</p>}
      {tab === "笔记" && <div className="waterfall">{works.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}</div>}
    </div>
  );
}

function Profile({ author, notes, likes, follow, onFollow }: { author: Author; notes: number; likes: number; follow: boolean; onFollow: () => void }) {
  return (
    <div className="xhs-profile">
      <div className="xhs-profile-row">
        <i className="xhs-avatar lg">{author.name.slice(0, 1)}</i>
        <div>
          <h2>{author.name}</h2>
          {author.certification === "已认证" && <span className="xhs-badge">{author.title || "已认证"}</span>}
        </div>
      </div>
      <p>{author.bio}</p>
      <div className="xhs-stats">
        <span><b>{notes}</b>笔记</span>
        <span><b>0</b>关注</span>
        <span><b>0</b>粉丝</span>
        <span><b>{likes}</b>获赞</span>
      </div>
      <button type="button" className={`xhs-follow block ${follow ? "on" : ""}`} onClick={onFollow}>{follow ? "已关注" : "关注"}</button>
    </div>
  );
}

function Search() {
  const data = useCatalog();
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [composing, setComposing] = useState(false);
  const [tab, setTab] = useState<"全部" | "笔记" | "视频" | "用户">("全部");
  const [history, setHistory] = useState<string[]>(() => JSON.parse(localStorage.getItem(HISTORY_KEY) || "[]"));
  const keywords = (data.data?.keywords || []).filter((k) => k.enabled).sort((a, b) => a.order - b.order);
  const activeQuery = Boolean(submitted && q.trim() === submitted);
  const suggest = q.trim() && !composing && !activeQuery ? keywords.filter((k) => k.word.includes(q.trim())) : [];
  function commit(word: string) {
    const text = word.trim();
    if (!text) return;
    setSubmitted(text);
    setQ(text);
    const next = [text, ...history.filter((item) => item !== text)].slice(0, 6);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }
  const matchedNodes = useMemo(() => {
    if (!submitted || !data.data) return [];
    return data.data.nodes.filter((n) => n.status === "启用" && (n.name.includes(submitted) || n.aliases.some((a) => a.includes(submitted))));
  }, [submitted, data.data]);
  const results = useMemo(() => {
    if (!submitted || !data.data) return [];
    const nodeIds = new Set(matchedNodes.map((n) => n.id));
    return publicWorks(data.data.works).filter((w) => {
      const snap = w.published!;
      const names = (data.data?.nodes || []).filter((t) => (snap.nodeIds || []).includes(t.id)).map((t) => [t.name, ...t.aliases].join(" ")).join(" ");
      const cat = data.data?.cats.find((c) => c.id === snap.categoryId)?.name || "";
      const author = data.data?.authors.find((a) => a.id === w.authorId)?.name || "";
      const hitNode = (snap.nodeIds || []).some((nid) => nodeIds.has(nid));
      return hitNode || [snap.title, snap.summary, author, cat, names].join("\n").includes(submitted);
    });
  }, [submitted, data.data, matchedNodes]);
  const shown = tab === "视频" ? results.filter((w) => w.kind === "video") : tab === "笔记" ? results.filter((w) => w.kind !== "video") : results;
  const users = (data.data?.authors || []).filter((a) => submitted && a.name.includes(submitted) && (a.type === "企业" || a.activation === "已激活") && a.signatureStatus !== "不可用");
  return (
    <div className="xhs-search">
      <div className="xhs-searchbar">
        <BackRow />
        <Input
          value={q}
          placeholder="搜索笔记、用户"
          onChange={(e) => setQ(e.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => { setComposing(false); setQ((e.target as HTMLInputElement).value); }}
          onPressEnter={() => commit(q)}
        />
      </div>
      {!q.trim() && (
        <div className="xhs-block">
          <div className="xhs-block-h">历史记录 {history.length > 0 && <button type="button" onClick={() => { setHistory([]); localStorage.removeItem(HISTORY_KEY); }}>清除</button>}</div>
          {history.length === 0 && <p className="xhs-sub">还没有最近搜索</p>}
          <div className="xhs-pills">{history.map((item) => <button key={item} type="button" onClick={() => commit(item)}>{item}</button>)}</div>
          <div className="xhs-block-h">猜你想搜</div>
          <div className="xhs-pills">{keywords.map((k) => <button key={k.id} type="button" onClick={() => commit(k.word)}>{k.word}</button>)}</div>
        </div>
      )}
      {suggest.length > 0 && <div className="xhs-suggest">{suggest.map((k) => <button key={k.id} type="button" onClick={() => commit(k.word)}>{k.word}</button>)}</div>}
      {activeQuery && (
        <div className="xhs-tabs">
          {(["全部", "笔记", "视频", "用户"] as const).map((name) => <button key={name} type="button" className={tab === name ? "on" : ""} onClick={() => setTab(name)}>{name}</button>)}
        </div>
      )}
      {activeQuery && tab !== "用户" && matchedNodes.length > 0 && (
        <div className="xhs-hashes">{matchedNodes.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}</div>
      )}
      {activeQuery && tab === "用户" && users.length === 0 && <p className="xhs-pad">没有匹配的用户</p>}
      {activeQuery && tab === "用户" && users.map((a) => (
        <Link key={a.id} className="xhs-user" to={`/mini/author/${a.id}`}><i className="xhs-avatar">{a.name.slice(0, 1)}</i>{a.name}</Link>
      ))}
      {activeQuery && tab !== "用户" && shown.length === 0 && matchedNodes.length === 0 && <p className="xhs-pad">无匹配，可换个词。</p>}
      {activeQuery && tab !== "用户" && data.data && <div className="waterfall">{shown.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}</div>}
    </div>
  );
}

function CollectionWatch() {
  const { id = "" } = useParams();
  const data = useCatalog();
  const reader = useReader();
  const [done, setDone] = useState<string[]>(() => JSON.parse(localStorage.getItem(`xiaoai-progress-${id}`) || "[]"));
  useEffect(() => { setDone(JSON.parse(localStorage.getItem(`xiaoai-progress-${id}`) || "[]")); }, [id]);
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const col = data.data.cols.find((c) => c.id === id);
  if (!col || col.status !== "已发布") return <div className="xhs-empty"><h3>合集不可用</h3><p>未发布、已撤回或不存在。</p></div>;
  const grant = data.data.grants.find((g) => g.collectionId === id && g.memberPhone === reader.reader && g.status === "已开通");
  const items = col.itemIds.map((itemId) => data.data!.works.find((w) => w.id === itemId)).filter(Boolean) as Work[];
  const nextIndex = items.findIndex((item) => !done.includes(item.id));
  return (
    <div className="xhs-col">
      <BackRow />
      <div className="xhs-profile">
        <h2>{col.title}</h2>
        <p>{col.intro}</p>
      </div>
      {!reader.reader && <div className="xhs-pad"><p>请先登录。登录前的点击不算完成。</p><div className="xhs-pills">{MEMBERS.map((m) => <Button key={m.phone} size="small" autoInsertSpace={false} onClick={() => reader.login(m.phone)}>{m.name}</Button>)}</div></div>}
      {reader.reader && !grant && <p className="xhs-pad">尚未开通。资格不能从挂载继承。当前会员 {reader.member?.name} <Button size="small" autoInsertSpace={false} onClick={reader.logout}>退出</Button></p>}
      {grant && <div className="xhs-pad">
        <p>已开通 · {reader.member?.name} <Button size="small" autoInsertSpace={false} onClick={reader.logout}>退出</Button></p>
        {items.map((item, index) => {
          const unlocked = index <= done.length && item.publishStatus === "已公开";
          const finished = done.includes(item.id);
          return (
            <div key={item.id} className="xhs-col-item">
              <div>
                <b>{item.published?.title || item.draft.title}</b>
                <div className="xhs-sub">{item.publishStatus !== "已公开" ? "暂不可用" : finished ? "已完成" : unlocked ? "可开始" : "先完成上一项"}</div>
              </div>
              {index === nextIndex && item.publishStatus === "已公开" && <Button size="small" autoInsertSpace={false} onClick={() => {
                const next = [...done, item.id];
                setDone(next);
                localStorage.setItem(`xiaoai-progress-${id}`, JSON.stringify(next));
              }}>确认读完</Button>}
            </div>
          );
        })}
      </div>}
    </div>
  );
}

function Activate() {
  return (
    <div className="xhs-empty">
      <b>一期不开放</b>
      <p>个人创作者激活与用户投稿默认关闭。未启用时没有投稿入口。</p>
    </div>
  );
}
