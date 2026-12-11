import type { ReactNode } from "react";
import { Button, Input } from "antd";
import { useEffect, useMemo, useState } from "react";
import { Link, NavLink, Route, Routes, useParams } from "react-router-dom";
import { listAuthors, listCategories, listCollections, listGrants, listKeywords, listMaterials, listTags, listWorks, publicWorks, categoryPath } from "../domain/api";
import { useDb } from "../domain/useDb";
import { HEALTH_TEXT, MEMBERS, type Snapshot, type Work } from "../domain/types";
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
    const [works, authors, cats, tags, materials, cols, grants, keywords] = await Promise.all([
      listWorks(), listAuthors(), listCategories(), listTags(), listMaterials(), listCollections(), listGrants(), listKeywords(),
    ]);
    return { works, authors, cats, tags, materials, cols, grants, keywords };
  });
}

function coverOf(materials: { id: string; dataUrl: string }[], id: string) {
  return materials.find((m) => m.id === id)?.dataUrl || "";
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="phone-page">
      <div className="phone">
        <div className="phone-screen">
          <div style={{ display: "flex", justifyContent: "space-between", padding: "8px 14px 0", fontSize: 12 }}><span>9:41</span><span>晓艾</span></div>
          <div className="phone-body">{children}</div>
          <nav className="phone-tabs">
            <NavLink to="/mini" end className={({ isActive }) => isActive ? "active" : ""}>首页</NavLink>
            <NavLink to="/mini/videos" className={({ isActive }) => isActive ? "active" : ""}>视频</NavLink>
            <NavLink to="/mini/notes" className={({ isActive }) => isActive ? "active" : ""}>笔记</NavLink>
          </nav>
        </div>
      </div>
    </div>
  );
}

export function MiniApp() {
  return (
    <Shell>
      <div style={{ padding: "4px 12px" }}><Link to="/admin">返回后台</Link></div>
      <Routes>
        <Route index element={<Home />} />
        <Route path="videos" element={<Videos />} />
        <Route path="notes" element={<Notes />} />
        <Route path="detail/:id" element={<Detail />} />
        <Route path="author/:id" element={<AuthorHome />} />
        <Route path="search" element={<Search />} />
        <Route path="collection/:id" element={<CollectionWatch />} />
        <Route path="activate" element={<Activate />} />
      </Routes>
    </Shell>
  );
}

function Home() {
  const data = useCatalog();
  const [cat, setCat] = useState("");
  if (!data.data) return <p style={{ padding: 16 }}>{data.error || "加载中"}</p>;
  const pack = data.data;
  const tops = pack.cats.filter((c) => !c.parentId && c.status === "启用");
  const works = publicWorks(pack.works).filter((w) => !cat || w.published?.categoryId === cat || categoryPath(pack.cats, w.published?.categoryId || "").includes(tops.find((c) => c.id === cat)?.name || "___"));
  return (
    <div>
      <Link to="/mini/search"><div style={{ margin: 12, background: "#fff", borderRadius: 999, padding: "8px 14px", color: "#8aa097" }}>搜索养生内容</div></Link>
      <div style={{ display: "flex", gap: 8, overflow: "auto", padding: "0 12px 8px" }}>
        <Button size="small" type={cat ? "default" : "primary"} onClick={() => setCat("")}>全部</Button>
        {tops.map((c) => <Button key={c.id} size="small" type={cat === c.id ? "primary" : "default"} onClick={() => setCat(c.id)}>{c.name}</Button>)}
      </div>
      <div style={{ padding: "0 14px 8px", color: "#66756e", fontSize: 12 }}>杭州 · 门店 12</div>
      {works.length === 0 && <p style={{ padding: 16 }}>该分栏无作品</p>}
      {works.map((w) => <CardLink key={w.id} work={w} materials={pack.materials} authors={pack.authors} />)}
    </div>
  );
}

function CardLink({ work, materials, authors }: { work: Work; materials: { id: string; dataUrl: string }[]; authors: { id: string; name: string }[] }) {
  const snap = work.published as Snapshot;
  return (
    <Link className="mp-card" to={`/mini/detail/${work.id}`}>
      <img src={coverOf(materials, snap.coverId)} alt="" />
      <div style={{ padding: "8px 8px 8px 0" }}>
        <b>{snap.title}</b>
        <div style={{ color: "#66756e", fontSize: 12 }}>{work.kind === "article" ? "图文" : work.kind === "note" ? "笔记" : "视频"} · {authors.find((a) => a.id === work.authorId)?.name}</div>
      </div>
    </Link>
  );
}

