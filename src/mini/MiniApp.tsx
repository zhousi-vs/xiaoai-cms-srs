import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, Input } from "antd";
import { Link, NavLink, Route, Routes, useNavigate, useParams } from "react-router-dom";
import { listAuthors, listCategories, listCollections, listGrants, listKeywords, listMaterials, listWorks, publicWorks } from "../domain/api";
import { listEdges, listNodes, listNodeTypes, neighborIds } from "../domain/graph";
import { useDb } from "../domain/useDb";
import { HEALTH_TEXT, MEMBERS, type Author, type GraphEdge, type GraphNode, type Snapshot, type Work } from "../domain/types";
import { sanitizeHtml } from "../domain/text";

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
function IconVideo() {
  return <Icon d="M4 7.5A2.5 2.5 0 0 1 6.5 5h7A2.5 2.5 0 0 1 16 7.5v9A2.5 2.5 0 0 1 13.5 19h-7A2.5 2.5 0 0 1 4 16.5zM16 10l4-2v8l-4-2z" />;
}
function IconNote() {
  return <Icon d="M7 3.5h7l5 5V20a1.5 1.5 0 0 1-1.5 1.5h-10.5A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5zM14 3.5V9h5.5" />;
}
function IconPlay() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 5.5v13l11-6.5z" fill="#fff" />
    </svg>
  );
}

const SkinCtx = createContext<(dark: boolean) => void>(() => {});

