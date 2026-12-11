/* 晓艾 CMS 原型。菜单、字段、按钮和状态都来自需求规格说明书 Markdown。 */
(function () {
  "use strict";

  const esc = XiaoaiParser.escapeHtml;
  const inline = XiaoaiParser.renderInline;
  const SRS_FILE = "【晓艾】内容管理系统_需求规格说明书_V1.0.1.md";
  const HELP_FILE = "如何通过修改文档更新网站.md";
  const STORE_KEY = "xiaoai-cms-demo-v1";
  const USER = { name: "林知夏" };

  const STATUS_FALLBACK = {
    审核状态: ["未送审", "待审", "已通过", "已退回", "已关闭"],
    站内发布状态: ["未公开", "已公开", "已撤下"],
    发布状态: ["草稿", "已发布", "已撤回"],
    处理状态: ["已收到待核验", "处理中", "就绪", "失败", "已归档"],
    视频处理状态: ["处理中", "就绪", "失败"],
    入池状态: ["未入池", "已入池"],
    公众号状态: ["—", "pending 处理中", "published 已核实", "failed 失败", "withdrawn 已撤回"],
    同步状态: ["pending 处理中", "published 已核实", "failed 失败", "withdrawn 已撤回"],
    状态: ["启用", "停用"],
    激活状态: ["未激活", "待签署", "待审批", "需补正", "已激活", "已暂停"],
    个人激活状态: ["—", "未激活", "待审批", "已激活", "已暂停"],
    企业认证状态: ["—", "待核验", "已认证", "已拒绝"],
    资格状态: ["已开通", "已撤销"],
    内容类型: ["图文", "笔记", "视频"],
    类型: ["图片", "视频", "图文", "笔记"],
    分发范围: ["公开目录", "仅合集内"],
  };

  const state = {
    model: null,
    help: null,
    store: null,
    route: { name: "home", id: "", q: {} },
    filters: {},
    page: {},
    pageSize: 20,
    expanded: {},
    sidebar: false,
    drawer: null,
    modal: null,
    panel: null,
    quick: null,
    demo: sessionStorage.getItem("xiaoai-demo") || "normal",
    role: sessionStorage.getItem("xiaoai-role") || "审核＋发布",
    focus: 0,
    listRows: [],
    listSec: "",
    editPick: {},
    miniQ: "",
    submittedQ: "",
    miniCat: "全部",
    miniTag: "全部",
    elig: "guest",
    playing: "",
  };

  const ICONS = {
    home: '<path d="M4 11.5 12 4l8 7.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-8.5z"/>',
    doc: '<path d="M7 3.5h7l5 5V20a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-16a1 1 0 0 1 1-1z"/><path d="M14 3.5V9h5"/>',
    image: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="m7 15 3-3 2 2 2-2 3 3"/>',
    play: '<circle cx="12" cy="12" r="8"/><path d="m10 9 6 3-6 3z" fill="currentColor" stroke="none"/>',
    check: '<circle cx="12" cy="12" r="8"/><path d="m8.5 12.2 2.3 2.3 4.7-5"/>',
    folder: '<path d="M3.5 7.5V18a1 1 0 0 0 1 1h15a1 1 0 0 0 1-1V9a1 1 0 0 0-1-1h-7l-2-2h-6a1 1 0 0 0-1 1.5z"/>',
    tree: '<path d="M12 4v16M12 8h5M12 12H7M12 16h5"/>',
    tag: '<path d="M3.5 12.5 12 4h7.5v7.5L11 20.5 3.5 12.5z"/><circle cx="16" cy="8" r="1" fill="currentColor" stroke="none"/>',
    layers: '<path d="m12 4 8 4-8 4-8-4 8-4zM4 12l8 4 8-4M4 16l8 4 8-4"/>',
    user: '<circle cx="12" cy="9" r="3"/><path d="M5.5 19c1.4-2.6 3.6-4 6.5-4s5.1 1.4 6.5 4"/>',
    book: '<path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v16H7.5A2.5 2.5 0 0 0 5 21.5z"/><path d="M5 5.5A2.5 2.5 0 0 1 7.5 8H19"/>',
    phone: '<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M11 18h2"/>',
    help: '<circle cx="12" cy="12" r="8"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.2 2.4c-.7.3-1.2.9-1.2 1.6V14"/><path d="M12 17h.01"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  };

  function icon(name) {
    return `<svg class="nav-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">${ICONS[name] || ICONS.grid}</svg>`;
  }
  function iconFor(title) {
    if (/文章/.test(title)) return "doc";
    if (/笔记/.test(title)) return "image";
    if (/视频/.test(title)) return "play";
    if (/审核/.test(title)) return "check";
    if (/素材/.test(title)) return "folder";
    if (/分类/.test(title)) return "tree";
    if (/标签/.test(title)) return "tag";
    if (/合集/.test(title)) return "layers";
    if (/作者|创作/.test(title)) return "user";
    if (/规则/.test(title)) return "book";
    return "grid";
  }
  function leaf() {
    return '<svg viewBox="0 0 32 32" width="22" height="22" aria-hidden="true"><path d="M16 5c1.8 3.6 1.6 6-.2 9.2 3.6-.8 6.4-.6 9.2 1.2-3.4 1-5.4 2.8-6.4 6.6-1.2-3.6-3.2-5.6-6.8-6.6 2.8-1.6 5.4-1.8 8.8-1.2C17.2 11 16.8 8.6 16 5z" fill="#7ddec8"/></svg>';
  }

  function now() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }
  function persist() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state.store));
  }
  function toast(msg) {
    state.toast = msg;
    let el = document.querySelector(".toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = msg;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.remove(), 2800);
  }

  function mainCols(node) {
    return ((node && node.widgets && node.widgets.mainColumns) || []).filter((c) => c !== "操作");
  }
  function isWorkList(n) {
    const cols = (n.widgets && n.widgets.mainColumns) || [];
    return cols.includes("站内发布状态") && cols.some((c) => c.includes("标题")) && !cols.includes("送审人");
  }
  function isReviewList(n) {
    const cols = (n.widgets && n.widgets.mainColumns) || [];
    return cols.includes("送审人") && cols.includes("审核状态");
  }
  function kindOf(node) {
    const t = (node && node.title) || "";
    if (/笔记/.test(t)) return "note";
    if (/视频/.test(t)) return "video";
    if (/文章|图文/.test(t)) return "article";
    return "";
  }
  function kindLabel(row) {
    return { article: "图文", note: "笔记", video: "视频" }[row.meta && row.meta.kind] || (row.meta && row.meta.kind) || "图文";
  }
  function cell(row, name) {
    if (!row || !row.cells) return "";
    const cells = row.cells;
    if (typeof name === "string") {
      if (cells[name] != null && cells[name] !== "") return cells[name];
      const keys = Object.keys(cells);
      const hits = keys.filter((k) => k === name || k.includes(name) || (name.length >= 2 && name.includes(k)));
      hits.sort((a, b) => Math.abs(a.length - name.length) - Math.abs(b.length - name.length));
      return hits.length ? cells[hits[0]] : "";
    }
    const key = Object.keys(cells).find((k) => name.test(k));
    return key ? cells[key] : "";
  }
  function setCell(row, re, val) {
    const key = Object.keys(row.cells).find((k) => (typeof re === "string" ? k === re : re.test(k)));
    if (key) row.cells[key] = val;
    else if (typeof re === "string") row.cells[re] = val;
    else row.cells[re.source] = val;
  }
  function log(row, act) {
    row.log = row.log || [];
    row.log.unshift({ t: now(), act, who: USER.name });
    row.meta = row.meta || {};
    row.meta.rev = (row.meta.rev || 1) + 1;
  }
  function scene(keyword) {
    const n = state.model && state.model.byId["8"];
    if (!n) return "";
    const table = (n.widgets.genericTables || []).find((t) => t.role === "exception");
    if (!table) return "";
    const row = table.rows.find((r) => String(r[0] || "").includes(keyword));
    return row ? row[1] : "";
  }
  function nodeText(n) {
    return JSON.stringify((n && n.blocks) || []);
  }
  function modById(id) {
    if (!state.model) return null;
    for (const m of state.model.modules) {
      if (m.node.number === id || m.children.some((c) => c.number === id)) return m;
    }
    const node = state.model.byId[id];
    return node ? { node, children: node.children || [] } : null;
  }
  function sectionNode(id) {
    return state.model.byId[id] || null;
  }
  function reviewSection() {
    return state.model.order.find(isReviewList) || null;
  }
  function workSections() {
    return state.model.order.filter(isWorkList);
  }
  function allWorks() {
    const out = [];
    workSections().forEach((n) => (state.store.rows[n.number] || []).forEach((r) => out.push(r)));
    return out;
  }
  function isPublic(row) {
    const pub = String(cell(row, /站内发布状态/) || "");
    const scope = String(row.cells["分发范围"] || cell(row, /分发范围/) || "公开目录");
    return pub.includes("已公开") && !scope.includes("仅合集");
  }
  function findRow(sec, id) {
    return ((state.store.rows && state.store.rows[sec]) || []).find((r) => r.id === id) || null;
  }
  function findAny(id) {
    const bags = state.store.rows || {};
    for (const k of Object.keys(bags)) {
      const hit = (bags[k] || []).find((r) => r.id === id);
      if (hit) return { sec: k, row: hit };
    }
    return null;
  }

  function storiesFor(node) {
    const t = node.title || "";
    if (/文章列表/.test(t)) return ARTICLES;
    if (/笔记列表/.test(t)) return NOTES;
    if (/视频列表/.test(t)) return VIDEOS;
    if (/素材列表/.test(t)) return MATERIALS;
    if (/上传与处理/.test(t)) return UPLOADS;
    if (/素材选用|文件夹、换件/.test(t)) return MATERIALS.filter((m) => m.处理状态 === "就绪" && m.入池状态 === "已入池");
    if (/分类树/.test(t)) return CATEGORIES;
    if (/词表/.test(t)) return TAGS;
    if (/标签关系/.test(t)) return RELS;
    if (/合集列表/.test(t)) return COLLECTIONS;
    if (/资格名单/.test(t)) return QUALS;
    if (/作者列表/.test(t)) return AUTHORS;
    if (/激活审批|激活申请/.test(t)) return APPLIES;
    if (/企业作者/.test(t)) return CERTS;
    if (/来源账号|授权搬运/.test(t)) return SOURCES;
    return null;
  }

  const ARTICLES = [
    { 标题: "三伏灸：夏季养阳可以怎么安排", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "时令养生 / 三伏", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-07-12 09:20", 公众号状态: "published 已核实", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "三伏灸、养阳", 摘要: "三伏时节如何温和地安排艾灸，只谈日常养护。", 正文: "三伏不是越热越要加大剂量。先看当天的作息、出汗和睡眠，再决定灸量和时长。\n\n本文只提供养生参考，不替代诊疗。", 同步公众号: "是", _submitter: "周编辑", _kind: "article" },
    { 标题: "艾绒怎么分辨陈年与当年", 署名作者: "林知夏", 归属主体: "平台运营", 当前分类: "艾灸入门 / 器具", 审核状态: "待审", 站内发布状态: "未公开", 公开时间: "—", 公众号状态: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾绒、艾条", 摘要: "从颜色、柔韧和气味认识艾绒，不评价疗效。", 正文: "陈年艾绒颜色更深，当年艾绒纤维更挺。选购时看干燥和洁净即可。", 同步公众号: "否", _submitter: "周编辑", _kind: "article" },
    { 标题: "办公室肩颈的五分钟悬灸", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "部位护理 / 肩颈", 审核状态: "未送审", 站内发布状态: "未公开", 公开时间: "—", 公众号状态: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "肩颈", 摘要: "久坐间隙的悬灸节奏，强调距离和通风。", 正文: "保持艾条与皮肤的距离，感觉温热就够，不必追求发烫。", 同步公众号: "是", _submitter: "", _kind: "article" },
    { 标题: "睡前照护足三里", 署名作者: "晓艾养生研究院", 归属主体: "晓艾养生研究院", 当前分类: "部位护理 / 睡眠", 审核状态: "已通过", 站内发布状态: "已撤下", 公开时间: "2026-05-02 21:10", 公众号状态: "withdrawn 已撤回", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "足三里、睡眠", 摘要: "睡前的短时照护，不做疗效承诺。", 正文: "睡前半小时，环境安静即可。若感到不适就停止。", 同步公众号: "否", _submitter: "周编辑", _kind: "article" },
    { 标题: "春季艾叶泡脚怎么安排时长", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "时令养生 / 春季", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-03-18 08:40", 公众号状态: "pending 处理中", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾叶", 摘要: "水温、时长和谁不适合久泡。", 正文: "水温以温热舒适为准。泡脚只是日常习惯，不是治疗手段。", 同步公众号: "是", _submitter: "周编辑", _kind: "article" },
    { 标题: "艾灸之后如何避风与喝水", 署名作者: "北辰艾堂", 归属主体: "北辰艾堂", 当前分类: "艾灸入门 / 手法", 审核状态: "已退回", 站内发布状态: "未公开", 公开时间: "—", 公众号状态: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾灸", 摘要: "结束后的普通生活建议。", 正文: "结束后稍作休息，补充温水，避开直吹的风口。", 同步公众号: "否", _submitter: "周编辑", _kind: "article" },
    { 标题: "企事业午间养护一课", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "艾灸入门 / 手法", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-09-01 12:00", 公众号状态: "—", 分发范围: "仅合集内", 阅读渠道: "小程序", 标签: "肩颈", 摘要: "只在合集内阅读的一课。", 正文: "这一课只随合集顺序开放，不出现在普通目录。", 同步公众号: "否", _submitter: "周编辑", _kind: "article" },
    { 标题: "艾灸盒的清洁与收纳", 署名作者: "周缓宁", 归属主体: "平台运营", 当前分类: "艾灸入门 / 器具", 审核状态: "待审", 站内发布状态: "未公开", 公开时间: "—", 公众号状态: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "器具", 摘要: "用完如何冷却、清灰和收好。", 正文: "确认完全熄灭后再收纳。不要在密闭抽屉里留下余烬。", 同步公众号: "否", _submitter: "林知夏", _kind: "article" },
  ];
  const NOTES = [
    { 标题: "我的居家艾灸角", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "艾灸入门 / 器具", 图集张数: "8", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-08-02 11:12", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾灸、器具", 正文: "靠窗、通风、地面耐热，这是一组布置参考。", _submitter: "周编辑", _kind: "note" },
    { 标题: "艾灰这样收", 署名作者: "林知夏", 归属主体: "平台运营", 当前分类: "艾灸入门 / 手法", 图集张数: "6", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-08-16 15:40", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾条", 正文: "用金属小碟接灰，冷却后再倒掉。", _submitter: "周编辑", _kind: "note" },
    { 标题: "出差便携艾盒", 署名作者: "陈灸和", 归属主体: "平台运营", 当前分类: "艾灸入门 / 器具", 图集张数: "5", 审核状态: "待审", 站内发布状态: "未公开", 公开时间: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "器具", 正文: "只带已经熟悉的短艾条，酒店注意通风。", _submitter: "周编辑", _kind: "note" },
    { 标题: "三伏贴敷位置示意", 署名作者: "晓艾养生研究院", 归属主体: "晓艾养生研究院", 当前分类: "时令养生 / 三伏", 图集张数: "4", 审核状态: "已通过", 站内发布状态: "未公开", 公开时间: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "三伏灸", 正文: "示意图只标日常保健常提到的位置，不指导用药。", _submitter: "周编辑", _kind: "note" },
  ];
  const VIDEOS = [
    { 标题: "悬灸手法慢动作", 署名作者: "陈灸和", 归属主体: "平台运营", 视频处理状态: "就绪", 时长: "06:32", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-06-20 19:05", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "悬灸", 简介: "慢动作看距离和移动，不要模仿发烫。", _submitter: "周编辑", _kind: "video" },
    { 标题: "隔姜灸步骤", 署名作者: "林知夏", 归属主体: "平台运营", 视频处理状态: "处理中", 时长: "12:04", 审核状态: "未送审", 站内发布状态: "未公开", 公开时间: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾灸", 简介: "处理完成后才能送审。", _submitter: "", _kind: "video" },
    { 标题: "艾灸后的一分钟护理", 署名作者: "北辰艾堂", 归属主体: "北辰艾堂", 视频处理状态: "就绪", 时长: "03:18", 审核状态: "待审", 站内发布状态: "未公开", 公开时间: "—", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "艾灸", 简介: "结束后的普通整理。", _submitter: "周编辑", _kind: "video" },
    { 标题: "坐姿养腰跟练", 署名作者: "陈灸和", 归属主体: "平台运营", 视频处理状态: "就绪", 时长: "08:20", 审核状态: "已通过", 站内发布状态: "已公开", 公开时间: "2026-10-09 07:30", 分发范围: "公开目录", 阅读渠道: "小程序", 标签: "肩颈", 简介: "椅子上的活动，感到不适就停。", _submitter: "周编辑", _kind: "video" },
  ];
  const MATERIALS = [
    { 库内标题: "三伏艾条封面", 库: "平台库", 素材夹: "封面", 类型: "图片", 来源入口: "备用上传", 处理状态: "就绪", 入池状态: "已入池", 当前引用概况: "2 篇在用" },
    { 库内标题: "悬灸手法成片", 库: "平台库", 素材夹: "视频", 类型: "视频", 来源入口: "稿内上传", 处理状态: "就绪", 入池状态: "已入池", 当前引用概况: "1 篇在用" },
    { 库内标题: "艾绒特写", 库: "平台库", 素材夹: "图集", 类型: "图片", 来源入口: "备用上传", 处理状态: "处理中", 入池状态: "未入池", 当前引用概况: "尚无引用" },
    { 库内标题: "肩颈示意图", 库: "平台库", 素材夹: "封面", 类型: "图片", 来源入口: "授权归库", 处理状态: "就绪", 入池状态: "已入池", 当前引用概况: "1 篇在用" },
    { 库内标题: "未核准样片", 库: "平台库", 素材夹: "根目录", 类型: "视频", 来源入口: "备用上传", 处理状态: "失败", 入池状态: "未入池", 当前引用概况: "—", 失败提示: "格式未核准" },
    { 库内标题: "旧版课堂封面", 库: "平台库", 素材夹: "归档", 类型: "图片", 来源入口: "备用上传", 处理状态: "已归档", 入池状态: "已入池", 当前引用概况: "仅历史版本" },
  ];
  const UPLOADS = [
    { 文件名: "moxa-cover.jpg", 库或来源稿: "平台库", 类型: "图片", 上传进度: "100%", 处理状态: "就绪", 入池状态: "未入池", 失败提示: "—" },
    { 文件名: "slow-motion.mp4", 库或来源稿: "悬灸手法慢动作", 类型: "视频", 上传进度: "100%", 处理状态: "处理中", 入池状态: "未入池", 失败提示: "—" },
    { 文件名: "unknown.bin", 库或来源稿: "平台库", 类型: "视频", 上传进度: "100%", 处理状态: "失败", 入池状态: "未入池", 失败提示: "格式未核准，请换文件" },
  ];
  const CATEGORIES = [
    { 分类名称: "艾灸入门", 当前路径: "/艾灸入门", 同级顺序: "0", 状态: "启用", 直属子类数: "2", _depth: 0 },
    { 分类名称: "手法", 当前路径: "/艾灸入门/手法", 同级顺序: "0", 状态: "启用", 直属子类数: "0", _depth: 1 },
    { 分类名称: "器具", 当前路径: "/艾灸入门/器具", 同级顺序: "1", 状态: "启用", 直属子类数: "0", _depth: 1 },
    { 分类名称: "时令养生", 当前路径: "/时令养生", 同级顺序: "1", 状态: "启用", 直属子类数: "2", _depth: 0 },
    { 分类名称: "三伏", 当前路径: "/时令养生/三伏", 同级顺序: "0", 状态: "启用", 直属子类数: "0", _depth: 1 },
    { 分类名称: "春季", 当前路径: "/时令养生/春季", 同级顺序: "1", 状态: "启用", 直属子类数: "0", _depth: 1 },
    { 分类名称: "部位护理", 当前路径: "/部位护理", 同级顺序: "2", 状态: "启用", 直属子类数: "2", _depth: 0 },
    { 分类名称: "肩颈", 当前路径: "/部位护理/肩颈", 同级顺序: "0", 状态: "启用", 直属子类数: "0", _depth: 1 },
    { 分类名称: "睡眠", 当前路径: "/部位护理/睡眠", 同级顺序: "1", 状态: "停用", 直属子类数: "0", _depth: 1 },
  ];
  const TAGS = [
    { 标准名称: "艾灸", "别名／旧名称": "—", 顺序: "0", 状态: "启用", 当前引用篇数: "6" },
    { 标准名称: "艾条", "别名／旧名称": "艾条选购", 顺序: "1", 状态: "启用", 当前引用篇数: "3" },
    { 标准名称: "三伏灸", "别名／旧名称": "伏灸", 顺序: "2", 状态: "启用", 当前引用篇数: "2" },
    { 标准名称: "足三里", "别名／旧名称": "—", 顺序: "3", 状态: "启用", 当前引用篇数: "1" },
    { 标准名称: "肩颈", "别名／旧名称": "颈椎", 顺序: "4", 状态: "启用", 当前引用篇数: "3" },
    { 标准名称: "睡眠", "别名／旧名称": "—", 顺序: "5", 状态: "启用", 当前引用篇数: "1" },
    { 标准名称: "艾绒", "别名／旧名称": "陈艾绒", 顺序: "6", 状态: "启用", 当前引用篇数: "1" },
    { 标准名称: "旧话题词", "别名／旧名称": "—", 顺序: "9", 状态: "停用", 当前引用篇数: "0" },
  ];
  const RELS = [
    { 主体规范词: "艾条", 关系: "上位词", 客体规范词: "艾灸用品", 查看方向: "窄 → 宽" },
    { 主体规范词: "三伏灸", 关系: "相关", 客体规范词: "养阳", 查看方向: "双向" },
    { 主体规范词: "足三里", 关系: "部位", 客体规范词: "下肢", 查看方向: "录入方向" },
    { 主体规范词: "肩颈", 关系: "适用于", 客体规范词: "悬灸", 查看方向: "录入方向" },
  ];
  const COLLECTIONS = [
    { 标题: "居家艾灸七日课", 合集编号: "HJ24018", 责任作者: "陈灸和", 简介: "按顺序认识器具、距离和收尾。不含视频条目。", 发布状态: "已发布", 生效条目数: "2", 公开时间: "2026-09-01 12:00", _works: ["企事业午间养护一课", "我的居家艾灸角"] },
    { 标题: "认识艾条", 合集编号: "HJ24019", 责任作者: "林知夏", 简介: "尚未发布的草稿目录。", 发布状态: "草稿", 生效条目数: "0", 公开时间: "—", _works: [] },
  ];
  const QUALS = [
    { "会员账号（脱敏）": "138****2610", 资格状态: "已开通", 最近授予人: "林知夏", 授予时间: "2026-09-01 12:06", 撤销人: "—", 撤销时间: "—" },
    { "会员账号（脱敏）": "159****8841", 资格状态: "已撤销", 最近授予人: "林知夏", 授予时间: "2026-08-12 10:00", 撤销人: "林知夏", 撤销时间: "2026-10-02 09:12" },
    { "会员账号（脱敏）": "186****0933", 资格状态: "已开通", 最近授予人: "周编辑", 授予时间: "2026-11-20 16:18", 撤销人: "—", 撤销时间: "—" },
  ];
  const AUTHORS = [
    { 公开署名: "林知夏", 作者编号: "AU1001", 主体类型: "个人", 维护归属: "平台运营", 创建来源: "后台代办", 个人激活状态: "已激活", 企业认证状态: "—", 公开头衔: "—", 其他署名可用状态: "可用", 公开简介: "记录日常艾灸养护，不提供诊疗建议。" },
    { 公开署名: "陈灸和", 作者编号: "AU1002", 主体类型: "个人", 维护归属: "平台运营", 创建来源: "后台代办", 个人激活状态: "已激活", 企业认证状态: "—", 公开头衔: "—", 其他署名可用状态: "可用", 公开简介: "关注手法和器具的基础认识。" },
    { 公开署名: "周缓宁", 作者编号: "AU1003", 主体类型: "个人", 维护归属: "平台运营", 创建来源: "用户申请", 个人激活状态: "待审批", 企业认证状态: "—", 公开头衔: "—", 其他署名可用状态: "不可用", 公开简介: "资料待审批，前台仍不展示新值。" },
    { 公开署名: "晓艾养生研究院", 作者编号: "AU2001", 主体类型: "企业", 维护归属: "平台运营", 创建来源: "企业建档", 个人激活状态: "—", 企业认证状态: "已认证", 公开头衔: "认证养生机构", 其他署名可用状态: "可用", 公开简介: "晓艾内容合作机构，认证头衔已核准。" },
    { 公开署名: "北辰艾堂", 作者编号: "AU2002", 主体类型: "企业", 维护归属: "北辰艾堂", 创建来源: "企业建档", 个人激活状态: "—", 企业认证状态: "待核验", 公开头衔: "—", 其他署名可用状态: "可用", 公开简介: "认证材料核验中，不展示徽标。" },
  ];
  const APPLIES = [
    { 最近提交时间: "2026-11-28 14:20", "关联用户（脱敏）": "186****4412", 申请署名: "周缓宁", 申请来源: "本人", 激活状态: "待审批", 签署摘要: "已签署《创作者条款》V1" },
    { 最近提交时间: "2026-11-03 09:05", "关联用户（脱敏）": "137****2208", 申请署名: "清和", 申请来源: "本人", 激活状态: "需补正", 签署摘要: "条款版本已更新，须重签" },
  ];
  const CERTS = [
    { 提交时间: "2026-04-11 10:00", 企业: "晓艾养生研究院", 认证状态: "已认证", 经办人: "周编辑", 核验人: "认证岗", 决定时间: "2026-04-18 15:30" },
    { 提交时间: "2026-11-19 11:40", 企业: "北辰艾堂", 认证状态: "待核验", 经办人: "林知夏", 核验人: "—", 决定时间: "—" },
  ];
  const SOURCES = [
    { 平台: "示例图文平台", 外部账号: "xiaoai-origin", 归属核验状态: "已核验", 作品授权状态: "部分作品已授权", 授权期限: "2027-12-31" },
    { 平台: "示例短视频平台", 外部账号: "moxa-lab", 归属核验状态: "已核验", 作品授权状态: "未授权", 授权期限: "—" },
  ];

  function fallbackCell(col, i) {
    const titles = ["艾灸养护示例", "时令安排示例", "肩颈照护示例", "睡眠作息示例", "器具认识示例", "课堂编排示例"];
    if (/封面|预览/.test(col)) return String((i % 6) + 1);
    if (/编号/.test(col)) return "XA" + (24080 + i);
    if (/时间|日期/.test(col)) return "2026-11-" + String(10 + (i % 18)).padStart(2, "0") + " 10:20";
    if (/审核状态/.test(col)) return ["未送审", "待审", "已通过", "已退回", "已通过"][i % 5];
    if (/站内发布状态/.test(col)) return ["未公开", "已公开", "已公开", "已撤下"][i % 4];
    if (/发布状态/.test(col)) return ["草稿", "已发布", "已撤回"][i % 3];
    if (/视频处理|处理状态/.test(col)) return ["就绪", "处理中", "失败", "就绪"][i % 4];
    if (/入池/.test(col)) return i % 2 ? "已入池" : "未入池";
    if (/公众号|同步状态/.test(col)) return ["—", "pending 处理中", "published 已核实"][i % 3];
    if (/激活|认证|资格|核验|授权状态/.test(col)) return ["待审批", "已激活", "已认证"][i % 3];
    if (/状态/.test(col)) return i % 5 === 4 ? "停用" : "启用";
    if (/标题|名称|词|署名|企业|账号标识/.test(col)) return titles[i % titles.length] + (i > 5 ? " " + (i + 1) : "");
    if (/分类|路径/.test(col)) return ["艾灸入门 / 手法", "时令养生 / 三伏", "部位护理 / 肩颈"][i % 3];
    if (/作者|责任|送审人|经办|核验|授予/.test(col)) return ["陈灸和", "林知夏", "周编辑", "晓艾养生研究院"][i % 4];
    if (/主体|归属/.test(col)) return "平台运营";
    if (/类型/.test(col)) return ["图文", "笔记", "视频", "图片"][i % 4];
    if (/时长/.test(col)) return ["06:32", "03:18", "12:04"][i % 3];
    if (/张数|引用|顺序|子类|条目|篇/.test(col)) return String((i % 5) + 1);
    if (/简介|摘要|说明|正文|原因|备注/.test(col)) return "演示文案，仅作界面占位。";
    if (/渠道/.test(col)) return "小程序";
    if (/分发/.test(col)) return "公开目录";
    if (/标签|别名/.test(col)) return "艾灸";
    if (/库|夹|文件夹/.test(col)) return ["平台库", "封面", "根目录"][i % 3];
    if (/来源|入口/.test(col)) return "备用上传";
    if (/版本/.test(col)) return "V1";
    if (/账号|会员|用户/.test(col)) return ["138****2610", "159****8841", "186****0933"][i % 3];
    if (/头衔/.test(col)) return "—";
    if (/平台/.test(col)) return "示例平台";
    if (/期限/.test(col)) return "2027-12-31";
    if (/进度/.test(col)) return "100%";
    if (/失败|提示/.test(col)) return "—";
    if (/方向|关系/.test(col)) return "相关";
    if (/范围|概况/.test(col)) return "演示";
    return "—";
  }
  function pickValue(col, story) {
    if (story[col] != null) return story[col];
    const keys = Object.keys(story).filter((k) => !k.startsWith("_") && (col.includes(k) || k.includes(col)));
    keys.sort((a, b) => Math.abs(a.length - col.length) - Math.abs(b.length - col.length));
    return keys.length ? story[keys[0]] : null;
  }
  function makeRow(node, story, i, seq) {
    const cols = mainCols(node);
    const cells = {};
    cols.forEach((col) => {
      const v = pickValue(col, story);
      cells[col] = v == null || v === "" ? fallbackCell(col, i) : v;
    });
    Object.keys(story).forEach((k) => {
      if (!k.startsWith("_") && cells[k] == null) cells[k] = story[k];
    });
    const code = story._code || "XA" + (24080 + seq);
    cols.forEach((c) => {
      if (/编号/.test(c) && (cells[c] == null || cells[c] === "—" || cells[c] === "")) cells[c] = code;
    });
    return {
      id: "r" + seq,
      cells,
      meta: {
        rev: 1,
        submitter: story._submitter || "",
        kind: story._kind || kindOf(node),
        depth: story._depth != null ? story._depth : null,
        workTitles: story._works || null,
        workIds: [],
        code,
      },
      log: [{ t: "2026-11-02 09:00", act: "创建演示数据", who: "系统" }],
    };
  }
  function seedSection(node, seqBox) {
    if (!node || node.pageType !== "list") return [];
    if (isReviewList(node)) return [];
    const stories = storiesFor(node) || [0, 1, 2, 3, 4, 5].map((i) => ({ 标题: "新栏目示例 " + (i + 1), 名称: "新栏目示例 " + (i + 1) }));
    return stories.map((story, i) => {
      seqBox.n += 1;
      return makeRow(node, story, i, seqBox.n);
    });
  }
  function upsertReview(row) {
    const sec = reviewSection();
    if (!sec || !row) return;
    const audit = String(cell(row, "审核状态") || "");
    const list = state.store.rows[sec.number] || (state.store.rows[sec.number] = []);
    const submitted = row.meta.submitter || (audit && audit !== "未送审");
    if (!submitted || audit === "未送审") {
      state.store.rows[sec.number] = list.filter((r) => r.meta.sourceId !== row.id);
      return;
    }
    let rev = list.find((r) => r.meta.sourceId === row.id);
    if (!rev) {
      rev = { id: "rv-" + row.id, cells: {}, meta: { sourceId: row.id, rev: 1, kind: row.meta.kind }, log: [] };
      list.unshift(rev);
    }
    const values = {
      送审时间: (row.log.find((l) => l.act === "送审") || {}).t || "2026-11-18 09:30",
      标题: cell(row, "标题") || "未命名",
      稿件编号: row.meta.code || row.id,
      内容类型: kindLabel(row),
      署名作者: cell(row, /署名作者|署名/) || "—",
      归属主体: cell(row, /归属主体|主体/) || "平台运营",
      冻结版本: "V" + (row.meta.rev || 1),
      送审人: row.meta.submitter || "周编辑",
      审核状态: audit,
    };
    mainCols(sec).forEach((col) => {
      const v = pickValue(col, values);
      if (v != null) rev.cells[col] = v;
    });
    Object.assign(rev.cells, values);
    rev.meta.kind = row.meta.kind;
  }
  function rebuildReviews() {
    const sec = reviewSection();
    if (!sec) return;
    state.store.rows[sec.number] = [];
    allWorks().forEach((row) => upsertReview(row));
  }
  function linkCollections() {
    const works = allWorks();
    Object.keys(state.store.rows).forEach((k) => {
      (state.store.rows[k] || []).forEach((row) => {
        if (!row.meta || !row.meta.workTitles) return;
        row.meta.workIds = row.meta.workTitles
          .map((title) => {
            const hit = works.find((w) => cell(w, "标题") === title);
            return hit && hit.id;
          })
          .filter(Boolean);
      });
    });
  }
  function seedAll() {
    const seqBox = { n: 1000 };
    const rows = {};
    state.model.order.forEach((n) => {
      if (n.pageType === "list") rows[n.number] = seedSection(n, seqBox);
    });
    state.store = {
      v: 1,
      seq: seqBox.n,
      rows,
      ui: {
        history: [],
        keywords: ["三伏灸", "艾条", "肩颈", "睡眠", "足三里", "养阳", "艾绒", "悬灸"],
        progress: {},
      },
    };
    linkCollections();
    rebuildReviews();
    return state.store;
  }
  function hydrate() {
    let store = null;
    try { store = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); } catch (e) { store = null; }
    if (!store || store.v !== 1 || !store.rows) {
      seedAll();
    } else {
      state.store = store;
      store.ui = store.ui || { history: [], keywords: ["三伏灸", "艾条", "肩颈", "睡眠", "足三里", "养阳"], progress: {} };
      state.model.order.forEach((n) => {
        if (n.pageType === "list" && !store.rows[n.number]) {
          const seqBox = { n: store.seq || 1000 };
          store.rows[n.number] = seedSection(n, seqBox);
          store.seq = seqBox.n;
        }
      });
      if (reviewSection() && !(store.rows[reviewSection().number] || []).length) rebuildReviews();
    }
    persist();
  }

  function allowed(act) {
    if (act === "通过并公开" || act === "快审通过") return state.role === "审核＋发布";
    if (state.role === "审核＋发布") return true;
    const map = {
      编辑: /查看|编辑|新建|上传|保存|送审|移除|归档|停用|迁移|删除|合并|授予|撤销|替换|刷新|重试|归入|启用/,
      审核: /查看|批准|退回|补记|快审|通过$/,
      发布: /查看|公开|撤下|撤回|恢复|发布|确认变更/,
    };
    return (map[state.role] || /$a/).test(act);
  }
  function selfReview(row) {
    const author = String(cell(row, /署名作者|^署名$|责任作者|公开署名/) || "");
    const sub = (row.meta && row.meta.submitter) || cell(row, "送审人");
    return author.includes(USER.name) || sub === USER.name;
  }
  function sourceRow(row) {
    if (row && row.meta && row.meta.sourceId) return findAny(row.meta.sourceId);
    return null;
  }

  function optionsFor(name, preset) {
    if (preset && preset.length) return preset.slice();
    if (/作者|署名/.test(name) && !/状态/.test(name)) {
      const sec = state.model.order.find((n) => /作者列表/.test(n.title));
      const rows = sec ? state.store.rows[sec.number] || [] : [];
      const names = rows.map((r) => String(cell(r, /公开署名|^署名/) || "")).filter((v) => v && v !== "—");
      if (names.length) return names;
    }
    if (/^分类|父级|接收分类|当前分类/.test(name)) {
      const sec = state.model.order.find((n) => /分类树/.test(n.title));
      const rows = sec ? state.store.rows[sec.number] || [] : [];
      return rows.filter((r) => cell(r, "状态") !== "停用").map((r) => cell(r, /分类名称/) || cell(r, /路径/)).filter(Boolean);
    }
    if (/标签|标准名称|规范词/.test(name)) {
      const sec = state.model.order.find((n) => /词表/.test(n.title));
      const rows = sec ? state.store.rows[sec.number] || [] : [];
      return rows.filter((r) => cell(r, "状态") !== "停用").map((r) => cell(r, /标准名称|名称/)).filter(Boolean);
    }
    if (/渠道/.test(name)) return ["小程序"];
    if (/挂载类型/.test(name)) return ["门店 POI", "商品", "合集", "工具"];
    const key = Object.keys(STATUS_FALLBACK).find((k) => name === k || name.includes(k));
    return key ? STATUS_FALLBACK[key].slice() : [];
  }
  function statusOptions(name, preset) {
    return optionsFor(name, preset);
  }

  function editorFields(mod, section) {
    const usable = (n) => ((n && n.widgets && n.widgets.fields) || []).filter((f) => !f.specOnly && f.name !== "筛选" && f.name !== "操作");
    const own = usable(section);
    if (own.some((f) => f.editable || f.required)) return own;
    const pool = (mod.children || []).filter((n) => n.pageType === "form" || (n.pageType === "spec" && /编辑|新建|资料|上传|归入|建档/.test(n.title)));
    pool.sort((a, b) => usable(b).filter((f) => f.editable).length - usable(a).filter((f) => f.editable).length);
    const best = pool.find((n) => n.number !== section.number && usable(n).some((f) => f.editable && !/[↑↓←→]/.test(f.name)));
    return best ? usable(best) : own;
  }
  function fieldsForAction(mod, section, act) {
    if (/归入/.test(act)) {
      const n = (mod.children || []).find((c) => /归入/.test(c.title));
      if (n) return (n.widgets.fields || []).filter((f) => !f.specOnly);
    }
    return editorFields(mod, section);
  }
  function verbsInComment(section) {
    const comment = (section.widgets.notes && section.widgets.notes.comment) || "";
    const known = ["新建", "编辑", "送审", "批准", "退回", "通过并公开", "公开", "撤下", "归档", "撤回", "迁移", "删除", "刷新", "重试", "快审", "去审核"];
    const found = [];
    const entered = comment.match(/进入([^；。]+)/);
    const chunks = entered ? entered[1].split("、") : [];
    const quoted = comment.match(/「([^」]{1,12})」/g) || [];
    chunks.concat(quoted.map((q) => q.replace(/[「」]/g, ""))).forEach((part) => {
      const hit = known.find((k) => part.trim() === k || part.trim().includes(k));
      if (hit && !found.includes(hit)) found.push(hit);
    });
    return found;
  }
  function listActions(mod, section) {
    const acts = [];
    const add = (n) => { if (n && !acts.includes(n) && n !== "新建") acts.push(n); };
    add("查看");
    if (editorFields(mod, section).some((f) => f.editable || f.required)) add("编辑");
    verbsInComment(section).forEach(add);
    (section.widgets.actions || []).forEach((a) => add(a.name));
    const children = mod.children || [];
    const idx = children.findIndex((c) => c.number === section.number);
    for (let i = idx + 1; i < children.length; i++) {
      const child = children[i];
      if (child.pageType === "list") break;
      (child.widgets.actions || []).forEach((a) => add(a.name));
      if (child.pageType === "quickreview" || /快审/.test(child.title)) add("快审");
      if (/^归入/.test(child.title)) add("归入素材库");
    }
    add("移除");
    return acts;
  }
  function allowCreate(section, mod) {
    const rules = ((section.widgets.notes && section.widgets.notes.rules) || []).join("");
    if (/没有「新建/.test(rules)) return false;
    if ((section.widgets.mainColumns || []).includes("送审人")) return false;
    return editorFields(mod, section).some((f) => (f.editable || f.required) && !/[↑↓←→]/.test(f.name));
  }
  function visibleActs(row, acts) {
    const audit = String(cell(row, "审核状态") || "");
    const pub = String(cell(row, /站内发布状态/) || cell(row, /^发布状态/) || "");
    return acts.filter((act) => {
      if (act === "快审") return false;
      if (act === "送审") return !audit || /未送审|已退回/.test(audit);
      if (act === "公开") return /已通过/.test(audit) && !/已公开|已发布|已撤下/.test(pub);
      if (act === "撤下") return /已公开/.test(pub);
      if (act === "批准" || act === "退回" || act === "通过并公开") return !audit || /待审/.test(audit);
      if (/补记/.test(act)) return /已退回/.test(audit);
      if (act === "撤回") return /已发布/.test(pub);
      return true;
    });
  }
  function createLabel(section) {
    return section && /上传/.test(section.title) ? "上传" : "新建";
  }

  function coverHTML(title, large) {
    const palettes = [["#0c7d64", "#b7e6d8"], ["#1f4d3a", "#d5ece3"], ["#8a5a2b", "#f3e4cf"], ["#245c78", "#d7ebf5"], ["#6b3f55", "#f6dbe6"], ["#3d5a34", "#e0ecd4"]];
    const s = String(title || "艾");
    let h = 0;
    for (let i = 0; i < s.length; i++) h = (h + s.charCodeAt(i)) % palettes.length;
    const p = palettes[h];
    return `<span class="cover${large ? " lg" : ""}" style="background:linear-gradient(145deg,${p[0]},${p[1]})">${esc(s.trim().charAt(0) || "艾")}</span>`;
  }
  function tagHTML(val) {
    if (val == null || val === "" || val === "—") return '<span class="tag muted">—</span>';
    const s = String(val);
    let cls = "muted";
    if (/已公开|已通过|就绪|已入池|已发布|已激活|已认证|启用|已核实|published|已开通|已核验|已授权|可用/.test(s)) cls = "ok";
    else if (/待审|处理中|待审批|待核|pending|待签署|需补正/.test(s)) cls = "warn";
    else if (/退回|失败|撤下|撤回|停用|拒绝|暂停|failed|已关闭|已撤销|未核准|不可用/.test(s)) cls = "bad";
    return `<span class="tag ${cls}">${esc(s)}</span>`;
  }
  function cellHTML(col, row) {
    const val = row.cells[col];
    if (/封面|预览/.test(col)) return coverHTML(cell(row, /标题|名称|署名|文件名/) || col);
    if (/状态|可用/.test(col)) return tagHTML(val || "—");
    if (val == null || val === "") return '<span class="muted">—</span>';
    if (/树形|分类名称/.test(col)) {
      const depth = row.meta && row.meta.depth != null ? row.meta.depth : Math.max(0, String(cell(row, /路径/) || "").split("/").filter(Boolean).length - 1);
      return `<span style="padding-left:${depth * 14}px">${esc(val)}</span>`;
    }
    return esc(val);
  }

  function parseRoute() {
    const raw = decodeURIComponent((location.hash || "#/").replace(/^#/, "") || "/");
    const [path, qs] = raw.split("?");
    const q = Object.fromEntries(new URLSearchParams(qs || ""));
    const seg = path.split("/").filter(Boolean);
    if (!seg.length || (seg[0] === "admin" && !seg[1])) return { name: "home", id: "", q };
    if (seg[0] === "admin") return { name: "admin", id: seg[1], q };
    if (seg[0] === "mini") return { name: "mini", id: seg[1] || "7.2", q };
    if (seg[0] === "doc") return { name: "doc", id: seg[1] || "", q };
    if (seg[0] === "help") return { name: "help", id: "", q };
    return { name: "home", id: "", q };
  }
  function preferred(mod) {
    return (mod.children || []).find((c) => c.pageType === "list") || (mod.children || [])[0] || mod.node;
  }

  function pageSizes() {
    const n = state.model.byId["6.1"];
    const text = nodeText(n);
    const def = (text.match(/默认每页\s*(\d+)/) || [])[1];
    const more = text.match(/可选\s*(\d+)\s*或\s*(\d+)/);
    const opts = [def ? Number(def) : 20];
    if (more) opts.push(Number(more[1]), Number(more[2]));
    return Array.from(new Set(opts));
  }
  function ensureFilters(section) {
    if (!state.filters[section.number]) {
      const f = {};
      (section.widgets.filters || []).forEach((ft) => { f[ft.name] = ft.defaultValue || ""; });
      state.filters[section.number] = f;
    }
    return state.filters[section.number];
  }
  function rowMatches(row, section, filters) {
    for (const f of section.widgets.filters || []) {
      if (f.type === "date") {
        const start = filters[f.name + "__start"] || "";
        const end = filters[f.name + "__end"] || "";
        const val = String(cell(row, f.name) || "");
        if (start && val && val < start) return false;
        if (end && val && val.slice(0, 10) > end) return false;
        continue;
      }
      const q = String(filters[f.name] || "").trim();
      if (!q || q === "全部") continue;
      if (/或/.test(f.name)) {
        const ok = f.name.split("或").some((part) => String(cell(row, part.trim())).includes(q));
        if (!ok) return false;
        continue;
      }
      const val = String(cell(row, f.name) || "");
      if (f.type === "select") {
        if (val !== q && !val.includes(q)) return false;
      } else if (!val.includes(q)) return false;
    }
    return true;
  }

  function blocksHtml(blocks) {
    return (blocks || []).map((b) => {
      if (b.type === "p") return `<p>${inline(b.text)}</p>`;
      if (b.type === "label") return `<div class="note"><strong>${esc(b.kind)}</strong>${b.text ? " " + inline(b.text) : ""}</div>`;
      if (b.type === "ul") {
        return `<ul>${b.items.map((it) => `<li>${inline(it.text)}${it.children && it.children.length ? `<ul>${it.children.map((c) => `<li>${inline(c.text)}</li>`).join("")}</ul>` : ""}</li>`).join("")}</ul>`;
      }
      if (b.type === "ol") return `<ol>${b.items.map((it) => `<li>${inline(it)}</li>`).join("")}</ol>`;
      if (b.type === "code") return `<pre class="doc-pre">${esc(b.text)}</pre>`;
      if (b.type === "table") {
        const head = `<tr>${(b.headers || []).map((h) => `<th>${inline(h)}</th>`).join("")}</tr>`;
        const body = (b.rows || []).map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("");
        return `<div class="table-wrap"><table class="spec-table"><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
      }
      return "";
    }).join("");
  }
  function notesHtml(section) {
    const notes = (section.widgets && section.widgets.notes) || {};
    if (!notes.comment && !(notes.rules || []).length && !notes.version && !notes.related) return "";
    return `<details class="card rules" open>
      <summary>需求摘要</summary>
      ${notes.comment ? `<p>${inline(notes.comment)}</p>` : ""}
      ${notes.rules && notes.rules.length ? `<ol>${notes.rules.map((r) => `<li>${inline(r)}</li>`).join("")}</ol>` : ""}
      ${notes.version ? `<p class="hint">版本差异：${inline(notes.version)}</p>` : ""}
      ${notes.related ? `<p class="hint">关联功能：${inline(notes.related)}</p>` : ""}
    </details>`;
  }
  function flowsHtml(section) {
    return (section.widgets.workflows || []).map((flow) => {
      const head = `<tr>${flow.headers.map((h) => `<th>${esc(h)}</th>`).join("")}</tr>`;
      const body = flow.rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join("")}</tr>`).join("");
      return `<div class="card" style="padding:12px;margin-top:12px"><div class="k">流程</div><div class="table-wrap"><table class="spec-table"><thead>${head}</thead><tbody>${body}</tbody></table></div></div>`;
    }).join("");
  }

  function fieldControl(f, value) {
    const v = value == null ? "" : String(value);
    const opts = optionsFor(f.name, f.options);
    if (f.readonly || f.type === "readonly") return `<div class="input" style="background:#f6faf8">${esc(v || "只读")}</div>`;
    if (f.type === "textarea") return `<textarea data-field="${esc(f.name)}" ${f.maxLength ? `maxlength="${f.maxLength}"` : ""}>${esc(v)}</textarea>`;
    if (f.type === "checkbox") return `<label class="check-grid"><input type="checkbox" data-field="${esc(f.name)}" ${v === "是" || v === "true" ? "checked" : ""}> 勾选</label>`;
    if (f.type === "multiselect") {
      const selected = v.split(/[、,，]/).map((s) => s.trim());
      const choices = opts.length ? opts : ["（暂无可选项）"];
      return `<div class="check-grid">${choices.map((op) => `<label><input type="checkbox" data-field="${esc(f.name)}" data-multi="1" value="${esc(op)}" ${selected.includes(op) ? "checked" : ""}>${esc(op)}</label>`).join("")}</div>`;
    }
    if (f.type === "select" || (opts.length && f.type !== "file" && f.type !== "gallery" && f.type !== "mount")) {
      const choices = opts.slice();
      if (v && !choices.includes(v)) choices.unshift(v);
      return `<select data-field="${esc(f.name)}"><option value="">请选择</option>${choices.map((op) => `<option ${op === v ? "selected" : ""}>${esc(op)}</option>`).join("")}</select>`;
    }
    if (f.type === "file") {
      const shown = v && !/^\d+$/.test(v) ? v : "";
      return `<button type="button" class="btn" data-act="pick-file" data-field="${esc(f.name)}" data-file="1" data-value="${esc(shown)}">${shown ? esc(shown) : "选择文件"}</button>`;
    }
    if (f.type === "gallery") return `<div data-field="${esc(f.name)}" data-gallery="1" data-value="${esc(v)}"><div class="hint">${esc(v || "尚未添加图片")}</div><button type="button" class="btn tiny" data-act="gallery-add" style="margin-top:6px">添加图片</button></div>`;
    if (f.type === "mount") {
      const lines = v ? v.split("；").filter(Boolean) : [""];
      return `<div data-mount="${esc(f.name)}">${lines.map((line) => {
        const [a, b] = String(line).split("·").map((s) => s.trim());
        return mountRow(a || "", b || "");
      }).join("")}<button type="button" class="btn tiny" data-act="mount-add">添加挂载</button></div>`;
    }
    return `<input data-field="${esc(f.name)}" value="${esc(v)}" ${f.maxLength ? `maxlength="${f.maxLength}"` : ""} placeholder="${f.required ? "必填" : "选填"}">`;
  }
  function mountRow(a, b) {
    const types = ["门店 POI", "商品", "合集", "工具"];
    return `<div class="mount-row"><select data-mtype>${types.map((t) => `<option ${t === a ? "selected" : ""}>${esc(t)}</option>`).join("")}</select><input data-mtarget value="${esc(b || "")}" placeholder="挂载目标"><button type="button" class="btn tiny danger" data-act="mount-remove">移除</button></div>`;
  }
  function formFieldsHtml(fields, values) {
    return `<div class="form-grid">${fields.map((f) => {
      const wide = /textarea|multiselect|gallery|mount|file|checkbox/.test(f.type) || /正文|简介|摘要|挂载/.test(f.name);
      return `<div class="field ${wide ? "wide" : ""}" data-wrap="${esc(f.name)}">
        <label>${esc(f.name)}${f.required ? '<span class="req">*</span>' : ""}</label>
        ${fieldControl(f, values[f.name] != null ? values[f.name] : values[Object.keys(values).find((k) => k.includes(f.name) || f.name.includes(k))] || "")}
        ${f.hint ? `<div class="hint" title="${esc(f.hint)}">${esc(f.hint.slice(0, 90))}${f.hint.length > 90 ? "…" : ""}</div>` : ""}
        ${/渠道/.test(f.name) ? '<div class="hint">一期渠道清单待确认，演示只提供「小程序」。</div>' : ""}
      </div>`;
    }).join("")}</div>`;
  }

  function shell(inner) {
    return `<div class="layout">
      ${sidebarHtml()}
      ${state.sidebar ? '<div class="scrim" data-act="menu"></div>' : ""}
      <div class="maincol">
        ${topbarHtml()}
        <div class="content">${inner}</div>
      </div>
    </div>
    ${state.drawer ? drawerHtml() : ""}
    ${state.panel ? panelHtml() : ""}
    ${state.modal ? modalHtml() : ""}
    ${state.quick ? quickHtml() : ""}`;
  }
  function sidebarHtml() {
    const route = state.route;
    const mods = state.model.modules.map((m) => {
      const open = state.expanded[m.node.number] != null ? state.expanded[m.node.number] : !!(route.id && (route.id === m.node.number || route.id.startsWith(m.node.number + ".")));
      const kids = open ? m.children.map((c) => `<a class="nav-item child ${route.id === c.number ? "active" : ""}" href="#/admin/${c.number}"><span class="nav-text">${esc(c.title)}</span><span class="nav-no">${esc(c.number)}</span></a>`).join("") : "";
      const entry = m.children.length ? preferred(m).number : m.node.number;
      const active = route.name === "admin" && route.id && (route.id === m.node.number || route.id.startsWith(m.node.number + "."));
      return `<div class="nav-row">
        <a class="nav-item ${active ? "active" : ""}" href="#/admin/${entry}">${icon(iconFor(m.node.title))}<span class="nav-text">${esc(m.node.title)}</span><span class="nav-no">${esc(m.node.number)}</span></a>
        ${m.children.length ? `<button class="nav-caret" data-act="toggle-nav" data-id="${esc(m.node.number)}" aria-label="展开">${open ? "▾" : "▸"}</button>` : ""}
      </div>${kids}`;
    }).join("");
    return `<aside class="sidebar ${state.sidebar ? "open" : ""}">
      <div class="brand"><div class="brand-mark">${leaf()}</div><div><div class="brand-name">晓艾 CMS</div><div class="brand-sub">内容运营原型</div></div></div>
      <nav class="nav-scroll">
        <div class="nav-group">工作台</div>
        <a class="nav-item ${route.name === "home" ? "active" : ""}" href="#/">${icon("home")}<span class="nav-text">概览</span></a>
        <div class="nav-group">内容运营</div>
        ${mods}
        <div class="nav-group">预览与文档</div>
        <a class="nav-item ${route.name === "mini" ? "active" : ""}" href="#/mini/7.2">${icon("phone")}<span class="nav-text">小程序</span></a>
        <a class="nav-item ${route.name === "doc" ? "active" : ""}" href="#/doc">${icon("doc")}<span class="nav-text">需求文档</span></a>
        <a class="nav-item ${route.name === "help" ? "active" : ""}" href="#/help">${icon("help")}<span class="nav-text">帮助</span></a>
      </nav>
      <div class="side-foot">演示数据只保存在这台浏览器</div>
    </aside>`;
  }
  function crumbs() {
    const r = state.route;
    if (r.name === "home") return "<strong>工作台</strong>";
    if (r.name === "doc") return `<a href="#/">工作台</a> / <strong>需求文档</strong>`;
    if (r.name === "help") return `<a href="#/">工作台</a> / <strong>帮助</strong>`;
    if (r.name === "mini") {
      const n = state.model.byId[r.id] || state.model.byId[r.id.split(".").slice(0, 2).join(".")];
      return `<a href="#/">工作台</a> / <a href="#/mini/7.2">小程序</a> / <strong>${esc(n ? n.title : "")}</strong>`;
    }
    const mod = modById(r.id);
    const sec = sectionNode(r.id);
    if (!mod) return "<strong>内容运营</strong>";
    const bits = [`<a href="#/">工作台</a>`, `<a href="#/admin/${preferred(mod).number}">${esc(mod.node.title)}</a>`];
    if (sec && sec.number !== mod.node.number) bits.push(`<strong>${esc(sec.title)}</strong>`);
    else bits[bits.length - 1] = `<strong>${esc(mod.node.title)}</strong>`;
    return bits.join(" / ");
  }
  function topbarHtml() {
    const sizesNote = "";
    return `<header class="topbar">
      <button class="icon-btn" data-act="menu" aria-label="打开菜单">☰</button>
      <div class="crumbs">${crumbs()}</div>
      <div class="top-spacer"></div>
      <div class="top-actions">
        <label class="demo-field">演示状态
          <select data-act="demo">${["normal:正常", "loading:加载中", "empty:初始无数据", "nomatch:筛选无匹配", "error:读取失败", "forbidden:无权限", "expired:会话过期", "conflict:版本冲突"].map((pair) => {
            const [v, lab] = pair.split(":");
            return `<option value="${v}" ${state.demo === v ? "selected" : ""}>${lab}</option>`;
          }).join("")}</select>
        </label>
        <label class="role-field">演示岗位
          <select data-act="role">${["编辑", "审核", "发布", "审核＋发布"].map((role) => `<option ${state.role === role ? "selected" : ""}>${esc(role)}</option>`).join("")}</select>
        </label>
        <a class="btn linkish" href="#/mini/7.2"><span>小程序</span></a>
        <a class="btn linkish" href="#/doc"><span>需求文档</span></a>
        <button class="btn" data-act="reset-ask">重置演示数据</button>
        <div class="userchip"><div class="avatar">林</div><div class="user-meta"><b>${esc(USER.name)}</b><span>${esc(state.role)}</span></div></div>
      </div>
    </header>`;
  }

  function metaLine(key) {
    const pre = state.model.preamble;
    if (!pre) return "";
    for (const b of pre.blocks || []) {
      if (b.type !== "p") continue;
      const m = new RegExp("^" + key + "[：:]\\s*(.+)$").exec(b.text.replace(/\*\*/g, ""));
      if (m) return m[1];
    }
    return "";
  }
  function renderHome() {
    const works = allWorks();
    const pending = works.filter((r) => cell(r, "审核状态") === "待审").length;
    const published = works.filter(isPublic).length;
    const matSec = state.model.order.find((n) => /素材列表/.test(n.title));
    const ready = matSec ? (state.store.rows[matSec.number] || []).filter((r) => cell(r, "处理状态") === "就绪").length : 0;
    const qTable = (state.model.byId["10"].blocks || []).find((b) => b.type === "table");
    const qCount = qTable ? qTable.rows.length : 0;
    const intro = ((state.model.byId["1.1"] && state.model.byId["1.1"].blocks) || []).find((b) => b.type === "p");
    const cards = state.model.modules.map((m) => {
      const child = (m.children || []).find((c) => c.widgets.notes && c.widgets.notes.comment) || m.node;
      const desc = (child.widgets.notes && child.widgets.notes.comment) || "查看本节需求";
      const list = (m.children || []).find((c) => c.pageType === "list");
      const count = list ? (state.store.rows[list.number] || []).length : 0;
      return `<a class="mod-card" href="#/admin/${preferred(m).number}">
        <div class="mod-top">${icon(iconFor(m.node.title))}<span class="mod-name">${esc(m.node.title)}</span><span class="nav-no">${esc(m.node.number)}</span></div>
        <p>${esc(desc.slice(0, 72))}${desc.length > 72 ? "…" : ""}</p>
        <div class="hint">${count ? count + " 条演示数据" : "规则或表单"}</div>
      </a>`;
    }).join("");
    const questions = (qTable ? qTable.rows.slice(0, 4) : []).map((r) => `<div class="q-item"><b>${esc(r[0] || "")}</b> ${esc(r[1] || "")}</div>`).join("");
    const miniLinks = state.model.miniPages.filter((p) => /P0|P1|P2/.test(p.node.title)).map((p) => `<a class="mini-entry" href="#/mini/${p.node.number}"><span>${esc(p.node.title)}</span><span>›</span></a>`).join("");
    return `<section class="dash-hero">
      <div class="card hero">
        <div class="hint">${esc(metaLine("文档版本") || "V1.0.1")} · ${esc(metaLine("文档状态") || "需求评审稿")}</div>
        <h1>晓艾内容运营</h1>
        <p>${intro ? inline(intro.text) : "内容管理系统原型，界面由需求规格说明书生成。"}</p>
        <div class="hero-meta"><span class="tag info">改文档即可更新界面</span><span class="tag">本机演示数据</span><a class="btn small" href="#/help">怎样修改文档</a></div>
      </div>
      <div class="card" style="padding:18px">
        <div class="k">读者端</div>
        <h2 style="margin:6px 0 8px">小程序内容页面</h2>
        <p class="hint">首页、视频、笔记、详情、作者、搜索和合集观看，按第 7 章拼出可点击的手机预览。</p>
        <a class="btn primary" href="#/mini/7.2">打开小程序预览</a>
      </div>
    </section>
    <section class="stat-row">
      <div class="card stat"><b>${pending}</b><span>待审作品</span></div>
      <div class="card stat"><b>${published}</b><span>普通目录可见</span></div>
      <div class="card stat"><b>${ready}</b><span>就绪素材</span></div>
      <div class="card stat"><b>${qCount}</b><span>待确认问题</span></div>
    </section>
    <section class="dash-main">
      <div>
        <h2 style="margin:4px 0 10px;font-size:16px">后台模块</h2>
        <div class="mod-grid">${cards}</div>
      </div>
      <aside>
        <div class="card side-card"><h3>待确认 · 第 10 章</h3>${questions}<a href="#/doc/10">查看全部问题</a></div>
        <div class="card side-card"><h3>小程序页面</h3>${miniLinks}</div>
      </aside>
    </section>`;
  }

  function legendHtml(section) {
    const legends = section.widgets.legends || [];
    if (!legends.length) return "";
    return `<div class="legend">${legends.map((l) => `<span><b>${esc(l.name)}</b>${l.options.map((op) => tagHTML(op)).join(" ")}</span>`).join("")}</div>`;
  }
  function emptyBlock(section, nomatch) {
    const rules = ((section.widgets.notes && section.widgets.notes.rules) || []).join("");
    let title = "暂无数据";
    let text = "可以点击「新建」添加一条演示记录。";
    if (nomatch) {
      title = /清筛选/.test(rules) ? "没有匹配的记录" : "没有匹配的记录";
      text = /清筛选/.test(rules) ? "调整条件，或点击「重置」。" : "试试重置筛选。";
    } else if (/暂无待审/.test(rules) || /审核列表/.test(section.title)) {
      title = "暂无待审";
      text = "送审之后，冻结版本会出现在这里。";
    } else if (/「新建」/.test(rules)) {
      title = "暂无数据";
      text = "点击「新建」开始。";
    }
    return `<div class="empty"><div class="state-ico">${icon("grid")}</div><h3>${esc(title)}</h3><p class="hint">${esc(text)}</p></div>`;
  }
  function stateBlock(kind) {
    if (kind === "loading") return `<div class="skeleton"><div class="sk"></div><div class="sk"></div><div class="sk" style="width:70%"></div><div class="sk"></div></div>`;
    if (kind === "error") return `<div class="state-panel card"><div class="state-ico">${icon("help")}</div><h3>读取失败</h3><p>${esc(scene("列表读取失败") || "展示可重试提示，不当作空结果。")}</p><button class="btn primary" data-act="demo-normal">重试</button></div>`;
    if (kind === "forbidden") return `<div class="state-panel card"><div class="state-ico">${icon("check")}</div><h3>无权限访问</h3><p>${esc(scene("无权限") || "无权时不把结果展示成空数据。")}</p><p class="hint">这是顶栏「演示状态」触发的拒绝页。把状态改回「正常」即可继续查看。</p></div>`;
    if (kind === "expired") return `<div class="banner bad">会话过期：${esc(scene("会话过期") || "请重新登录，未保存的修改仍留在表单里。")}</div>`;
    return "";
  }
  function renderFilters(section) {
    const filters = section.widgets.filters || [];
    if (!filters.length) return "";
    const saved = ensureFilters(section);
    const controls = filters.map((f) => {
      if (f.type === "date") {
        return `<div class="field span-2"><label>${esc(f.name)}</label><div style="display:flex;gap:6px"><input data-filter-start="${esc(f.name)}" value="${esc(saved[f.name + "__start"] || "")}" placeholder="开始日期"><input data-filter-end="${esc(f.name)}" value="${esc(saved[f.name + "__end"] || "")}" placeholder="结束日期"></div></div>`;
      }
      if (f.type === "select") {
        const opts = statusOptions(f.name, f.options);
        const cur = saved[f.name] || "";
        return `<div class="field"><label>${esc(f.name)}</label><select data-filter="${esc(f.name)}"><option value="">全部</option>${opts.map((op) => `<option ${op === cur ? "selected" : ""}>${esc(op)}</option>`).join("")}</select></div>`;
      }
      return `<div class="field"><label>${esc(f.name)}</label><input data-filter="${esc(f.name)}" value="${esc(saved[f.name] || "")}" placeholder="查询"></div>`;
    }).join("");
    return `<form class="card filters" data-sec="${esc(section.number)}" data-act="query-form">
      <div class="filter-grid">${controls}<div class="field filter-actions"><label>&nbsp;</label><div style="display:flex;gap:8px"><button class="btn primary" type="submit">查询</button><button class="btn" type="button" data-act="reset-filter" data-sec="${esc(section.number)}">重置</button></div></div></div>
    </form>`;
  }
  function renderTable(mod, section) {
    const cols = section.widgets.mainColumns || [];
    if (state.demo === "loading") return stateBlock("loading");
    if (state.demo === "error") return stateBlock("error");
    if (state.demo === "forbidden") return stateBlock("forbidden");
    const filters = ensureFilters(section);
    let rows = (state.store.rows[section.number] || []).slice();
    const forcedEmpty = state.demo === "empty";
    const forcedMiss = state.demo === "nomatch";
    if (!forcedEmpty) rows = rows.filter((r) => rowMatches(r, section, filters));
    else rows = [];
    if (forcedMiss) rows = [];
    const size = state.pageSize || pageSizes()[0] || 20;
    const pages = Math.max(1, Math.ceil(rows.length / size));
    let page = state.page[section.number] || 1;
    if (page > pages) page = pages;
    state.page[section.number] = page;
    const view = rows.slice((page - 1) * size, page * size);
    state.listRows = view;
    state.listSec = section.number;
    const acts = listActions(mod, section);
    const storedCount = (state.store.rows[section.number] || []).length;
    if (!view.length) return emptyBlock(section, forcedMiss || (!forcedEmpty && storedCount > 0));
    const head = `<tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr>`;
    const body = view.map((row, idx) => {
      const tds = cols.map((col) => {
        if (col === "操作") {
          const buttons = visibleActs(row, acts).map((act) => {
            const danger = /撤下|移除|删除|归档|退回|撤回/.test(act);
            const ok = allowed(act);
            return `<button type="button" data-act="row" data-do="${esc(act)}" data-id="${esc(row.id)}" data-sec="${esc(section.number)}" ${ok ? "" : "disabled"} class="${danger ? "danger" : ""}">${esc(act)}</button>`;
          }).join("");
          return `<td class="ops">${buttons}</td>`;
        }
        return `<td>${cellHTML(col, row)}</td>`;
      }).join("");
      return `<tr class="${idx === state.focus ? "is-focus" : ""}" data-act="open-row" data-id="${esc(row.id)}" data-sec="${esc(section.number)}">${tds}</tr>`;
    }).join("");
    const jk = nodeText(state.model.byId["6.1"]).includes("J/K") ? "J / K 移动焦点，Enter 打开详情。" : "";
    return `<div class="card table-card"><div class="table-wrap"><table class="grid"><thead>${head}</thead><tbody>${body}</tbody></table></div>
      <div class="pager"><span>共 ${rows.length} 条 ${jk}</span>
        <span class="pager-controls">
          <button class="btn tiny" data-act="page" data-sec="${esc(section.number)}" data-page="${page - 1}" ${page <= 1 ? "disabled" : ""}>上一页</button>
          <span>${page} / ${pages}</span>
          <button class="btn tiny" data-act="page" data-sec="${esc(section.number)}" data-page="${page + 1}" ${page >= pages ? "disabled" : ""}>下一页</button>
          <select data-act="pagesize">${pageSizes().map((n) => `<option ${n === size ? "selected" : ""}>${n}</option>`).join("")}</select>
        </span>
      </div></div>`;
  }
  function pageHead(section, extra) {
    const comment = (section.widgets.notes && section.widgets.notes.comment) || "";
    return `<div class="page-head"><div>
      <h1 class="page-title">${esc(section.title)} <button class="req-badge" data-act="spec" data-sec="${esc(section.number)}">需求 ${esc(section.number)}</button></h1>
      ${comment ? `<p class="lead">${esc(comment)}</p>` : ""}
    </div><div class="page-actions" style="display:flex;gap:8px;flex-wrap:wrap">${extra || ""}</div></div>`;
  }
  function renderList(mod, section) {
    const fields = editorFields(mod, section);
    const create = allowCreate(section, mod) ? `<button class="btn primary" data-act="create" data-sec="${esc(section.number)}">${esc(createLabel(section))}</button>` : "";
    const quick = listActions(mod, section).includes("快审") ? `<button class="btn" data-act="quick" data-sec="${esc(section.number)}">快审</button>` : "";
    const banner = state.demo === "expired" ? stateBlock("expired") : state.demo === "conflict" ? `<div class="banner">版本冲突演示已打开。保存已有记录时会按第 8 章拒绝覆盖。</div>` : "";
    return `${banner}${pageHead(section, create + quick)}${renderFilters(section)}${legendHtml(section)}${renderTable(mod, section)}${notesHtml(section)}`;
  }
  function renderForm(mod, section) {
    const list = (mod.children || []).find((c) => c.pageType === "list");
    const fields = (section.widgets.fields || []).filter((f) => !f.specOnly && f.name !== "筛选");
    const rows = list ? state.store.rows[list.number] || [] : [];
    const pick = state.editPick[section.number] || "";
    const row = rows.find((r) => r.id === pick);
    const values = row ? row.cells : {};
    const options = [`<option value="">新建</option>`].concat(rows.slice(0, 30).map((r) => `<option value="${esc(r.id)}" ${r.id === pick ? "selected" : ""}>${esc(cell(r, /标题|名称|署名|标准名称/) || r.id)}</option>`)).join("");
    const canSubmit = [mod.node].concat(mod.children).some((n) => /送审/.test(n.title + ((n.widgets.actions || []).map((a) => a.name).join("")) + ((n.widgets.notes && n.widgets.notes.comment) || "")));
    return `${pageHead(section, "")}
      <div class="card" style="padding:16px" data-form="${esc(section.number)}" data-list="${list ? esc(list.number) : ""}">
        ${list ? `<div class="field" style="margin-bottom:12px"><label>应用到已有记录</label><select data-act="pick-record" data-sec="${esc(section.number)}">${options}</select></div>` : ""}
        ${formFieldsHtml(fields, values)}
        <div style="display:flex;gap:8px;margin-top:14px">
          <button class="btn primary" data-act="inline-save" data-sec="${esc(section.number)}" data-mode="save">保存</button>
          ${canSubmit ? `<button class="btn" data-act="inline-save" data-sec="${esc(section.number)}" data-mode="submit">送审</button>` : ""}
          ${list ? `<a class="btn" href="#/admin/${list.number}">返回列表</a>` : ""}
        </div>
      </div>
      ${flowsHtml(section)}${notesHtml(section)}`;
  }
  function renderAction(mod, section) {
    const list = (mod.children || []).find((c) => c.pageType === "list");
    const rows = list ? state.store.rows[list.number] || [] : [];
    const pick = state.editPick[section.number] || (rows[0] && rows[0].id) || "";
    const actions = section.widgets.actions || [];
    const select = rows.length ? `<div class="field"><label>作用记录</label><select data-act="pick-record" data-sec="${esc(section.number)}">${rows.slice(0, 40).map((r) => `<option value="${esc(r.id)}" ${r.id === pick ? "selected" : ""}>${esc(cell(r, /标题|名称|署名|企业|标准名称/) || r.id)} · ${esc(cell(r, /状态/) || "")}</option>`).join("")}</select></div>` : "";
    const buttons = actions.map((a) => `<button class="btn ${/撤下|删除|撤回|退回/.test(a.name) ? "danger" : "primary"}" data-act="row" data-do="${esc(a.name)}" data-id="${esc(pick)}" data-sec="${esc(list ? list.number : section.number)}">${esc(a.name)}</button>`).join("");
    return `${pageHead(section, "")}
      <div class="card" style="padding:16px">${select}<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">${buttons || '<span class="hint">本节动作会显示在这里。</span>'}</div>
      ${(section.widgets.actions || []).map((a) => `<p class="hint"><b>${esc(a.name)}</b> ${esc(a.hint || "")}</p>`).join("")}
      </div>
      ${flowsHtml(section)}${notesHtml(section)}`;
  }
  function renderQuickPage(section) {
    const keys = (section.widgets.fields || []).map((f) => `<div class="q-item"><b>${esc(f.name)}</b> ${esc(f.hint || "")}</div>`).join("");
    return `${pageHead(section, `<button class="btn primary" data-act="quick" data-sec="6.6.1">进入快审</button>`)}
      <div class="card" style="padding:8px 16px 16px">${keys || blocksHtml(section.blocks)}</div>
      ${notesHtml(section)}`;
  }
  function renderSpec(section) {
    return `${pageHead(section, "")}<div class="card" style="padding:8px 18px 18px">${blocksHtml(section.blocks)}</div>${flowsHtml(section)}`;
  }
  function renderAdmin() {
    const mod = modById(state.route.id);
    if (!mod || !mod.node) return `<div class="card state-panel"><h3>没有找到这一节</h3><p>编号 ${esc(state.route.id)} 不在当前文档里。保存文档并刷新后，新的 6.x 节会出现在左侧菜单。</p></div>`;
    const section = sectionNode(state.route.id) || preferred(mod);
    const tabs = (mod.children || []).length ? `<div class="tabs">${mod.children.map((c) => `<a class="tab ${c.number === section.number ? "active" : ""}" href="#/admin/${c.number}">${esc(c.number)} ${esc(c.title)}</a>`).join("")}</div>` : "";
    let body = "";
    if (section.pageType === "list") body = renderList(mod, section);
    else if (section.pageType === "form") body = renderForm(mod, section);
    else if (section.pageType === "action") body = renderAction(mod, section);
    else if (section.pageType === "quickreview") body = renderQuickPage(section);
    else body = renderSpec(section);
    if (state.demo === "forbidden" && section.pageType === "list") {
      return `${tabs}${pageHead(section, "")}${stateBlock("forbidden")}`;
    }
    return tabs + body;
  }

  function drawerHtml() {
    const d = state.drawer;
    const sec = sectionNode(d.sec);
    const mod = modById(d.sec);
    const fields = d.fields || [];
    const row = d.rowId ? findRow(d.sec, d.rowId) : null;
    const values = d.mode === "create" ? {} : (row && row.cells) || {};
    const tabs = ["编辑", "详情", "关联", "审计"];
    const tab = d.tab || (fields.length ? "编辑" : "详情");
    let body = "";
    if (tab === "编辑") {
      body = fields.length ? formFieldsHtml(fields, values) : `<p class="hint">这一节没有可编辑字段，下面是只读详情。</p>` + detailList(values);
    } else if (tab === "详情") body = detailList(values);
    else if (tab === "关联") body = relatedHtml(sec, row);
    else body = auditHtml(row);
    const conflict = state.demo === "conflict" && d.mode !== "create" ? `<div class="banner bad">版本冲突：${esc(scene("版本冲突") || "抽屉顶部展示他人最新改动，不静默覆盖。")}<br>对方把标题改成了「（演示）他人已保存的版本」。</div>` : "";
    return `<div class="drawer-back" data-act="close-drawer"></div>
      <aside class="drawer" role="dialog" aria-modal="true">
        <div class="drawer-head"><div><div class="hint">${esc(d.sec)} · ${d.mode === "create" ? "新建" : "记录"}</div><h2>${esc(d.title || (sec && sec.title) || "")}</h2></div>
          <button class="btn" data-act="close-drawer">关闭</button></div>
        <div class="drawer-tabs">${tabs.map((t) => `<button type="button" class="${t === tab ? "active" : ""}" data-act="drawer-tab" data-tab="${esc(t)}">${t}</button>`).join("")}</div>
        <div class="drawer-body">${conflict}${body}</div>
        <div class="drawer-foot">
          <button class="btn" data-act="close-drawer">取消</button>
          ${tab === "编辑" && fields.length ? `<button class="btn" data-act="drawer-save" data-mode="save">保存</button>` : ""}
          ${tab === "编辑" && fields.length && /文章|笔记|视频|审核/.test((mod && mod.node.title) || "") ? `<button class="btn primary" data-act="drawer-save" data-mode="submit">送审</button>` : ""}
        </div>
      </aside>`;
  }
  function detailList(values) {
    const keys = Object.keys(values).filter((k) => values[k] != null && values[k] !== "");
    if (!keys.length) return `<p class="hint">暂无字段。</p>`;
    return `<table class="kvs">${keys.map((k) => `<tr><td>${esc(k)}</td><td>${/状态/.test(k) ? tagHTML(values[k]) : esc(values[k])}</td></tr>`).join("")}</table>`;
  }
  function relatedHtml(sec, row) {
    if (!row) return `<p class="hint">保存之后可以在这里看引用。</p>`;
    const subs = (sec && sec.widgets.subtables) || [];
    const blocks = subs.map((sub) => {
      const cols = sub.columns || [];
      if (!cols.length) return "";
      const fake = cols.map((c) => `<td>${esc(c === "操作" ? "—" : (row.cells[c] || "—"))}</td>`).join("");
      return `<h3 style="font-size:14px">${esc(sub.name)}</h3><div class="table-wrap"><table class="spec-table"><thead><tr>${cols.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody><tr>${fake}</tr></tbody></table></div>`;
    }).join("");
    const mounts = row.cells["挂载"] ? `<p>挂载：${esc(row.cells["挂载"])}</p>` : "";
    return `${mounts}<p class="hint">分类、标签和作者来自这条记录本身。子表按文档列名展示，演示环境不另建物理表。</p>${blocks || "<p class='hint'>本节没有子表。</p>"}`;
  }
  function auditHtml(row) {
    if (!row) return `<p class="hint">新建记录还没有审计轨迹。</p>`;
    const lines = (row.log || []).map((l) => `<tr><td>${esc(l.t)}</td><td>${esc(l.act)}</td><td>${esc(l.who)}</td></tr>`).join("");
    return `<p class="hint">修订号 ${esc(row.meta.rev || 1)}。演示日志只存在这台浏览器。</p><table class="spec-table"><thead><tr><th>时间</th><th>动作</th><th>操作人</th></tr></thead><tbody>${lines}</tbody></table>`;
  }
  function panelHtml() {
    const id = state.panel;
    const node = state.model.byId[id];
    if (!node) return "";
    return `<div class="spec-back" data-act="close-panel"></div>
      <aside class="spec-panel" role="dialog">
        <div class="spec-head"><div><div class="hint">需求原文</div><h2>${esc(node.number)} ${esc(node.title)}</h2></div><button class="btn" data-act="close-panel">关闭</button></div>
        <div class="spec-body">${blocksHtml(node.blocks) || "<p>本节没有正文。</p>"}<p><a href="#/doc/${esc(node.number)}">在文档中打开</a></p></div>
      </aside>`;
  }
  function modalHtml() {
    const m = state.modal;
    return `<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">
      <h3>${esc(m.title)}</h3>
      <p>${esc(m.text || "")}</p>
      ${m.reason ? `<div class="field"><label>${esc(m.reasonLabel || "原因")}${m.reasonRequired ? '<span class="req">*</span>' : ""}</label><textarea id="modal-reason" placeholder="${m.reasonRequired ? "必填" : "可以留空"}"></textarea></div>` : ""}
      <div class="modal-actions"><button class="btn" data-act="modal-cancel">取消</button><button class="btn ${m.danger ? "danger" : "primary"}" data-act="modal-ok">${esc(m.ok || "确定")}</button></div>
    </div></div>`;
  }
  function quickHtml() {
    const q = state.quick;
    const row = q.rows[q.index];
    if (!row) {
      return `<div class="quick"><div class="quick-bar"><strong>快审</strong><button class="btn" data-act="close-quick">退出</button></div><div class="quick-stage"><div class="quick-card"><h2>没有可处理项</h2><p>当前没有待审候选。送审一条作品后再进入快审。</p></div></div></div>`;
    }
    const title = cell(row, "标题");
    return `<div class="quick">
      <div class="quick-bar"><div>快审 · ${q.index + 1} / ${q.rows.length}</div><button class="btn" data-act="close-quick">退出</button></div>
      <div class="quick-stage"><div class="quick-card">
        ${coverHTML(title, true)}
        <div class="hint" style="margin-top:10px">${esc(cell(row, "内容类型"))} · ${esc(cell(row, "稿件编号"))} · 送审人 ${esc(cell(row, "送审人"))}</div>
        <h2>${esc(title)}</h2>
        <p>${esc(cell(row, /署名/))} · ${tagHTML(cell(row, "审核状态"))}</p>
        <div class="quick-actions">
          <button class="btn" data-act="quick-move" data-dir="-1">上一条 ↑</button>
          <button class="btn" data-act="quick-move" data-dir="1">下一条 ↓</button>
          <button class="btn danger" data-act="quick-do" data-do="退回">退回 ←</button>
          <button class="btn primary" data-act="quick-do" data-do="通过并公开">通过并公开 →</button>
        </div>
        <div class="keys"><span class="kbd">↑</span><span class="kbd">↓</span> 只浏览 <span class="kbd">←</span> 退回 <span class="kbd">→</span> 通过并公开（需审核＋发布）</div>
      </div></div>
    </div>`;
  }

  function readDraft(root) {
    const scope = typeof root === "string" ? document.querySelector(root) : root;
    if (!scope) return {};
    const draft = {};
    scope.querySelectorAll("[data-field]").forEach((el) => {
      const name = el.dataset.field;
      if (el.dataset.file != null) draft[name] = el.dataset.value || "";
      else if (el.dataset.gallery != null) draft[name] = el.dataset.value || "";
      else if (el.dataset.multi != null) {
        draft[name] = draft[name] || [];
        if (el.checked) draft[name].push(el.value);
      } else if (el.type === "checkbox") draft[name] = el.checked ? "是" : "否";
      else if (el.value != null && el.tagName !== "BUTTON" && el.tagName !== "DIV") draft[name] = el.value;
    });
    Object.keys(draft).forEach((k) => { if (Array.isArray(draft[k])) draft[k] = draft[k].join("、"); });
    scope.querySelectorAll("[data-mount]").forEach((box) => {
      const lines = [...box.querySelectorAll(".mount-row")].map((r) => {
        const a = (r.querySelector("[data-mtype]") || {}).value || "";
        const b = (r.querySelector("[data-mtarget]") || {}).value || "";
        return a || b ? `${a} · ${b}` : "";
      }).filter(Boolean);
      draft[box.dataset.mount] = lines.join("；");
    });
    return draft;
  }
  function validate(fields, draft, mode) {
    const miss = [];
    fields.forEach((f) => {
      if (f.readonly || f.type === "readonly" || f.type === "checkbox") return;
      const val = String(draft[f.name] == null ? "" : draft[f.name]).trim();
      if (f.maxLength && val.length > f.maxLength) miss.push(f);
      if (mode === "submit" && f.required && !val) miss.push(f);
      if (mode === "save" && f.required && /署名|标题|名称/.test(f.name) && !val) miss.push(f);
    });
    if (mode === "save" && !miss.length) {
      const key = fields.find((f) => /标题|标准名称|分类名称|库内标题|公开署名|合集标题|名称/.test(f.name));
      if (key && !String(draft[key.name] || "").trim() && key.type !== "checkbox") miss.push(key);
    }
    return miss;
  }
  function applyDraft(row, draft, section) {
    const cols = mainCols(section);
    Object.keys(draft).forEach((k) => { row.cells[k] = draft[k]; });
    cols.forEach((col) => {
      if (draft[col]) { row.cells[col] = draft[col]; return; }
      const keys = Object.keys(draft).filter((k) => k && (col.includes(k) || k.includes(col)));
      keys.sort((a, b) => Math.abs(a.length - col.length) - Math.abs(b.length - col.length));
      if (keys[0] && draft[keys[0]] && !row.cells[col]) row.cells[col] = draft[keys[0]];
    });
  }
  function blankCells(section, fields) {
    const cells = {};
    mainCols(section).forEach((c) => { cells[c] = ""; });
    (fields || []).forEach((f) => { if (cells[f.name] == null) cells[f.name] = ""; });
    if ("审核状态" in cells || section.widgets.mainColumns.includes("审核状态")) cells["审核状态"] = "未送审";
    if (section.widgets.mainColumns.includes("站内发布状态")) cells["站内发布状态"] = "未公开";
    if (section.widgets.mainColumns.includes("发布状态")) cells["发布状态"] = "草稿";
    if (section.widgets.mainColumns.includes("状态")) cells["状态"] = "启用";
    return cells;
  }
  function markErrors(fields, miss, root) {
    (root || document).querySelectorAll(".field").forEach((el) => el.classList.remove("is-error"));
    miss.forEach((f) => {
      const el = (root || document).querySelector(`[data-wrap="${f.name}"]`);
      if (el) el.classList.add("is-error");
    });
    const first = (root || document).querySelector(".is-error input, .is-error textarea, .is-error select, .is-error button");
    if (first) first.focus();
  }
  function saveInto(listSec, rowId, fields, draft, mode) {
    if (state.demo === "expired") { toast("会话已过期。未保存的修改还在，请先把演示状态改回正常。"); return false; }
    if (state.demo === "conflict" && rowId) { toast(scene("版本冲突") || "版本冲突，未覆盖对方的修改。"); return false; }
    const miss = validate(fields, draft, mode);
    if (miss.length) {
      markErrors(fields, miss, document);
      toast(mode === "submit" ? (scene("送审缺项") || "送审缺项，已定位到字段，工作稿保留。") : "请补全必填项。");
      return false;
    }
    const secNode = sectionNode(listSec);
    let row = rowId ? findRow(listSec, rowId) : null;
    if (!row) {
      state.store.seq = (state.store.seq || 1000) + 1;
      row = { id: "r" + state.store.seq, cells: blankCells(secNode || { widgets: { mainColumns: [] } }, fields), meta: { rev: 1, submitter: "", kind: kindOf(secNode || {}), code: "XA" + (30000 + state.store.seq), depth: 0 }, log: [] };
      state.store.rows[listSec] = state.store.rows[listSec] || [];
      state.store.rows[listSec].unshift(row);
    }
    applyDraft(row, draft, secNode || { widgets: { mainColumns: Object.keys(draft) } });
    if (mode === "submit") {
      const processing = String(cell(row, /视频处理状态|处理状态/) || "");
      if (/处理中|失败/.test(processing) && /视频/.test(kindOf(secNode || {}) + (secNode ? secNode.title : ""))) {
        toast(scene("素材处理中") || "主视频还在处理，不能送审。文案已保留。");
        return false;
      }
      setCell(row, /审核状态/, "待审");
      row.meta.submitter = USER.name;
      log(row, "送审");
      upsertReview(row);
      toast("已送审，读者仍看不到这一版。");
    } else {
      log(row, "保存");
      toast("已保存到本机演示数据。");
    }
    persist();
    return true;
  }

  function askModal(opts) {
    state.modal = opts;
    render();
  }
  function perform(act, sec, id, reason) {
    if (act !== "查看" && !allowed(act)) {
      toast(state.role === "审核" && /公开|撤下|通过并公开/.test(act) ? "当前演示岗位只有审核权，不能发布。" : "当前演示岗位不能执行「" + act + "」。可在顶栏切换岗位。");
      return;
    }
    const found = id ? findAny(id) : null;
    let row = found && found.row;
    let listSec = (found && found.sec) || sec;
    if (/批准|退回|通过并公开|公开|撤下/.test(act) && row && row.meta && row.meta.sourceId) {
      const src = sourceRow(row);
      if (src) { row = src.row; listSec = src.sec; }
    }
    if (/批准|退回|通过并公开/.test(act) && row && selfReview(row)) {
      toast(scene("自审") || "不能审核本人提交或本人署名的稿件。");
      return;
    }
    if (act === "查看" || act === "编辑") {
      openDrawer(listSec, id, act === "查看" ? "view" : "edit");
      return;
    }
    if (!row && /送审|公开|撤下|批准|退回|移除|归档|撤回|停用|归入|刷新|重试|迁移|合并/.test(act)) {
      toast("请先选择一条记录。");
      return;
    }
    if (act === "送审") {
      openDrawer(listSec, row.id, "edit");
      toast("请在抽屉里核对字段后送审。");
      return;
    }
    if (act === "公开" || act === "通过并公开") {
      const audit = String(cell(row, "审核状态") || "");
      if (act === "公开" && audit !== "已通过") { toast("只能公开当前已通过的候选。"); return; }
      setCell(row, /审核状态/, "已通过");
      if (row.cells["站内发布状态"] != null || /站内发布状态/.test(Object.keys(row.cells).join())) setCell(row, /站内发布状态/, "已公开");
      else if (Object.keys(row.cells).some((k) => k === "发布状态")) setCell(row, "发布状态", "已发布");
      else setCell(row, /站内发布状态/, "已公开");
      if (Object.keys(row.cells).some((k) => /公开时间/.test(k))) setCell(row, /公开时间/, now());
      if (row.cells["同步公众号"] === "是" && String(row.cells["分发范围"] || "").includes("公开")) setCell(row, /公众号/, "pending 处理中");
      log(row, act);
      upsertReview(row);
      persist();
      toast(act === "通过并公开" ? "已通过并公开。读者现在能看到这一版。" : "已切换为当前公开版。");
      return;
    }
    if (act === "批准") {
      setCell(row, /审核状态/, "已通过");
      log(row, "批准");
      upsertReview(row);
      persist();
      toast("已通过。读者看到的版本没有变。");
      return;
    }
    if (act === "退回" || act === "补记退回原因" || act === "退回补正") {
      if ((act === "补记退回原因" || act === "退回补正") && !(reason || "").trim()) { toast("补记内容去掉空白后不能为空。"); return; }
      setCell(row, /审核状态|激活状态/, act === "退回补正" ? "需补正" : "已退回");
      if (reason) row.cells["退回原因"] = reason;
      log(row, act + (reason ? "：" + reason : ""));
      upsertReview(row);
      persist();
      toast("已退回。要修改请另起修订后再送审。");
      return;
    }
    if (act === "撤下") {
      if (!(reason || "").trim()) { toast("请填写撤下原因。"); return; }
      setCell(row, /站内发布状态/, "已撤下");
      row.cells["撤下原因"] = reason;
      if (/published|pending|已核实|处理中/.test(String(cell(row, /公众号/) || ""))) setCell(row, /公众号/, "withdrawn 已撤回");
      log(row, "撤下：" + reason);
      persist();
      toast("读者入口已关闭。恢复须另起版本。");
      return;
    }
    if (act === "撤回") {
      setCell(row, /发布状态/, "已撤回");
      log(row, "撤回");
      persist();
      toast("合集已撤回。独立公开的作品仍可阅读。");
      return;
    }
    if (act === "归档") {
      setCell(row, /处理状态|状态/, "已归档");
      log(row, "归档");
      persist();
      toast("已归档，不再供新选用。历史引用仍保留。");
      return;
    }
    if (act === "停用／启用" || act === "停用" || act === "启用") {
      const cur = String(cell(row, "状态") || cell(row, /状态/) || "");
      const next = /停用|暂停/.test(cur) ? "启用" : "停用";
      setCell(row, /状态/, next === "启用" && /激活/.test(cur) ? "已激活" : next);
      log(row, next);
      persist();
      toast(next === "停用" ? "已停用，不再供新选。" : "已启用。");
      return;
    }
    if (act === "移除") {
      state.store.rows[listSec] = (state.store.rows[listSec] || []).filter((r) => r.id !== row.id);
      const rev = reviewSection();
      if (rev) state.store.rows[rev.number] = (state.store.rows[rev.number] || []).filter((r) => r.meta.sourceId !== row.id);
      persist();
      toast("已从本机演示数据移除。");
      return;
    }
    if (act === "刷新" || act === "重试") {
      const cur = String(cell(row, /公众号|同步状态/) || "");
      if (/failed|失败/.test(cur)) setCell(row, /公众号|同步状态/, "pending 处理中");
      log(row, act);
      persist();
      toast("已按同版任务登记重试，没有另起一条发文。");
      return;
    }
    if (act === "归入素材库") {
      openDrawer(listSec, row.id, "edit", fieldsForAction(modById(listSec), sectionNode(listSec), act));
      return;
    }
    if (/迁移|合并|确认合并|授予|撤销|替换|发布/.test(act)) {
      log(row, act + "（演示）");
      if (/授予/.test(act)) setCell(row, /资格状态/, "已开通");
      if (/撤销/.test(act)) setCell(row, /资格状态/, "已撤销");
      if (/发布/.test(act)) setCell(row, /发布状态/, "已发布");
      persist();
      toast("「" + act + "」已在演示数据里记下。正式规则见需求原文。");
      return;
    }
    toast("已记录「" + act + "」。");
  }
  function openDrawer(sec, id, mode, fieldsOverride) {
    const mod = modById(sec);
    const section = sectionNode(sec);
    if (!mod || !section) return;
    const fields = fieldsOverride || editorFields(mod, section);
    const row = id ? findRow(sec, id) : null;
    state.drawer = { sec, rowId: id || "", mode: mode || "edit", tab: fields.length ? "编辑" : "详情", fields, title: mode === "create" ? "新建" : cell(row || { cells: {} }, /标题|名称|署名/) || "详情", dirty: false };
    render();
  }
  function openQuick(sec) {
    let rows = [];
    const section = sectionNode(sec) || reviewSection();
    if (section) {
      const filters = state.filters[section.number] || {};
      rows = (state.store.rows[section.number] || []).filter((r) => String(cell(r, "审核状态")) === "待审" && rowMatches(r, section, filters));
    }
    if (!rows.length) rows = (state.store.rows[(reviewSection() || {}).number] || []).filter((r) => cell(r, "审核状态") === "待审");
    state.quick = { rows, index: Math.min(state.focus, Math.max(0, rows.length - 1)) };
    if (!rows.length) toast("没有可处理项，不进入空的全屏。");
    render();
  }

  function miniParentId(id) {
    const parts = String(id || "").split(".");
    if (parts[0] !== "7") return id;
    return parts.length >= 2 ? parts[0] + "." + parts[1] : id;
  }
  function shortTab(title) {
    if (/首页/.test(title)) return "首页";
    if (/视频/.test(title)) return "视频";
    if (/笔记/.test(title)) return "笔记";
    return String(title || "").replace(/（.*?）/g, "").slice(0, 4);
  }
  function miniKind(node) {
    const t = (node && node.title) || "";
    if (/P01|首页/.test(t)) return "home";
    if (/P02|视频（/.test(t)) return "video";
    if (/P03|笔记目录/.test(t)) return "notes";
    if (/P06|内容详情/.test(t)) return "detail";
    if (/P10|作者主页/.test(t)) return "author";
    if (/P12|搜索/.test(t)) return "search";
    if (/P22|合集观看/.test(t)) return "collection";
    if (/默认关闭|投稿/.test(t)) return "closed";
    if (/通用规则/.test(t)) return "rules";
    return "generic";
  }
  function cardFieldList(node, fieldName, fallback) {
    const pool = [node].concat((modById(node.number) || {}).children || []);
    for (const n of pool) {
      if (!n || !n.widgets) continue;
      const f = (n.widgets.fields || []).find((x) => x.name === fieldName);
      if (!f) continue;
      const main = String(f.hint || "").split(/[；;。]/)[0];
      const parts = main.split("、").map((s) => s.trim()).filter((s) => s && s.length <= 12);
      if (parts.length >= 2) return parts;
    }
    return fallback;
  }
  function publicWorks(kind) {
    return allWorks().filter((r) => isPublic(r) && (!kind || r.meta.kind === kind));
  }
  function topCategories() {
    const sec = state.model.order.find((n) => /分类树/.test(n.title));
    const rows = sec ? state.store.rows[sec.number] || [] : [];
    return rows.filter((r) => (r.meta.depth != null ? r.meta.depth : 1) === 0 && cell(r, "状态") !== "停用");
  }
  function tagNames() {
    const sec = state.model.order.find((n) => /词表/.test(n.title));
    return (sec ? state.store.rows[sec.number] || [] : []).filter((r) => cell(r, "状态") !== "停用").map((r) => cell(r, /标准名称/)).filter(Boolean);
  }
  function keywords() {
    const sec = state.model.order.find((n) => n.pageType === "list" && /关键词/.test(n.title));
    if (sec && (state.store.rows[sec.number] || []).length) return state.store.rows[sec.number].map((r) => cell(r, /词|名称/)).filter(Boolean);
    return (state.store.ui.keywords || []).concat(tagNames()).filter((v, i, a) => v && a.indexOf(v) === i);
  }
  function historyLimit() {
    const n = state.model.byId["7.7.3"];
    const m = nodeText(n).match(/最多\s*(\d+)\s*条/);
    return m ? Number(m[1]) : 6;
  }
  function healthCopy() {
    let found = "";
    state.model.order.forEach((n) => (n.blocks || []).forEach((b) => {
      const t = b.text || (b.items || []).join("") || "";
      if (!found && String(t).includes("不替代诊疗")) found = String(t);
    }));
    const m = found.match(/[^。；\n]*不替代诊疗[^。；\n]*/);
    return m ? m[0].replace(/\*\*/g, "") : "内容仅作养生参考，不替代诊疗。";
  }
  function workById(id) {
    return allWorks().find((r) => r.id === id) || (findAny(id) || {}).row || null;
  }
  function suggestInner() {
    const q = state.miniQ.trim();
    const onSearch = state.route && String(state.route.id || "").startsWith("7.7");
    if (state.miniComposing) return "";
    if (!q && !onSearch) return "";
    if (!q) {
      const his = state.store.ui.history || [];
      if (!his.length) return `<div class="hint" style="padding:8px 12px">还没有最近搜索</div>`;
      return his.map((h) => `<button type="button" data-act="search-go" data-q="${esc(h)}">${esc(h)}</button>`).join("") + `<button type="button" data-act="clear-history">清除历史</button>`;
    }
    const hits = keywords().filter((k) => k.includes(q)).slice(0, 8);
    if (!hits.length) return `<div class="hint" style="padding:8px 12px">没有配置词，仍可搜索「${esc(q)}」</div>`;
    return hits.map((h) => `<button type="button" data-act="search-go" data-q="${esc(h)}">${esc(h)}</button>`).join("");
  }
  function searchBox() {
    const inner = suggestInner();
    return `<div class="mp-search">${icon("search")}<input data-mini-search value="${esc(state.miniQ)}" placeholder="搜索养生内容" aria-label="搜索"></div><div class="suggest" id="mp-suggest" ${inner ? "" : "hidden"}>${inner}</div>`;
  }
  function workCard(row, fields) {
    const title = cell(row, "标题") || "未命名";
    const bits = fields.map((name) => {
      if (/封面/.test(name)) return "";
      if (/类型/.test(name)) return kindLabel(row);
      if (/标题/.test(name)) return "";
      if (/署名|作者/.test(name)) return cell(row, /署名|作者/);
      if (/摘要/.test(name)) return cell(row, /摘要|简介/) || "";
      if (/标签/.test(name)) return cell(row, /标签/);
      return cell(row, name);
    }).filter(Boolean);
    return `<button class="mp-card" data-act="open-work" data-id="${esc(row.id)}">${coverHTML(title, false)}<span class="meta"><h3>${esc(title)}</h3><p>${esc(bits.join(" · "))}</p></span></button>`;
  }
  function phoneChrome(title, body, showTabs) {
    const back = state.route.id && miniKind(state.model.byId[miniParentId(state.route.id)] || {}) !== "home" && !/7\.2|7\.3|7\.4/.test(miniParentId(state.route.id))
      ? `<button class="btn tiny" data-act="mini-back">返回</button>` : `<span style="width:40px"></span>`;
    const tabs = tabButtons();
    return `<div class="device"><div class="device-screen">
      <div class="mp-status"><span>9:41</span><span>晓艾</span></div>
      <div class="mp-nav">${back}<h2>${esc(title)}</h2><span class="mp-capsule">··· ○</span></div>
      <div class="mp-body">${state.demo === "loading" ? stateBlock("loading") : state.demo === "error" ? `<div style="padding:16px"><h3>加载失败</h3><p>${esc(scene("读者端弱网") || "可以重试。")}</p><button class="btn" data-act="demo-normal">重试</button></div>` : body}</div>
      ${showTabs ? `<div class="mp-tab">${tabs}</div>` : ""}
    </div></div>`;
  }
  function tabButtons() {
    const pages = state.model.miniPages.filter((p) => nodeText(p.node).includes("底栏"));
    const cur = miniParentId(state.route.id);
    return pages.map((p) => `<button type="button" class="${p.node.number === cur ? "active" : ""}" data-act="mini-tab" data-id="${esc(p.node.number)}">${esc(shortTab(p.node.title))}</button>`).join("");
  }
  function renderMiniScreen(node) {
    const kind = miniKind(node);
    if (state.demo === "forbidden") return `<div style="padding:16px"><h3>暂不可用</h3><p>${esc(scene("读者打开不可读") || "当前内容不可读。")}</p></div>`;
    if (kind === "rules") return `<div class="detail-body">${blocksHtml(node.blocks)}</div>`;
    if (kind === "home") return renderMiniHome(node);
    if (kind === "video") return renderMiniVideo(node);
    if (kind === "notes") return renderMiniNotes(node);
    if (kind === "detail") return renderMiniDetail(node);
    if (kind === "author") return renderMiniAuthor(node);
    if (kind === "search") return renderMiniSearch(node);
    if (kind === "collection") return renderMiniCollection(node);
    if (kind === "closed") return renderMiniClosed(node);
    return `<div class="detail-body"><h2>${esc(node.title)}</h2>${blocksHtml(node.blocks)}</div>`;
  }
  function renderMiniHome(node) {
    const fields = cardFieldList(node, "作品卡片", ["类型", "标题", "封面", "署名"]);
    const cats = topCategories();
    let works = publicWorks();
    if (state.miniCat !== "全部") works = works.filter((r) => String(cell(r, /分类/)).includes(state.miniCat));
    if (state.demo === "empty" || state.demo === "nomatch") works = [];
    const chips = [`<button class="chip ${state.miniCat === "全部" ? "active" : ""}" data-act="mini-cat" data-cat="全部">全部</button>`].concat(cats.map((c) => {
      const name = cell(c, /分类名称/);
      return `<button class="chip ${state.miniCat === name ? "active" : ""}" data-act="mini-cat" data-cat="${esc(name)}">${esc(name)}</button>`;
    })).join("");
    const cityFail = state.demo === "error";
    const list = works.length ? works.map((r) => workCard(r, fields)).join("") : `<div class="empty"><h3>该分栏无作品</h3><p class="hint">其他栏目和搜索仍然可用。</p></div>`;
    return `${searchBox()}<div class="chips">${chips}</div><div class="hint" style="padding:0 14px 8px">杭州 · 门店 ${cityFail ? "数量未知" : "12"}</div>${list}`;
  }
  function renderMiniVideo(node) {
    const fields = cardFieldList(node, "视频卡片", ["标题", "封面", "作者"]);
    let rows = publicWorks("video");
    if (state.demo === "empty") rows = [];
    if (!rows.length) return `<div class="empty"><h3>暂无公开视频</h3></div>`;
    return rows.map((r) => {
      const title = cell(r, "标题");
      const on = state.playing === r.id;
      return `<button class="vcard" data-act="play" data-id="${esc(r.id)}" style="background:${on ? "#143028" : "#1b1f1d"}">${coverHTML(title, true)}<div class="shade"><strong>${on ? "正在播放短时资源（演示）" : "点击播放"}</strong><div>${esc(title)}</div><div class="hint" style="color:#d5ebe4">${esc(cell(r, /署名/))} · ${esc(cell(r, /时长/) || "")}</div></div></button><div style="display:flex;gap:8px;padding:0 12px 12px"><button class="btn tiny" data-act="open-author" data-name="${esc(cell(r, /署名/))}">作者</button><button class="btn tiny" data-act="open-work" data-id="${esc(r.id)}">详情</button></div>`;
    }).join("");
  }
  function renderMiniNotes(node) {
    const fields = cardFieldList(node, "笔记卡片", ["标题", "封面", "署名", "标签"]);
    const tags = ["全部"].concat(tagNames().slice(0, 8));
    let rows = publicWorks("note");
    if (state.miniTag !== "全部") rows = rows.filter((r) => String(cell(r, /标签/)).includes(state.miniTag));
    if (state.demo === "empty") rows = [];
    const chips = tags.map((t) => `<button class="chip ${state.miniTag === t ? "active" : ""}" data-act="mini-tag" data-tag="${esc(t)}">${esc(t)}</button>`).join("");
    const cards = rows.length ? `<div class="note-grid">${rows.map((r) => `<button class="note-card" data-act="open-work" data-id="${esc(r.id)}">${coverHTML(cell(r, "标题"), true)}<div class="pad"><h3>${esc(cell(r, "标题"))}</h3><p class="hint">${esc(fields.includes("署名") || true ? cell(r, /署名/) : "")} ${esc(cell(r, /标签/) || "")}</p></div></button>`).join("")}</div>` : `<div class="empty"><h3>没有笔记</h3></div>`;
    return `<div class="chips">${chips}</div>${cards}`;
  }
  function renderMiniDetail(node) {
    const id = state.route.q.work || state.route.q.id;
    const fromCol = state.route.q.from === "collection";
    const row = id ? workById(id) : publicWorks()[0];
    const readable = row && (isPublic(row) || (fromCol && state.elig === "ok" && !/已撤下/.test(String(cell(row, /站内发布状态/) || ""))));
    if (!readable) {
      return `<div class="empty"><h3>内容不可用</h3><p class="hint">${esc(scene("读者打开不可读") || "仅合集内、草稿、已撤下或找不到的内容都不展示正文。")}</p></div>`;
    }
    const title = cell(row, "标题");
    const body = String(row.cells["正文"] || row.cells["简介"] || row.cells["摘要"] || "正文随版本一起发布。");
    const mounts = String(row.cells["挂载"] || "").split("；").filter(Boolean);
    const mountBtns = mounts.map((m) => `<button class="mount" data-act="${/合集/.test(m) ? "open-collection" : "mount-toast"}" data-name="${esc(m)}"><span>${esc(m)}</span><span>›</span></button>`).join("");
    const demoMount = mounts.length ? "" : `<button class="mount" data-act="open-collection"><span>合集 · 居家艾灸七日课</span><span>›</span></button><button class="mount" data-act="mount-toast" data-name="门店 POI · 西湖艾堂"><span>门店 POI · 西湖艾堂</span><span>›</span></button>`;
    const gallery = row.meta.kind === "note" ? `<div class="note-grid">${[1, 2, 3, 4].map(() => coverHTML(title, true)).join("")}</div>` : "";
    const video = row.meta.kind === "video" ? `<button class="vcard" data-act="play" data-id="${esc(row.id)}">${coverHTML(title, true)}<div class="shade">${state.playing === row.id ? "播放中" : "播放本版短时资源"}</div></button>` : "";
    return `${coverHTML(title, true)}<div class="detail-body"><div class="hint">${esc(kindLabel(row))}</div><h2>${esc(title)}</h2><p><button class="btn tiny" data-act="open-author" data-name="${esc(cell(row, /署名/))}">${esc(cell(row, /署名/) || "作者")}</button></p>${video}${gallery}${body.split("\n").map((p) => `<p>${esc(p)}</p>`).join("")}<div class="mounts">${mountBtns}${demoMount}</div><div class="disclaimer"><b>健康声明</b><div>${esc(healthCopy())}</div></div></div>`;
  }
  function renderMiniAuthor(node) {
    const name = state.route.q.author || "";
    const authors = (() => {
      const sec = state.model.order.find((n) => /作者列表/.test(n.title));
      return sec ? state.store.rows[sec.number] || [] : [];
    })();
    const author = authors.find((a) => cell(a, /公开署名/) === name) || authors.find((a) => cell(a, /个人激活状态/) === "已激活" || cell(a, /企业认证状态/) === "已认证");
    if (!author) return `<div class="empty"><h3>作者未公开</h3></div>`;
    const who = cell(author, /公开署名/);
    const works = publicWorks().filter((r) => cell(r, /署名/).includes(who));
    const videos = works.filter((r) => r.meta.kind === "video");
    const others = works.filter((r) => r.meta.kind !== "video");
    const failed = state.demo === "error";
    return `<div class="author-hero">${coverHTML(who)}<h2>${esc(who)}</h2><p>${esc(cell(author, /简介/) || "")}</p>${/已认证/.test(cell(author, /企业认证/)) ? `<span class="tag ok">${esc(cell(author, /头衔/) || "已认证")}</span>` : ""}</div>
      <div class="detail-body"><h3>视频</h3>${failed ? "<p>读取失败，请重试。</p>" : videos.map((r) => workCard(r, ["标题", "署名"])).join("") || "<p class='hint'>暂无作品</p>"}<h3>非视频</h3>${others.map((r) => workCard(r, ["标题", "署名"])).join("") || "<p class='hint'>暂无作品</p>"}</div>`;
  }
  function renderMiniSearch(node) {
    const q = (state.route.q.q || state.submittedQ || "").trim();
    state.submittedQ = q;
    if (!state.miniQ) state.miniQ = q;
    let results = [];
    if (q && state.demo !== "empty") {
      results = publicWorks().filter((r) => {
        const blob = [cell(r, "标题"), r.cells["摘要"], r.cells["简介"], cell(r, /署名/), cell(r, /分类/), cell(r, /标签/)].join("\n");
        return blob.includes(q);
      });
    }
    const fields = cardFieldList(node, "结果卡片", ["标题", "摘要", "封面"]);
    const list = !q ? `<p class="hint" style="padding:0 14px">输入关键词后点选或搜索。空白不会记入历史。</p>` : state.demo === "error" ? `<div class="empty"><h3>查询失败</h3><p class="hint">可以按原条件重试，这不是「无结果」。</p></div>` : results.length ? results.map((r) => workCard(r, fields)).join("") : `<div class="empty"><h3>无匹配</h3><p class="hint">换个词，或清空筛选。</p></div>`;
    return `${searchBox()}<div id="mp-results">${list}</div>`;
  }
  function renderMiniCollection(node) {
    const sec = state.model.order.find((n) => /合集列表/.test(n.title));
    const cols = sec ? (state.store.rows[sec.number] || []).filter((r) => /已发布/.test(cell(r, /发布状态/))) : [];
    const col = cols[0];
    if (!col || state.demo === "empty") return `<div class="empty"><h3>合集不可用</h3><p class="hint">未发布、已撤回或不存在时不展示目录。</p></div>`;
    const ids = (col.meta && col.meta.workIds) || [];
    const items = ids.map((id) => workById(id)).filter(Boolean);
    const progress = (state.store.ui.progress && state.store.ui.progress[col.id]) || 0;
    const guest = state.elig !== "ok";
    const head = `<div class="detail-body"><h2>${esc(cell(col, "标题"))}</h2><p>${esc(cell(col, /简介/) || "合集说明对未开通的读者也可见，不含条目正文。")}</p>
      <div class="elig"><button class="chip ${state.elig === "guest" ? "active" : ""}" data-act="elig" data-elig="guest">未登录</button><button class="chip ${state.elig === "none" ? "active" : ""}" data-act="elig" data-elig="none">未开通</button><button class="chip ${state.elig === "ok" ? "active" : ""}" data-act="elig" data-elig="ok">已开通</button></div>`;
    if (guest) return `${head}<div class="banner">${state.elig === "guest" ? "请先登录。登录成功后会重新计算资格，登录前的点击不算完成。" : "尚未开通。资格不能从挂载或付款继承。"}</div></div>`;
    const lis = items.map((item, i) => {
      let label = "先完成上一项";
      if (i < progress) label = "已完成 · 可回看";
      else if (i === progress) label = "可开始";
      const blocked = /已撤下/.test(String(cell(item, /站内发布状态/) || ""));
      return `<div class="progress-item"><div><b>${esc(cell(item, "标题"))}</b><div class="hint">${esc(kindLabel(item))} · ${blocked ? "暂不可用" : label}</div></div>${i === progress && !blocked ? `<button class="btn tiny" data-act="finish-item" data-col="${esc(col.id)}">确认读完</button>` : ""}</div>`;
    }).join("");
    const next = items[progress];
    return `${head}<p class="hint">主按钮指向第一个未完成项。打开和滚动都不算完成。</p>${next ? `<button class="btn primary" data-act="open-work" data-from="collection" data-id="${esc(next.id)}">${progress ? "继续" : "开始"}：${esc(cell(next, "标题"))}</button>` : `<p>已全部完成。</p>`}<div>${lis}</div></div>`;
  }
  function renderMiniClosed(node) {
    const fields = (node.widgets.fields || []).filter((f) => !f.specOnly);
    return `<div class="closed"><b>一期不开放</b><div>个人创作者激活与用户投稿默认关闭。未启用时没有投稿入口。</div></div><div class="detail-body" style="opacity:.55">${formFieldsHtml(fields, { 激活状态: "未激活" })}<button class="btn" disabled>提交（未开放）</button></div>`;
  }
  function renderMini() {
    const id = state.route.id || "7.2";
    const parentId = miniParentId(id);
    const node = state.model.byId[parentId] || state.model.miniPages[0].node;
    if (state.route.q.q) state.submittedQ = state.route.q.q;
    const showTabs = /7\.2|7\.3|7\.4/.test(parentId);
    const phone = phoneChrome(node.title.replace(/（.*?）/g, ""), renderMiniScreen(node), showTabs);
    const links = state.model.miniPages.map((p) => {
      const active = p.node.number === parentId;
      const kids = p.children.map((c) => `<button class="sec-link ${c.number === id ? "active" : ""}" data-act="mini-go" data-id="${esc(c.number)}"><span>${esc(c.number)} ${esc(c.title)}</span></button>`).join("");
      return `<button class="sec-link ${active ? "active" : ""}" data-act="mini-go" data-id="${esc(p.node.number)}"><span>${esc(p.node.number)} ${esc(p.node.title)}</span><button class="req-badge" data-act="spec" data-sec="${esc(p.node.number)}">需求</button></button>${active ? kids : ""}`;
    }).join("");
    const focus = state.model.byId[id] || node;
    return `<div class="mini-layout"><div class="phone-wrap">${phone}</div>
      <div class="mini-side">
        <div class="page-head"><div><h1 class="page-title">小程序预览 <button class="req-badge" data-act="spec" data-sec="${esc(focus.number)}">需求 ${esc(focus.number)}</button></h1><p class="lead">${esc((focus.widgets.notes && focus.widgets.notes.comment) || "页面元素来自第 7 章。已公开且分发范围为「公开目录」的作品会出现在这里。")}</p></div></div>
        <div class="card" style="margin-bottom:12px">${links}</div>
        ${notesHtml(focus)}
      </div></div>`;
  }

  function docNodes(model) {
    const root = model.root;
    return root.children || [];
  }
  function renderDocNode(n, level) {
    if (!n || n === n.parent) return "";
    const tag = level <= 1 ? "h1" : level === 2 ? "h2" : level === 3 ? "h3" : "h4";
    const id = n.number ? "sec-" + n.number.replace(/\./g, "-") : "";
    const heading = n.title ? `<${tag} id="${id}" data-doc-sec>${esc(n.number ? n.number + " " + n.title : n.title)}${id ? `<a class="anchor" href="#/doc/${esc(n.number)}">#</a>` : ""}</${tag}>` : "";
    const body = blocksHtml(n.blocks);
    const kids = (n.children || []).map((c) => renderDocNode(c, (n.number ? level + 1 : level))).join("");
    if (!n.number && level === 1) return `${heading}<div class="fm">${body}</div>${kids}`;
    return heading + body + kids;
  }
  function tocLinks(nodes, level) {
    return (nodes || []).map((n) => {
      if (!n.title) return "";
      const id = n.number ? "sec-" + n.number.replace(/\./g, "-") : "";
      const self = id ? `<a class="${level > 2 ? "lv3" : ""}" data-toc="${id}" href="#/doc/${esc(n.number)}">${esc(n.number ? n.number + " " + n.title : n.title)}</a>` : "";
      return self + tocLinks(n.children || [], level + 1);
    }).join("");
  }
  function renderDoc() {
    const title = state.model.docTitle || "需求文档";
    return `<div class="doc-layout">
      <aside class="card doc-toc"><div class="field"><label>搜索文档</label><input id="doc-q" placeholder="标题或正文"></div><div id="doc-q-info" class="hint"></div>${tocLinks(docNodes(state.model), 1)}</aside>
      <article class="doc-article"><h1>${esc(title)}</h1>${docNodes(state.model).map((n) => renderDocNode(n, 1)).join("")}</article>
    </div>`;
  }
  function renderHelp() {
    if (!state.help) return `<div class="card" style="padding:16px"><h1>帮助</h1><p>没有读到《如何通过修改文档更新网站》。页面仍按需求规格说明书生成。</p></div>`;
    return `<article class="doc-article card" style="padding:20px 24px">${docNodes(state.help).map((n) => renderDocNode(n, 1)).join("")}</article>`;
  }

  function render() {
    const next = parseRoute();
    const prev = state.route;
    const changed = !prev || prev.name !== next.name || prev.id !== next.id;
    state.route = next;
    if (changed) {
      state.drawer = null;
      state.panel = null;
      state.modal = null;
      state.quick = null;
      state.sidebar = false;
    }
    const app = document.getElementById("app");
    let inner = "";
    try {
      if (state.route.name === "home") inner = renderHome();
      else if (state.route.name === "admin") inner = renderAdmin();
      else if (state.route.name === "mini") inner = renderMini();
      else if (state.route.name === "doc") inner = renderDoc();
      else if (state.route.name === "help") inner = renderHelp();
      app.innerHTML = shell(inner);
    } catch (err) {
      app.innerHTML = `<div class="boot-error"><h2>界面渲染失败</h2><p>${esc(err.message || String(err))}</p></div>`;
      console.error(err);
      return;
    }
    const titleBits = { home: "工作台", doc: "需求文档", help: "帮助", mini: "小程序", admin: "后台" };
    document.title = "晓艾内容管理系统 · " + (titleBits[state.route.name] || "");
    if (state.route.name === "doc" && state.route.id) {
      const el = document.getElementById("sec-" + state.route.id.replace(/\./g, "-"));
      if (el) el.scrollIntoView({ block: "start" });
    }
    window.__XIAOAI = { state, model: state.model, store: state.store };
  }

  function onClick(e) {
    const actEl = e.target.closest("[data-act]");
    if (!actEl) return;
    const act = actEl.dataset.act;
    if (act === "menu") { state.sidebar = !state.sidebar; render(); return; }
    if (act === "toggle-nav") {
      e.preventDefault();
      const id = actEl.dataset.id;
      const open = state.expanded[id] != null ? state.expanded[id] : true;
      state.expanded[id] = !open;
      render();
      return;
    }
    if (act === "spec") { e.preventDefault(); e.stopPropagation(); state.panel = actEl.dataset.sec; render(); return; }
    if (act === "close-panel") { state.panel = null; render(); return; }
    if (act === "close-drawer") {
      if (state.drawer && state.drawer.dirty) {
        askModal({ title: "放弃未保存的修改？", text: "关闭后，这次还没保存的内容会丢掉。", ok: "放弃", danger: true, payload: { type: "discard-drawer" } });
        return;
      }
      state.drawer = null; render(); return;
    }
    if (act === "drawer-tab") { state.drawer.tab = actEl.dataset.tab; state.drawer.dirty = false; render(); return; }
    if (act === "reset-ask") {
      askModal({ title: "重置演示数据？", text: "本机对列表的增删改会被清掉，并按文档重新生成示例。", ok: "重置", danger: true, payload: { type: "reset" } });
      return;
    }
    if (act === "modal-cancel") { state.modal = null; render(); return; }
    if (act === "modal-ok") {
      const modal = state.modal;
      const reason = (document.getElementById("modal-reason") || {}).value || "";
      if (modal.reasonRequired && !reason.trim()) { toast("请填写必填原因。"); return; }
      state.modal = null;
      const p = modal.payload || {};
      if (p.type === "reset") { localStorage.removeItem(STORE_KEY); hydrate(); toast("已恢复演示数据"); }
      else if (p.type === "discard-drawer") state.drawer = null;
      else if (p.type === "row") perform(p.do, p.sec, p.id, reason);
      else if (p.type === "quick-return" && state.quick) {
        perform("退回", (reviewSection() || {}).number, p.id, reason);
        state.quick.rows.splice(state.quick.index, 1);
        if (state.quick.index >= state.quick.rows.length) state.quick.index = Math.max(0, state.quick.rows.length - 1);
      }
      render();
      return;
    }
    if (act === "demo-normal") { state.demo = "normal"; sessionStorage.setItem("xiaoai-demo", "normal"); render(); return; }
    if (act === "query-form") return;
    if (act === "reset-filter") {
      const sec = actEl.dataset.sec;
      const section = sectionNode(sec);
      state.filters[sec] = {};
      (section.widgets.filters || []).forEach((ft) => { state.filters[sec][ft.name] = ft.defaultValue || ""; });
      state.page[sec] = 1;
      render();
      return;
    }
    if (act === "page") {
      const n = Number(actEl.dataset.page);
      if (n < 1) return;
      state.page[actEl.dataset.sec] = n;
      state.focus = 0;
      render();
      return;
    }
    if (act === "create") {
      const sec = actEl.dataset.sec;
      const mod = modById(sec);
      openDrawer(sec, "", "create", editorFields(mod, sectionNode(sec)));
      return;
    }
    if (act === "row" || act === "open-row") {
      if (e.target.closest("button") && act === "open-row") return;
      const id = actEl.dataset.id;
      const sec = actEl.dataset.sec;
      const doAct = actEl.dataset.do || "查看";
      if (act === "open-row") {
        const list = state.listRows || [];
        state.focus = Math.max(0, list.findIndex((r) => r.id === id));
        openDrawer(sec, id, "view");
        return;
      }
      const metaAct = doAct;
      const needsReason = /撤下|补记|退回补正/.test(metaAct);
      const confirm = /撤下|移除|归档|撤回|公开|通过并公开|删除/.test(metaAct);
      if (needsReason || (confirm && metaAct !== "批准")) {
        askModal({
          title: metaAct,
          text: metaAct === "撤下" ? (scene("整篇撤下") || "撤下后读者入口关闭，恢复须另起版本。") : metaAct === "移除" ? "只从这台浏览器的演示数据里移除，不代表正式环境可以硬删除。" : metaAct === "公开" || metaAct === "通过并公开" ? "将按当前记录切换公开版本。演示岗位需具备相应权限。" : "确认执行「" + metaAct + "」？",
          ok: "确认",
          danger: /撤下|移除|归档|退回|撤回/.test(metaAct),
          reason: needsReason || metaAct === "退回",
          reasonLabel: /撤下/.test(metaAct) ? "撤下原因" : "原因",
          reasonRequired: /撤下|补记|退回补正/.test(metaAct),
          payload: { type: "row", do: metaAct, id, sec },
        });
        return;
      }
      perform(metaAct, sec, id, "");
      if (!state.drawer) render();
      return;
    }
    if (act === "inline-save" || act === "drawer-save") {
      const mode = actEl.dataset.mode || "save";
      if (act === "drawer-save") {
        const d = state.drawer;
        const draft = readDraft(".drawer");
        if (d.fields.some((f) => /库内标题|复用范围|版权/.test(f.name)) && d.rowId) {
          draft["入池状态"] = "已入池";
          if (!draft["处理状态"]) draft["处理状态"] = "就绪";
        }
        const ok = saveInto(d.sec, d.mode === "create" ? "" : d.rowId, d.fields, draft, mode);
        if (ok) { state.drawer = null; render(); }
        return;
      }
      const sec = actEl.dataset.sec;
      const section = sectionNode(sec);
      const box = document.querySelector(`[data-form="${sec}"]`);
      const listSec = (box && box.dataset.list) || sec;
      const fields = (section.widgets.fields || []).filter((f) => !f.specOnly && f.name !== "筛选");
      const draft = readDraft(box);
      const pick = state.editPick[sec] || "";
      const ok = saveInto(listSec, pick, fields, draft, mode);
      if (ok) render();
      return;
    }
    if (act === "pick-file") {
      const name = "已选择演示文件-" + (actEl.dataset.field || "file") + ".dat";
      actEl.dataset.value = name;
      actEl.textContent = name;
      if (state.drawer) state.drawer.dirty = true;
      return;
    }
    if (act === "gallery-add") {
      const box = actEl.parentElement;
      const cur = box.dataset.value ? box.dataset.value.split("、") : [];
      cur.push("图" + (cur.length + 1));
      box.dataset.value = cur.join("、");
      const hint = box.querySelector(".hint");
      if (hint) hint.textContent = box.dataset.value;
      if (state.drawer) state.drawer.dirty = true;
      return;
    }
    if (act === "mount-add") {
      actEl.insertAdjacentHTML("beforebegin", mountRow("", ""));
      if (state.drawer) state.drawer.dirty = true;
      return;
    }
    if (act === "mount-remove") { actEl.parentElement.remove(); if (state.drawer) state.drawer.dirty = true; return; }
    if (act === "quick") { openQuick(actEl.dataset.sec || "6.6.1"); return; }
    if (act === "close-quick") { state.quick = null; render(); return; }
    if (act === "quick-move") {
      const dir = Number(actEl.dataset.dir);
      state.quick.index = Math.max(0, Math.min(state.quick.rows.length - 1, state.quick.index + dir));
      render();
      return;
    }
    if (act === "quick-do") {
      const row = state.quick.rows[state.quick.index];
      if (!row) return;
      if (actEl.dataset.do === "退回") {
        askModal({ title: "退回", text: "快审里的退回使用同一个可选原因。", ok: "退回", danger: true, reason: true, reasonLabel: "退回原因", payload: { type: "quick-return", id: row.id } });
        return;
      }
      perform("通过并公开", reviewSection().number, row.id, "");
      state.quick.rows.splice(state.quick.index, 1);
      if (state.quick.index >= state.quick.rows.length) state.quick.index = Math.max(0, state.quick.rows.length - 1);
      render();
      return;
    }
    if (act === "mini-tab" || act === "mini-go") { location.hash = "#/mini/" + actEl.dataset.id; return; }
    if (act === "mini-back") { history.back(); return; }
    if (act === "open-work") {
      const from = actEl.dataset.from ? "&from=collection" : "";
      location.hash = "#/mini/7.5?work=" + encodeURIComponent(actEl.dataset.id) + from;
      return;
    }
    if (act === "open-author") { location.hash = "#/mini/7.6?author=" + encodeURIComponent(actEl.dataset.name || ""); return; }
    if (act === "open-collection") { location.hash = "#/mini/7.8"; return; }
    if (act === "mount-toast") { toast("挂载「" + (actEl.dataset.name || "目标") + "」在正式环境会进入对应系统，这里只演示入口。"); return; }
    if (act === "play") {
      state.playing = state.playing === actEl.dataset.id ? "" : actEl.dataset.id;
      render();
      return;
    }
    if (act === "mini-cat") { state.miniCat = actEl.dataset.cat; render(); return; }
    if (act === "mini-tag") { state.miniTag = actEl.dataset.tag; render(); return; }
    if (act === "search-go") {
      const q = actEl.dataset.q || "";
      state.miniQ = q;
      state.submittedQ = q;
      const limit = historyLimit();
      state.store.ui.history = [q].concat((state.store.ui.history || []).filter((x) => x !== q)).slice(0, limit);
      persist();
      location.hash = "#/mini/7.7?q=" + encodeURIComponent(q);
      return;
    }
    if (act === "clear-history") { state.store.ui.history = []; persist(); render(); return; }
    if (act === "elig") { state.elig = actEl.dataset.elig; render(); return; }
    if (act === "finish-item") {
      const id = actEl.dataset.col;
      const cur = state.store.ui.progress[id] || 0;
      state.store.ui.progress[id] = cur + 1;
      persist();
      toast("服务端已记下完成。重复确认不会累加。");
      render();
      return;
    }
  }
  function onChange(e) {
    const el = e.target;
    if (el.dataset.act === "demo") {
      state.demo = el.value;
      sessionStorage.setItem("xiaoai-demo", el.value);
      render();
      return;
    }
    if (el.dataset.act === "role") {
      state.role = el.value;
      sessionStorage.setItem("xiaoai-role", el.value);
      render();
      return;
    }
    if (el.dataset.act === "pagesize") {
      state.pageSize = Number(el.value);
      state.page = {};
      render();
      return;
    }
    if (el.dataset.act === "pick-record") {
      state.editPick[el.dataset.sec] = el.value;
      render();
    }
  }
  function onInput(e) {
    const el = e.target;
    if (el.closest && el.closest(".drawer, [data-form]")) {
      if (state.drawer) state.drawer.dirty = true;
    }
    if (el.dataset && el.dataset.miniSearch != null) {
      state.miniQ = el.value;
      if (el.dataset.composing === "1") return;
      const box = document.getElementById("mp-suggest");
      if (box) {
        box.innerHTML = suggestInner();
        box.hidden = !box.innerHTML.trim();
      }
    }
    if (el.id === "doc-q") {
      const query = el.value.trim().toLowerCase();
      document.querySelectorAll("[data-doc-sec]").forEach((sec) => {
        sec.classList.toggle("doc-hide", !!(query && !sec.textContent.toLowerCase().includes(query)));
      });
      document.querySelectorAll("[data-toc]").forEach((a) => {
        const sec = document.getElementById(a.dataset.toc);
        if (sec) a.parentElement && a.classList.toggle("doc-hide", sec.classList.contains("doc-hide"));
      });
      const info = document.getElementById("doc-q-info");
      if (info) info.textContent = query ? "匹配 " + document.querySelectorAll("[data-doc-sec]:not(.doc-hide)").length + " 节" : "";
    }
  }
  function onSubmit(e) {
    const form = e.target.closest && e.target.closest("[data-act='query-form']");
    if (form) {
      e.preventDefault();
      const sec = form.dataset.sec;
      const section = sectionNode(sec);
      const saved = {};
      form.querySelectorAll("[data-filter]").forEach((el) => { saved[el.dataset.filter] = el.value; });
      form.querySelectorAll("[data-filter-start]").forEach((el) => { saved[el.dataset.filterStart + "__start"] = el.value; });
      form.querySelectorAll("[data-filter-end]").forEach((el) => { saved[el.dataset.filterEnd + "__end"] = el.value; });
      (section.widgets.filters || []).forEach((ft) => { if (saved[ft.name] == null) saved[ft.name] = ""; });
      state.filters[sec] = saved;
      state.page[sec] = 1;
      state.focus = 0;
      render();
      return;
    }
    if (e.target.matches && e.target.matches("[data-mini-search]") || (e.target.closest && e.target.closest(".mp-search"))) {
      e.preventDefault();
    }
  }
  function onKey(e) {
    if (state.quick && !e.target.matches("input, textarea, select")) {
      if (e.key === "ArrowUp") { e.preventDefault(); state.quick.index = Math.max(0, state.quick.index - 1); render(); }
      if (e.key === "ArrowDown") { e.preventDefault(); state.quick.index = Math.min(state.quick.rows.length - 1, state.quick.index + 1); render(); }
      if (e.key === "ArrowLeft") { e.preventDefault(); const row = state.quick.rows[state.quick.index]; if (row) { perform("退回", reviewSection().number, row.id, ""); state.quick.rows.splice(state.quick.index, 1); render(); } }
      if (e.key === "ArrowRight") { e.preventDefault(); const row = state.quick.rows[state.quick.index]; if (row) { perform("通过并公开", reviewSection().number, row.id, ""); state.quick.rows.splice(state.quick.index, 1); if (state.quick.index >= state.quick.rows.length) state.quick.index = Math.max(0, state.quick.rows.length - 1); render(); } }
      if (e.key === "Escape") { state.quick = null; render(); }
      return;
    }
    if (e.key === "Escape") {
      if (state.modal) { state.modal = null; render(); return; }
      if (state.drawer) { state.drawer = null; render(); return; }
      if (state.panel) { state.panel = null; render(); return; }
      if (state.sidebar) { state.sidebar = false; render(); }
      return;
    }
    if (e.target.matches("input, textarea, select")) {
      if (e.key === "Enter" && e.target.dataset.miniSearch != null) {
        e.preventDefault();
        const q = e.target.value.trim();
        if (!q) { toast("空白不会发起检索，也不会写入历史。"); return; }
        state.miniQ = q;
        state.submittedQ = q;
        state.store.ui.history = [q].concat((state.store.ui.history || []).filter((x) => x !== q)).slice(0, historyLimit());
        persist();
        location.hash = "#/mini/7.7?q=" + encodeURIComponent(q);
      }
      return;
    }
    if (!state.listRows || !state.listRows.length || state.drawer || state.modal) return;
    if (!nodeText(state.model.byId["6.1"]).includes("J/K")) return;
    if (e.key === "j" || e.key === "J") { state.focus = Math.min(state.listRows.length - 1, state.focus + 1); render(); }
    if (e.key === "k" || e.key === "K") { state.focus = Math.max(0, state.focus - 1); render(); }
    if (e.key === "Enter" && state.listRows[state.focus]) {
      e.preventDefault();
      openDrawer(state.listSec, state.listRows[state.focus].id, "view");
    }
  }

  function bind() {
    const app = document.getElementById("app");
    app.addEventListener("click", onClick);
    app.addEventListener("change", onChange);
    app.addEventListener("input", onInput);
    app.addEventListener("submit", onSubmit);
    app.addEventListener("compositionstart", (e) => { if (e.target.dataset) { e.target.dataset.composing = "1"; state.miniComposing = true; } });
    app.addEventListener("compositionend", (e) => {
      if (e.target.dataset) e.target.dataset.composing = "";
      state.miniComposing = false;
      if (e.target.dataset && e.target.dataset.miniSearch != null) {
        state.miniQ = e.target.value;
        const box = document.getElementById("mp-suggest");
        if (box) {
          box.innerHTML = suggestInner();
          box.hidden = !box.innerHTML.trim();
        }
      }
    });
    document.addEventListener("keydown", onKey);
    window.addEventListener("hashchange", () => { state.sidebar = false; render(); });
  }

  async function boot() {
    const app = document.getElementById("app");
    try {
      const [mdRes, helpRes] = await Promise.all([
        fetch(encodeURI(SRS_FILE)),
        fetch(encodeURI(HELP_FILE)),
      ]);
      if (!mdRes.ok) throw new Error("无法读取 " + SRS_FILE + "（" + mdRes.status + "）");
      const md = await mdRes.text();
      state.model = XiaoaiParser.parseSrs(md);
      if (helpRes.ok) state.help = XiaoaiParser.parseSrs(await helpRes.text());
      hydrate();
      bind();
      if (!location.hash) location.hash = "#/";
      render();
    } catch (err) {
      app.innerHTML = `<div class="boot"><div class="boot-error card" style="padding:24px"><h2>没有载入需求文档</h2><p>${esc(err.message || String(err))}</p><p class="hint">请确认需求规格说明书与 index.html 在同一目录，并用网站方式打开（GitHub Pages 或本地静态服务），不要用文件协议拦截请求。</p></div></div>`;
    }
  }

  boot();
})();