function Videos() {
  const data = useCatalog();
  const [playing, setPlaying] = useState("");
  if (!data.data) return <p style={{ padding: 16 }}>加载中</p>;
  const pack = data.data;
  const rows = publicWorks(pack.works).filter((w) => w.kind === "video");
  return (
    <div>
      {rows.map((w) => {
        const video = pack.materials.find((m) => m.id === w.published?.videoId);
        return (
          <div key={w.id} style={{ margin: 12, background: "#111", color: "#fff", borderRadius: 14, overflow: "hidden" }}>
            {playing === w.id && video?.mime.startsWith("video/") ? <video src={video.dataUrl} controls autoPlay style={{ width: "100%" }} /> : <img src={coverOf(pack.materials, w.published?.coverId || "")} alt="" style={{ width: "100%", height: 180, objectFit: "cover" }} />}
            <div style={{ padding: 12 }}>
              <b>{w.published?.title}</b>
              <div style={{ marginTop: 8 }}>
                <Button size="small" onClick={() => setPlaying(playing === w.id ? "" : w.id)}>{playing === w.id ? "暂停" : "播放"}</Button>
                <Link to={`/mini/author/${w.authorId}`} style={{ color: "#b7e6d8", marginLeft: 8 }}>作者</Link>
                <Link to={`/mini/detail/${w.id}`} style={{ color: "#fff", marginLeft: 8 }}>详情</Link>
              </div>
            </div>
          </div>
        );
      })}
      {rows.length === 0 && <p style={{ padding: 16 }}>暂无公开视频</p>}
    </div>
  );
}

function Notes() {
  const data = useCatalog();
  const [tag, setTag] = useState("");
  if (!data.data) return <p style={{ padding: 16 }}>加载中</p>;
  const tags = data.data.tags.filter((t) => t.status === "启用");
  const rows = publicWorks(data.data.works).filter((w) => w.kind === "note" && (!tag || w.published?.tagIds.includes(tag)));
  return (
    <div>
      <div style={{ display: "flex", gap: 8, overflow: "auto", padding: 12 }}>
        <Button size="small" type={tag ? "default" : "primary"} onClick={() => setTag("")}>全部</Button>
        {tags.map((t) => <Button key={t.id} size="small" type={tag === t.id ? "primary" : "default"} onClick={() => setTag(t.id)}>{t.name}</Button>)}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: 12 }}>
        {rows.map((w) => (
          <Link key={w.id} to={`/mini/detail/${w.id}`} style={{ background: "#fff", borderRadius: 12, overflow: "hidden", color: "inherit", textDecoration: "none" }}>
            <img src={coverOf(data.data!.materials, w.published?.coverId || "")} alt="" style={{ width: "100%", height: 110, objectFit: "cover" }} />
            <div style={{ padding: 8 }}><b>{w.published?.title}</b></div>
          </Link>
        ))}
      </div>
      {rows.length === 0 && <p style={{ padding: 16 }}>没有笔记</p>}
    </div>
  );
}