function Shell({ children }: { children: ReactNode }) {
  const [dark, setDark] = useState(false);
  return (
    <SkinCtx.Provider value={setDark}>
      <div className="phone-page">
        <div className={`phone xhs ${dark ? "xhs-dark" : ""}`}>
          <div className="phone-screen">
            <div className="xhs-status"><span>9:41</span><Link to="/admin">返回后台</Link></div>
            <div className="phone-body">{children}</div>
            <nav className="xhs-tabbar">
              <NavLink to="/mini" end className={({ isActive }) => isActive ? "on" : ""}><IconHome /><span>首页</span></NavLink>
              <NavLink to="/mini/videos" className={({ isActive }) => isActive ? "on" : ""}><IconVideo /><span>视频</span></NavLink>
              <NavLink to="/mini/notes" className={({ isActive }) => isActive ? "on" : ""}><IconNote /><span>笔记</span></NavLink>
            </nav>
          </div>
        </div>
      </div>
    </SkinCtx.Provider>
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
        <Route path="activate" element={<Activate />} />
      </Routes>
    </Shell>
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
  if (!data.data) return <p className="xhs-pad">{data.error || "加载中"}</p>;
  const pack = data.data;
  const tops = pack.cats.filter((c) => !c.parentId && c.status === "启用").sort((a, b) => a.order - b.order);
  const works = publicWorks(pack.works).filter((w) => !cat || inColumn(w.published?.categoryId || "", cat, pack.cats));
  return (
    <div>
      <Link className="mp-search" to="/mini/search"><IconSearch />搜索养生内容</Link>
      <div className="xhs-channels">
        <button type="button" className={cat ? "" : "on"} onClick={() => setCat("")}>全部</button>
        {tops.map((c) => <button key={c.id} type="button" className={cat === c.id ? "on" : ""} onClick={() => setCat(c.id)}>{c.name}</button>)}
      </div>
      <div className="xhs-loc">杭州 · 门店 12</div>
      {works.length === 0 && <p className="xhs-pad">该分栏无作品</p>}
      <div className="waterfall">
        {works.map((w) => <FeedCard key={w.id} work={w} materials={pack.materials} authors={pack.authors} />)}
      </div>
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
  const name = authors.find((a) => a.id === work.authorId)?.name || "";
  return (
    <Link className="feed-card" to={`/mini/detail/${work.id}`}>
      <span className="xhs-cover">
        <img src={coverOf(materials, snap.coverId)} alt="" />
        {work.kind === "video" && <i className="xhs-play"><IconPlay /></i>}
      </span>
      <b>{snap.title}</b>
      <span className="xhs-meta">
        <i className="xhs-avatar">{(name || "艾").slice(0, 1)}</i>
        <em>{name}</em>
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
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const pack = data.data;
  const work = pack.works.find((w) => w.id === id);
  const snap = work && work.publishStatus === "已公开" ? work.published : null;
  if (!work || !snap) return <div className="xhs-empty"><h3>内容不可用</h3><p>草稿、待审、已撤下、仅合集内或找不到的内容都不展示正文。</p></div>;
  if (snap.distribution !== "公开目录") return <div className="xhs-empty"><h3>内容不可用</h3><p>这篇只在合集内阅读。</p></div>;
  if (work.kind === "video") return <VideoDetail work={work} snap={snap} pack={pack} />;
  return <NoteDetail work={work} snap={snap} pack={pack} />;
}

function NoteDetail({ work, snap, pack }: { work: Work; snap: Snapshot; pack: NonNullable<ReturnType<typeof useCatalog>["data"]> }) {
  const author = pack.authors.find((a) => a.id === work.authorId);
  const nodes = (snap.nodeIds || []).map((nid) => pack.nodes.find((n) => n.id === nid && n.status === "启用")).filter((n): n is GraphNode => Boolean(n));
  const kind = work.kind === "article" ? "图文" : "笔记";
  return (
    <div className="xhs-note">
      <div className="xhs-authorbar">
        <BackButton />
        <Link className="xhs-author" to={`/mini/author/${work.authorId}`}><i className="xhs-avatar">{(author?.name || "艾").slice(0, 1)}</i>{author?.name}</Link>
        {author?.certification === "已认证" && <span className="xhs-badge">{author.title || "已认证"}</span>}
      </div>
      {snap.coverId && <img className="xhs-coverimg" src={coverOf(pack.materials, snap.coverId)} alt="" />}
      {work.kind === "note" && snap.galleryIds.map((gid) => <img key={gid} className="xhs-coverimg" src={coverOf(pack.materials, gid)} alt="" />)}
      <div className="xhs-article">
        <div className="xhs-sub">{kind}</div>
        <h2>{snap.title}</h2>
        <div className="xhs-body" dangerouslySetInnerHTML={{ __html: sanitizeHtml(snap.body) }} />
        {nodes.length > 0 && (
          <div className="xhs-hashes">
            {nodes.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}
          </div>
        )}
        {snap.mounts.filter((m) => m.target).map((m) => (
          <div key={m.id} className="xhs-mount">
            {m.type === "合集" ? <Link to="/mini/collection/col-1">{m.type} · {m.target}</Link> : <span>{m.type} · {m.target}</span>}
          </div>
        ))}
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
  return (
    <div className="xhs-immersive">
      <BackRow />
      <div className="xhs-stage">
        {video?.mime.startsWith("video/") ? <video src={video.dataUrl} controls poster={coverOf(pack.materials, snap.coverId)} /> : <img src={coverOf(pack.materials, snap.coverId)} alt="" />}
        <div className="xhs-vcaption">
          <Link to={`/mini/author/${work.authorId}`}>@{author?.name}</Link>
          <p>{snap.title}</p>
          {!video?.mime.startsWith("video/") && snap.duration && <p>短时播放资源（演示片）· {snap.duration}</p>}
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
  const typeName = pack.nodeTypes.find((t) => t.id === node.typeId)?.name || "";
  const works = publicWorks(pack.works).filter((w) => w.published && ((w.published.nodeIds || []).includes(node.id) || (node.categoryId && w.published.categoryId === node.categoryId)));
  const neighbors = neighborIds(node.id, pack.edges)
    .map((nid) => pack.nodes.find((n) => n.id === nid))
    .filter((n): n is GraphNode => Boolean(n && n.status === "启用"));
  return (
    <div>
      <BackRow />
      <div className="xhs-topic">
        {typeName && <div className="xhs-sub">{typeName}</div>}
        <h2>{node.name}</h2>
        {node.description && <p>{node.description}</p>}
        {node.aliases.length > 0 && <p className="xhs-sub">也叫 {node.aliases.join("、")}</p>}
        {neighbors.length > 0 && (
          <div className="xhs-hashes">
            {neighbors.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}
          </div>
        )}
        <b>公开内容</b>
      </div>
      {works.length === 0 && <p className="xhs-pad">还没有挂到这里的公开内容。</p>}
      <div className="waterfall">{works.map((w) => <FeedCard key={w.id} work={w} materials={pack.materials} authors={pack.authors} />)}</div>
    </div>
  );
}

function AuthorHome() {
  const { id = "" } = useParams();
  const data = useCatalog();
  if (!data.data) return <p className="xhs-pad">加载中</p>;
  const author = data.data.authors.find((a) => a.id === id);
  if (!author || (author.type === "个人" && author.activation !== "已激活") || author.signatureStatus === "不可用") return <p className="xhs-pad">作者未公开</p>;
  const works = publicWorks(data.data.works).filter((w) => w.authorId === id);
  const videos = works.filter((w) => w.kind === "video");
  const others = works.filter((w) => w.kind !== "video");
  return (
    <div>
      <BackRow />
      <Profile author={author} />
      <div className="xhs-section">视频</div>
      {videos.length === 0 && <p className="xhs-pad">暂无作品</p>}
      {videos.length > 0 && <div className="waterfall">{videos.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}</div>}
      <div className="xhs-section">非视频</div>
      {others.length === 0 && <p className="xhs-pad">暂无作品</p>}
      {others.length > 0 && <div className="waterfall">{others.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}</div>}
    </div>
  );
}

function Profile({ author }: { author: Author }) {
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
    </div>
  );
}

function Search() {
  const data = useCatalog();
  const [q, setQ] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [composing, setComposing] = useState(false);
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
  return (
    <div className="xhs-search">
      <div className="xhs-searchbar">
        <BackButton />
        <Input
          value={q}
          placeholder="搜索"
          onChange={(e) => setQ(e.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => { setComposing(false); setQ((e.target as HTMLInputElement).value); }}
          onPressEnter={() => commit(q)}
        />
      </div>
      {!q.trim() && (
        <div className="xhs-block">
          {history.length === 0 && <p className="xhs-sub">还没有最近搜索</p>}
          {history.map((item) => <button key={item} type="button" className="xhs-history" onClick={() => commit(item)}>{item}</button>)}
          {history.length > 0 && <button type="button" className="xhs-clear" onClick={() => { setHistory([]); localStorage.removeItem(HISTORY_KEY); }}>清除历史</button>}
        </div>
      )}
      {suggest.length > 0 && <div className="xhs-suggest">{suggest.map((k) => <button key={k.id} type="button" onClick={() => commit(k.word)}>{k.word}</button>)}</div>}
      {activeQuery && matchedNodes.length > 0 && (
        <div className="xhs-hashes">{matchedNodes.map((n) => <Link key={n.id} to={`/mini/topic/${n.id}`}>#{n.name}</Link>)}</div>
      )}
      {activeQuery && results.length === 0 && matchedNodes.length === 0 && <p className="xhs-pad">无匹配，可换个词。</p>}
      {activeQuery && data.data && <div className="waterfall">{results.map((w) => <FeedCard key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}</div>}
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
