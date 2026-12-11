import { putOne } from "./db";
import { demoGraph } from "./graphSeed";
import { coverSvg, nowIso } from "./text";
import type {
  Application,
  Author,
  Category,
  Collection,
  Grant,
  Material,
  SearchKeyword,
  SensitiveWord,
  Snapshot,
  SourceAccount,
  Work,
} from "./types";

function snap(partial: Partial<Snapshot> & Pick<Snapshot, "title">): Snapshot {
  return {
    title: partial.title,
    summary: partial.summary || "",
    body: partial.body || "",
    coverId: partial.coverId || "",
    galleryIds: partial.galleryIds || [],
    videoId: partial.videoId || "",
    duration: partial.duration || "",
    videoStatus: partial.videoStatus || "",
    distribution: partial.distribution || "公开目录",
    channels: partial.channels || ["小程序"],
    categoryId: partial.categoryId || "",
    tagIds: partial.tagIds || partial.nodeIds || [],
    nodeIds: partial.nodeIds || partial.tagIds || [],
    mounts: partial.mounts || [],
    syncWechat: partial.syncWechat || false,
  };
}

export async function seedAll(): Promise<void> {
  const t = nowIso();
  const materials: Material[] = [
    mat("m-cover-summer", "三伏养阳封面", "图片", "封面", coverSvg("三伏养阳", "#0c7d64", "#8fd0b8")),
    mat("m-cover-wool", "艾绒封面", "图片", "封面", coverSvg("艾绒", "#8a5a2b", "#e6c8a0")),
    mat("m-cover-neck", "肩颈封面", "图片", "封面", coverSvg("肩颈", "#245c78", "#b7d4e6")),
    mat("m-cover-sleep", "睡眠封面", "图片", "封面", coverSvg("睡眠", "#3d5a34", "#d5e4c4")),
    mat("m-cover-spring", "春季封面", "图片", "封面", coverSvg("春季", "#1f6b56", "#d7efe4")),
    mat("m-cover-class", "课堂封面", "图片", "封面", coverSvg("午间养护", "#6b3f55", "#f0d0de")),
    mat("m-note-1", "艾灸角图 1", "图片", "图集", coverSvg("艾灸角", "#143028", "#9dcebb")),
    mat("m-note-2", "艾灰图", "图片", "图集", coverSvg("收灰", "#5c4a32", "#ead7bf")),
    mat("m-note-3", "便携盒图", "图片", "图集", coverSvg("便携", "#3f5148", "#d5e0da")),
    mat("m-video-1", "悬灸手法", "视频", "视频", coverSvg("悬灸", "#0c7d64", "#143028")),
    mat("m-video-2", "隔姜灸", "视频", "视频", coverSvg("隔姜灸", "#8a5a2b", "#5c3a1e")),
    mat("m-video-3", "护理一分钟", "视频", "视频", coverSvg("护理", "#245c78", "#163044")),
    mat("m-col", "七日课封面", "图片", "封面", coverSvg("七日课", "#0c7d64", "#e7f6f1")),
    mat("m-author", "研究院封面", "图片", "封面", coverSvg("晓艾", "#143028", "#3dbea0")),
  ];
  materials.find((m) => m.id === "m-video-2")!.processStatus = "处理中";
  materials.find((m) => m.id === "m-video-2")!.poolStatus = "未入池";

  const categories: Category[] = [
    cat("c-intro", "认识艾灸", "", 0),
    cat("c-method", "手法课堂", "", 1),
    cat("c-tool", "器具选购", "", 2),
    cat("c-season", "时令养生", "", 3),
    cat("c-body", "部位护理", "", 4),
    cat("c-home", "居家场景", "", 5),
    cat("c-food", "食养茶饮", "", 6),
    cat("c-shop", "门店课程", "", 7),
    cat("c-brand", "品牌合作", "", 8, "停用"),
  ];

  const authors: Author[] = [
    author("a-chen", "陈灸和", "AU1002", "个人", "已激活", "—", "可用", "关注手法和器具的基础认识。"),
    author("a-lin", "林知夏", "AU1001", "个人", "已激活", "—", "可用", "记录日常艾灸养护，不提供诊疗建议。"),
    author("a-inst", "晓艾养生研究院", "AU2001", "企业", "—", "已认证", "可用", "晓艾内容合作机构。", "认证养生机构"),
    author("a-bei", "北辰艾堂", "AU2002", "企业", "—", "待核验", "可用", "认证材料核验中。"),
    author("a-zhou", "周缓宁", "AU1003", "个人", "待审批", "—", "不可用", "资料待审批。"),
  ];

  const article = (id: string, code: string, authorId: string, s: Snapshot, extra: Partial<Work>): Work => ({
    id,
    kind: "article",
    code,
    rev: 1,
    authorId,
    owner: authorId === "a-inst" || authorId === "a-bei" ? authors.find((a) => a.id === authorId)!.name : "平台运营",
    draft: s,
    candidate: extra.candidate ?? null,
    published: extra.published ?? null,
    reviewStatus: extra.reviewStatus || "未送审",
    publishStatus: extra.publishStatus || "未公开",
    publishedAt: extra.publishedAt || "",
    submitterId: extra.submitterId || "",
    submitterName: extra.submitterName || "",
    submittedAt: extra.submittedAt || "",
    rejectReason: extra.rejectReason || "",
    withdrawReason: extra.withdrawReason || "",
    wechatStatus: extra.wechatStatus || "",
    safetyFlag: extra.safetyFlag || "",
    safetyHits: extra.safetyHits || [],
    updatedAt: extra.updatedAt || t,
    updatedBy: extra.updatedBy || "系统",
  });

  const body = (paragraphs: string[]) => paragraphs.map((p) => `<p>${p}</p>`).join("");

  const works: Work[] = [
    article(
      "w-a1",
      "XA24081",
      "a-chen",
      snap({
        title: "三伏灸：夏季养阳可以怎么安排",
        summary: "三伏时节如何温和地安排艾灸，只谈日常养护。",
        body: body(["三伏不是越热越要加大剂量。伏灸当天先看作息、出汗和睡眠，再决定灸量和时长。", "养阳只谈日常安排。本文只提供养生参考，不替代诊疗。"]),
        coverId: "m-cover-summer",
        categoryId: "c-season",
        nodeIds: ["n-dog", "n-yang", "n-dose"],
        syncWechat: true,
        mounts: [{ id: "mt-1", type: "合集", target: "居家艾灸七日课" }],
      }),
      { reviewStatus: "已通过", publishStatus: "已公开", publishedAt: "2026-07-12T01:20:00.000Z", wechatStatus: "published 已核实", submitterId: "user-seed", submitterName: "周编辑", submittedAt: "2026-07-11T02:00:00.000Z", published: undefined }
    ),
  ];
  works[0].published = { ...works[0].draft };

  const draftWool = snap({
    title: "艾绒怎么分辨陈年与当年",
    summary: "从颜色、柔韧和气味认识艾绒，不评价疗效。",
    body: body(["陈艾绒颜色更深，当年艾绒纤维更挺。艾条选购时看干燥和洁净即可。"]),
    coverId: "m-cover-wool",
    categoryId: "c-tool",
    nodeIds: ["n-wool", "n-stick", "n-aged"],
  });
  works.push(
    article("w-a2", "XA24082", "a-chen", draftWool, {
      reviewStatus: "待审",
      candidate: draftWool,
      submitterId: "user-editor",
      submitterName: "林知夏",
      submittedAt: "2026-11-18T01:30:00.000Z",
    })
  );

  works.push(
    article(
      "w-a3",
      "XA24083",
      "a-chen",
      snap({
        title: "办公室肩颈的五分钟悬灸",
        summary: "久坐间隙的悬灸节奏，强调距离和通风。",
        body: body(["办公室里做肩颈放松，保持艾条与皮肤的距离。感觉温热就够，不必追求发烫。悬灸时注意通风。"]),
        coverId: "m-cover-neck",
        categoryId: "c-body",
        nodeIds: ["n-neck-relax", "n-xuan", "n-neck"],
      }),
      {}
    )
  );

  const sleep = snap({
    title: "睡前照护足三里",
    summary: "睡前的短时照护，不做疗效承诺。",
    body: body(["睡前半小时，环境安静即可。足三里只作位置参考。若感到不适就停止。"]),
    coverId: "m-cover-sleep",
    categoryId: "c-body",
    nodeIds: ["n-zu", "n-sleep-care", "n-zu-care"],
  });
  works.push(
    article("w-a4", "XA24084", "a-inst", sleep, {
      reviewStatus: "已通过",
      publishStatus: "已撤下",
      published: sleep,
      publishedAt: "2026-05-02T13:10:00.000Z",
      withdrawReason: "表述需要再核对",
      wechatStatus: "withdrawn 已撤回",
      submitterName: "周编辑",
      submitterId: "user-seed",
    })
  );

  const spring = snap({
    title: "春季艾叶泡脚怎么安排时长",
    summary: "水温、时长和谁不适合久泡。",
    body: body(["春季用艾叶泡脚，水温以温热舒适为准。这只是日常习惯，不是治疗手段。"]),
    coverId: "m-cover-spring",
    categoryId: "c-season",
    nodeIds: ["n-spring", "n-leaf", "n-moxa", "n-season-c"],
    syncWechat: true,
  });
  works.push(
    article("w-a5", "XA24085", "a-chen", spring, {
      reviewStatus: "已通过",
      publishStatus: "已公开",
      published: spring,
      publishedAt: "2026-03-18T00:40:00.000Z",
      wechatStatus: "pending 处理中",
      submitterName: "周编辑",
      submitterId: "user-seed",
    })
  );

  const klass = snap({
    title: "企事业午间养护一课",
    summary: "只在合集内阅读的一课。",
    body: body(["这一课只随合集顺序开放，不出现在普通目录。"]),
    coverId: "m-cover-class",
    categoryId: "c-method",
    nodeIds: ["n-xuan", "n-neck"],
    distribution: "仅合集内",
  });
  works.push(
    article("w-a6", "XA24086", "a-chen", klass, {
      reviewStatus: "已通过",
      publishStatus: "已公开",
      published: klass,
      publishedAt: "2026-09-01T04:00:00.000Z",
      submitterName: "周编辑",
      submitterId: "user-seed",
    })
  );

  const note = (id: string, code: string, s: Snapshot, extra: Partial<Work>): Work => ({
    ...article(id, code, "a-chen", s, extra),
    kind: "note",
  });
  const n1 = snap({
    title: "我的居家艾灸角",
    body: body(["靠窗、通风、地面耐热，这是一组居家艾灸角的布置参考。"]),
    coverId: "m-note-1",
    galleryIds: ["m-note-1", "m-note-2"],
    categoryId: "c-home",
    nodeIds: ["n-corner", "n-vent", "n-moxa"],
  });
  works.push(note("w-n1", "XA25001", n1, { reviewStatus: "已通过", publishStatus: "已公开", published: n1, publishedAt: "2026-08-02T03:12:00.000Z", submitterName: "周编辑", submitterId: "user-seed" }));
  const n2 = snap({
    title: "艾灰这样收",
    body: body(["用金属小碟接住艾条的灰，冷却后再倒掉。"]),
    coverId: "m-note-2",
    galleryIds: ["m-note-2", "m-note-1"],
    categoryId: "c-method",
    nodeIds: ["n-ash", "n-stick"],
  });
  works.push(note("w-n2", "XA25002", n2, { reviewStatus: "已通过", publishStatus: "已公开", published: n2, publishedAt: "2026-08-16T07:40:00.000Z", submitterName: "周编辑", submitterId: "user-seed", authorId: "a-lin" }));
  works[works.length - 1].authorId = "a-lin";
  const n3 = snap({
    title: "出差便携艾盒",
    body: body(["出差只带已经熟悉的短艾条和便携艾盒，酒店房间注意通风。"]),
    coverId: "m-note-3",
    galleryIds: ["m-note-3"],
    categoryId: "c-tool",
    nodeIds: ["n-portable", "n-travel", "n-hotel"],
  });
  works.push(note("w-n3", "XA25003", n3, { reviewStatus: "待审", candidate: n3, submitterId: "user-seed", submitterName: "周编辑", submittedAt: "2026-11-20T02:00:00.000Z" }));

  const video = (id: string, code: string, s: Snapshot, extra: Partial<Work>): Work => ({
    ...article(id, code, "a-chen", s, extra),
    kind: "video",
  });
  const v1 = snap({
    title: "悬灸手法慢动作",
    summary: "慢动作看距离和移动，不要模仿发烫。",
    coverId: "m-cover-neck",
    videoId: "m-video-1",
    duration: "06:32",
    videoStatus: "就绪",
    categoryId: "c-method",
    nodeIds: ["n-xuan", "n-moxa", "n-warm"],
  });
  works.push(video("w-v1", "XA26001", v1, { reviewStatus: "已通过", publishStatus: "已公开", published: v1, publishedAt: "2026-06-20T11:05:00.000Z", submitterName: "周编辑", submitterId: "user-seed" }));
  works.push(
    video(
      "w-v2",
      "XA26002",
      snap({
        title: "隔姜灸步骤",
        summary: "处理完成后才能送审。",
        coverId: "m-cover-wool",
        videoId: "m-video-2",
        duration: "",
        videoStatus: "处理中",
        body: body(["隔姜灸要等生姜片和视频都处理完才能送审。"]),
        categoryId: "c-method",
        nodeIds: ["n-ginger-moxa", "n-ginger"],
      }),
      { authorId: "a-lin" }
    )
  );
  works[works.length - 1].authorId = "a-lin";
  const v3 = snap({
    title: "艾灸后的一分钟护理",
    summary: "结束后的普通整理。",
    coverId: "m-cover-summer",
    videoId: "m-video-3",
    duration: "03:18",
    videoStatus: "就绪",
    categoryId: "c-method",
    nodeIds: ["n-moxa", "n-warm", "n-care"],
  });
  works.push(video("w-v3", "XA26003", v3, { reviewStatus: "待审", candidate: v3, authorId: "a-bei", submitterId: "user-seed", submitterName: "周编辑", submittedAt: "2026-11-21T06:00:00.000Z" }));
  works[works.length - 1].authorId = "a-bei";
  works[works.length - 1].owner = "北辰艾堂";

  const collection: Collection = {
    id: "col-1",
    code: "HJ24018",
    title: "居家艾灸七日课",
    authorId: "a-chen",
    intro: "按顺序认识器具、距离和收尾。不含视频条目。",
    coverId: "m-col",
    status: "已发布",
    itemIds: ["w-a6", "w-n1"],
    publishedAt: "2026-09-01T04:10:00.000Z",
    rev: 1,
    updatedAt: t,
  };
  const collectionDraft: Collection = {
    id: "col-2",
    code: "HJ24019",
    title: "认识艾条",
    authorId: "a-lin",
    intro: "尚未发布的草稿目录。",
    coverId: "",
    status: "草稿",
    itemIds: [],
    publishedAt: "",
    rev: 1,
    updatedAt: t,
  };

  const grants: Grant[] = [
    {
      id: "g-1",
      collectionId: "col-1",
      memberName: "林小满",
      memberPhone: "13800002610",
      status: "已开通",
      grantedBy: "林知夏",
      grantedAt: "2026-09-01T04:16:00.000Z",
      revokedBy: "",
      revokedAt: "",
    },
  ];

  const applications: Application[] = [
    { id: "ap-1", userMask: "186****4412", name: "周缓宁", source: "本人", status: "待审批", signed: "已签署《创作者条款》V1", submittedAt: "2026-11-28T06:20:00.000Z", reason: "" },
    { id: "ap-2", userMask: "137****2208", name: "清和", source: "本人", status: "需补正", signed: "条款版本已更新，须重签", submittedAt: "2026-11-03T01:05:00.000Z", reason: "公开简介过短" },
  ];

  const sources: SourceAccount[] = [
    { id: "s-1", platform: "示例图文平台", account: "xiaoai-origin", verifyStatus: "已核验", authStatus: "部分作品已授权", until: "2027-12-31" },
    { id: "s-2", platform: "示例短视频平台", account: "moxa-lab", verifyStatus: "已核验", authStatus: "未授权", until: "" },
  ];

  const words: SensitiveWord[] = [
    { id: "wd-1", word: "包治百病", level: "block", enabled: true },
    { id: "wd-2", word: "根治", level: "block", enabled: true },
    { id: "wd-3", word: "处方", level: "review", enabled: true },
    { id: "wd-4", word: "疗效", level: "review", enabled: true },
  ];

  const keywords: SearchKeyword[] = ["三伏灸", "艾条", "肩颈", "睡眠", "足三里", "养阳", "艾绒", "悬灸"].map((word, order) => ({
    id: `kw-${order}`,
    word,
    channel: "小程序",
    enabled: true,
    order,
  }));

  const puts: Promise<void>[] = [];
  const graph = demoGraph();
  materials.forEach((item) => puts.push(putOne("materials", item)));
  categories.forEach((item) => puts.push(putOne("categories", item)));
  graph.nodeTypes.forEach((item) => puts.push(putOne("nodeTypes", item)));
  graph.relTypes.forEach((item) => puts.push(putOne("relTypes", item)));
  graph.nodes.forEach((item) => puts.push(putOne("nodes", item)));
  graph.edges.forEach((item) => puts.push(putOne("edges", item)));
  authors.forEach((item) => puts.push(putOne("authors", item)));
  works.forEach((item) => puts.push(putOne("works", item)));
  puts.push(putOne("collections", collection), putOne("collections", collectionDraft));
  grants.forEach((item) => puts.push(putOne("grants", item)));
  applications.forEach((item) => puts.push(putOne("applications", item)));
  sources.forEach((item) => puts.push(putOne("sources", item)));
  words.forEach((item) => puts.push(putOne("words", item)));
  keywords.forEach((item) => puts.push(putOne("keywords", item)));
  puts.push(putOne("audits", { id: "audit-seed", at: t, actor: "系统", action: "初始化", target: "演示数据", detail: "写入首批示例内容" }));
  puts.push(putOne("audits", { id: "audit-graph", at: t, actor: "系统", action: "初始化知识图谱", target: "演示图谱", detail: `${graph.nodes.length} 个节点，${graph.edges.length} 条关系` }));
  puts.push(putOne("meta", { id: "seeded", value: true }));
  puts.push(putOne("meta", { id: "graph-v1", value: true }));
  puts.push(putOne("meta", { id: "graph-v2", value: true }));
  await Promise.all(puts);
}

function mat(id: string, title: string, type: Material["type"], folder: string, dataUrl: string): Material {
  return {
    id,
    title,
    library: "平台库",
    folder,
    type,
    source: "备用上传",
    processStatus: "就绪",
    poolStatus: "已入池",
    dataUrl,
    mime: type === "图片" ? "image/svg+xml" : "video/mp4",
    copyright: "平台自制演示素材",
    reuseScope: "站内作品",
    alt: title,
    caption: "",
    failReason: "",
    createdAt: nowIso(),
  };
}

function cat(id: string, name: string, parentId: string, order: number, status: Category["status"] = "启用"): Category {
  return { id, name, parentId, order, status };
}

function author(
  id: string,
  name: string,
  code: string,
  type: Author["type"],
  activation: Author["activation"],
  certification: Author["certification"],
  signatureStatus: Author["signatureStatus"],
  bio: string,
  title = ""
): Author {
  return {
    id,
    name,
    code,
    type,
    owner: type === "企业" ? name : "平台运营",
    source: type === "企业" ? "企业建档" : "后台代办",
    activation,
    certification,
    title,
    bio,
    coverId: id === "a-inst" ? "m-author" : "",
    signatureStatus,
  };
}