function Detail() {
  const { id = "" } = useParams();
  const data = useCatalog();
  if (!data.data) return <p style={{ padding: 16 }}>加载中</p>;
  const pack = data.data;
  const work = pack.works.find((w) => w.id === id);
  const snap = work && work.publishStatus === "已公开" ? work.published : null;
  if (!work || !snap) return <div style={{ padding: 24 }}><h3>内容不可用</h3><p>草稿、待审、已撤下、仅合集内或找不到的内容都不展示正文。</p></div>;
  if (snap.distribution !== "公开目录") return <div style={{ padding: 24 }}><h3>内容不可用</h3><p>这篇只在合集内阅读。</p></div>;
  const author = pack.authors.find((a) => a.id === work.authorId);
  const video = pack.materials.find((m) => m.id === snap.videoId);
  return (
    <div style={{ background: "#fff" }}>
      {snap.coverId && <img src={coverOf(pack.materials, snap.coverId)} alt="" style={{ width: "100%", height: 200, objectFit: "cover" }} />}
      <div style={{ padding: 14 }}>
        <div style={{ color: "#66756e", fontSize: 12 }}>{work.kind === "article" ? "图文" : work.kind === "note" ? "笔记" : "视频"}</div>
        <h2>{snap.title}</h2>
        <Link to={`/mini/author/${work.authorId}`}>{author?.name}</Link>
        {author?.certification === "已认证" && <span style={{ marginLeft: 8, color: "#0c7d64" }}>{author.title || "已认证"}</span>}
        {work.kind === "video" && (video?.mime.startsWith("video/") ? <video src={video.dataUrl} controls poster={coverOf(pack.materials, snap.coverId)} style={{ width: "100%", marginTop: 12 }} /> : <p>短时播放资源（演示片）· {snap.duration}</p>)}
        {work.kind === "note" && <div style={{ display: "grid", gap: 8, marginTop: 12 }}>{snap.galleryIds.map((gid) => <img key={gid} src={coverOf(pack.materials, gid)} alt="" style={{ width: "100%", borderRadius: 8 }} />)}</div>}
        <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(snap.body) }} />
        {snap.mounts.filter((m) => m.target).map((m) => (
          <div key={m.id} style={{ border: "1px solid #e6eeea", borderRadius: 10, padding: 10, marginTop: 8 }}>
            {m.type === "合集" ? <Link to="/mini/collection/col-1">{m.type} · {m.target}</Link> : <span>{m.type} · {m.target}</span>}
          </div>
        ))}
        <div style={{ marginTop: 16, background: "#f6f3ea", borderRadius: 10, padding: 10, color: "#6d5b32" }}><b>健康声明</b><div>{HEALTH_TEXT}</div></div>
      </div>
    </div>
  );
}

function AuthorHome() {
  const { id = "" } = useParams();
  const data = useCatalog();
  if (!data.data) return <p style={{ padding: 16 }}>加载中</p>;
  const author = data.data.authors.find((a) => a.id === id);
  if (!author || (author.type === "个人" && author.activation !== "已激活") || author.signatureStatus === "不可用") return <p style={{ padding: 16 }}>作者未公开</p>;
  const works = publicWorks(data.data.works).filter((w) => w.authorId === id);
  const videos = works.filter((w) => w.kind === "video");
  const others = works.filter((w) => w.kind !== "video");
  return (
    <div>
      <div style={{ background: "#143028", color: "#fff", padding: 16 }}>
        <h2 style={{ margin: 0 }}>{author.name}</h2>
        <p>{author.bio}</p>
        {author.certification === "已认证" && <span>{author.title || "已认证"}</span>}
      </div>
      <div style={{ padding: 12 }}>
        <h3>视频</h3>
        {videos.length === 0 && <p>暂无作品</p>}
        {videos.map((w) => <CardLink key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}
        <h3>非视频</h3>
        {others.length === 0 && <p>暂无作品</p>}
        {others.map((w) => <CardLink key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}
      </div>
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
  const suggest = q.trim() && !composing ? keywords.filter((k) => k.word.includes(q.trim())) : [];
  function commit(word: string) {
    const text = word.trim();
    if (!text) return;
    setSubmitted(text);
    setQ(text);
    const next = [text, ...history.filter((item) => item !== text)].slice(0, 6);
    setHistory(next);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  }
  const results = useMemo(() => {
    if (!submitted || !data.data) return [];
    return publicWorks(data.data.works).filter((w) => {
      const snap = w.published!;
      const names = (data.data?.tags || []).filter((t) => snap.tagIds.includes(t.id)).map((t) => [t.name, ...t.aliases].join(" ")).join(" ");
      const cat = categoryPath(data.data?.cats || [], snap.categoryId);
      const author = data.data?.authors.find((a) => a.id === w.authorId)?.name || "";
      return [snap.title, snap.summary, author, cat, names].join("\n").includes(submitted);
    });
  }, [submitted, data.data]);
  return (
    <div>
      <div style={{ margin: 12 }}>
        <Input
          value={q}
          placeholder="搜索"
          onChange={(e) => setQ(e.target.value)}
          onCompositionStart={() => setComposing(true)}
          onCompositionEnd={(e) => { setComposing(false); setQ((e.target as HTMLInputElement).value); }}
          onPressEnter={() => commit(q)}
        />
      </div>
      {!submitted && !q && <div style={{ background: "#fff", margin: 12, borderRadius: 12 }}>
        {history.length === 0 && <div style={{ padding: 12 }}>还没有最近搜索</div>}
        {history.map((item) => <div key={item} style={{ padding: 10, borderBottom: "1px solid #f2f4f3" }} onClick={() => commit(item)}>{item}</div>)}
        {history.length > 0 && <Button type="link" onClick={() => { setHistory([]); localStorage.removeItem(HISTORY_KEY); }}>清除历史</Button>}
      </div>}
      {suggest.length > 0 && <div style={{ background: "#fff", margin: 12, borderRadius: 12 }}>{suggest.map((k) => <div key={k.id} style={{ padding: 10 }} onClick={() => commit(k.word)}>{k.word}</div>)}</div>}
      {submitted && results.length === 0 && <p style={{ padding: 16 }}>无匹配，可换个词。</p>}
      {data.data && results.map((w) => <CardLink key={w.id} work={w} materials={data.data!.materials} authors={data.data!.authors} />)}
    </div>
  );
}

function CollectionWatch() {
  const { id = "" } = useParams();
  const data = useCatalog();
  const reader = useReader();
  const [done, setDone] = useState<string[]>(() => JSON.parse(localStorage.getItem(`xiaoai-progress-${id}`) || "[]"));
  useEffect(() => { setDone(JSON.parse(localStorage.getItem(`xiaoai-progress-${id}`) || "[]")); }, [id]);
  if (!data.data) return <p style={{ padding: 16 }}>加载中</p>;
  const col = data.data.cols.find((c) => c.id === id);
  if (!col || col.status !== "已发布") return <div style={{ padding: 16 }}><h3>合集不可用</h3><p>未发布、已撤回或不存在。</p></div>;
  const grant = data.data.grants.find((g) => g.collectionId === id && g.memberPhone === reader.reader && g.status === "已开通");
  const items = col.itemIds.map((itemId) => data.data!.works.find((w) => w.id === itemId)).filter(Boolean) as Work[];
  const nextIndex = items.findIndex((item) => !done.includes(item.id));
  return (
    <div style={{ padding: 14 }}>
      <h2>{col.title}</h2>
      <p>{col.intro}</p>
      {!reader.reader && <div><p>请先登录。登录前的点击不算完成。</p>{MEMBERS.map((m) => <Button key={m.phone} size="small" style={{ marginRight: 6 }} onClick={() => reader.login(m.phone)}>{m.name}</Button>)}</div>}
      {reader.reader && !grant && <p>尚未开通。资格不能从挂载继承。当前会员 {reader.member?.name} <Button size="small" onClick={reader.logout}>退出</Button></p>}
      {grant && <>
        <p>已开通 · {reader.member?.name} <Button size="small" onClick={reader.logout}>退出</Button></p>
        {items.map((item, index) => {
          const unlocked = index <= done.length && item.publishStatus === "已公开";
          const finished = done.includes(item.id);
          return (
            <div key={item.id} style={{ display: "flex", justifyContent: "space-between", gap: 8, padding: "8px 0", borderBottom: "1px solid #eee" }}>
              <div>
                <b>{item.published?.title || item.draft.title}</b>
                <div style={{ color: "#66756e", fontSize: 12 }}>{item.publishStatus !== "已公开" ? "暂不可用" : finished ? "已完成" : unlocked ? "可开始" : "先完成上一项"}</div>
              </div>
              {index === nextIndex && item.publishStatus === "已公开" && <Button size="small" onClick={() => {
                const next = [...done, item.id];
                setDone(next);
                localStorage.setItem(`xiaoai-progress-${id}`, JSON.stringify(next));
              }}>确认读完</Button>}
            </div>
          );
        })}
      </>}
    </div>
  );
}

function Activate() {
  return (
    <div style={{ margin: 12, padding: 12, background: "#fff6e4", borderRadius: 12 }}>
      <b>一期不开放</b>
      <p>个人创作者激活与用户投稿默认关闭。未启用时没有投稿入口。</p>
    </div>
  );
}

