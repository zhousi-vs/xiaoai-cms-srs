/* 晓艾 CMS 原型：从需求规格说明书 Markdown 解析出章节、字段、列表与动作。
   浏览器与 Node 均可加载。不依赖构建步骤。 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (typeof root === "object" && root) root.XiaoaiParser = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function matchHeading(line) {
    const m = /^(#{1,6})\s+(.+?)\s*$/.exec(line);
    if (!m) return null;
    const level = m[1].length;
    const rest = m[2].trim();
    const num = /^(\d+(?:\.\d+)*)[\.、．]?\s+(.+)$/.exec(rest);
    if (num) {
      return { level, number: num[1], title: num[2].trim(), text: rest };
    }
    return { level, number: null, title: rest, text: rest };
  }

  function parseRow(line) {
    let s = line.trim();
    if (s.startsWith("|")) s = s.slice(1);
    if (s.endsWith("|")) s = s.slice(0, -1);
    return s.split("|").map((c) => c.trim());
  }

  function isSepRow(cells) {
    return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c.replace(/\s/g, "")));
  }

  function parseTable(lines) {
    const rows = lines.map(parseRow).filter((r) => r.some((c) => c));
    if (!rows.length) return { type: "table", headers: [], rows: [] };
    const headers = rows[0];
    const body = [];
    for (let i = 1; i < rows.length; i++) {
      if (isSepRow(rows[i])) continue;
      const cells = rows[i].slice();
      while (cells.length < headers.length) cells.push("");
      body.push(cells.slice(0, headers.length));
    }
    return { type: "table", headers, rows: body };
  }

  function classifyLabel(text) {
    let m = /^\*\*([^*]+?)[：:]\*\*\s*(.*)$/.exec(text);
    if (m) return { kind: m[1].trim(), text: (m[2] || "").trim() };
    m = /^\*\*([^*]+)\*\*\s*$/.exec(text);
    if (m) return { kind: m[1].trim(), text: "" };
    m = /^(版本差异|对应业务流程)[：:]\s*(.*)$/.exec(text);
    if (m) return { kind: m[1] === "版本差异" ? "版本差异" : "流程", text: (m[2] || "").trim() };
    return null;
  }

  function parseBlocks(lines) {
    const blocks = [];
    let i = 0;
    while (i < lines.length) {
      if (!lines[i].trim()) {
        i++;
        continue;
      }
      const line = lines[i];
      if (/^```/.test(line.trim())) {
        const code = [];
        i++;
        while (i < lines.length && !/^```/.test(lines[i].trim())) {
          code.push(lines[i]);
          i++;
        }
        if (i < lines.length) i++;
        blocks.push({ type: "code", text: code.join("\n") });
        continue;
      }
      if (line.trim().startsWith("|")) {
        const tableLines = [];
        while (i < lines.length && lines[i].trim().startsWith("|")) {
          tableLines.push(lines[i]);
          i++;
        }
        blocks.push(parseTable(tableLines));
        continue;
      }
      if (/^\s*[-*]\s+/.test(line)) {
        const items = [];
        while (i < lines.length) {
          if (!lines[i].trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && /^\s*[-*]\s+/.test(lines[j])) {
              i = j;
              continue;
            }
            break;
          }
          const im = /^(\s*)[-*]\s+(.*)$/.exec(lines[i]);
          if (!im) break;
          const indent = im[1].replace(/\t/g, "    ").length;
          const text = im[2].trim();
          if (indent >= 2 && items.length) {
            const parent = items[items.length - 1];
            parent.children = parent.children || [];
            parent.children.push({ text, children: [] });
          } else items.push({ text, children: [] });
          i++;
        }
        blocks.push({ type: "ul", items });
        continue;
      }
      if (/^\d+[\.、]\s+/.test(line.trim())) {
        const items = [];
        while (i < lines.length) {
          if (!lines[i].trim()) {
            let j = i + 1;
            while (j < lines.length && !lines[j].trim()) j++;
            if (j < lines.length && /^\d+[\.、]\s+/.test(lines[j].trim())) {
              i = j;
              continue;
            }
            break;
          }
          const im = /^\d+[\.、]\s+(.*)$/.exec(lines[i].trim());
          if (!im) break;
          items.push(im[1].trim());
          i++;
        }
        blocks.push({ type: "ol", items });
        continue;
      }
      const para = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        !lines[i].trim().startsWith("|") &&
        !/^#{1,6}\s/.test(lines[i]) &&
        !/^\s*[-*]\s+/.test(lines[i]) &&
        !/^\d+[\.、]\s+/.test(lines[i].trim())
      ) {
        para.push(lines[i].trim());
        i++;
      }
      const text = para.join("");
      const label = classifyLabel(text);
      if (label) blocks.push({ type: "label", kind: label.kind, text: label.text });
      else blocks.push({ type: "p", text });
    }
    return blocks;
  }

function splitDun(text) {
  const parts = [];
  let buf = "";
  let depth = 0;
  for (const ch of String(text || "")) {
    if (ch === "（" || ch === "(") depth++;
    else if (ch === "）" || ch === ")") depth = Math.max(0, depth - 1);
    if (ch === "、" && depth === 0) {
      if (buf.trim()) parts.push(buf.trim());
      buf = "";
    } else buf += ch;
  }
  if (buf.trim()) parts.push(buf.trim());
  return parts;
}

function splitItems(text) {
  const main = String(text || "").split(/[；;。]/)[0];
  const ref = /^\s*同\s*(\d+(?:\.\d+)*)/.exec(main);
  if (ref) {
    const extra = (String(text).match(/另(?:展示|含|加)([^，,。；;]+)/) || [])[1] || "";
    return {
      ref: ref[1],
      items: extra ? splitDun(extra).filter((s) => s.length <= 40) : [],
      raw: String(text),
    };
  }
  return {
    ref: null,
    items: splitDun(main).filter((s) => s && s.length <= 40),
    raw: String(text),
  };
}

  function quoteOptions(rule) {
    const out = [];
    const re = /「([^」]+)」/g;
    let m;
    while ((m = re.exec(rule))) {
      const q = m[1].trim();
      if (q && q.length <= 18 && !out.includes(q)) out.push(q);
    }
    return out;
  }

function extractOptions(rule) {
  const quoted = quoteOptions(rule).filter((q) => !/待确认/.test(q));
  if (quoted.length >= 2) return quoted;
  const lim = /限([^；。]+)/.exec(rule);
  if (lim && lim[1].includes("、")) {
    return splitDun(lim[1])
      .map((s) => s.replace(/[五六七八九]?类.*/, "").replace(/等.*/, "").trim())
      .filter((s) => s && s.length <= 16);
  }
  const opt = /(?:^|[；;，,])\s*可选([^；。]{0,48})/.exec(rule);
  if (opt && /[、，]/.test(opt[1])) {
    return splitDun(opt[1].replace(/[「」]/g, ""))
      .map((s) => s.trim())
      .filter((s) => s && s.length <= 16);
  }
  const slash = /（([^（）]*[／/][^（）]*)）/.exec(rule);
  if (slash) {
    const parts = slash[1].split(/[／/]/).map((s) => s.trim()).filter((s) => s && s.length <= 12);
    if (parts.length >= 2) return parts;
  }
  if (/图文[、，]笔记[、，]视频/.test(rule)) return ["图文", "笔记", "视频"];
  if (/草稿[／/]已发布[／/]已撤回/.test(rule)) return ["草稿", "已发布", "已撤回"];
  return [];
}

  function isMainListName(name) {
return /主列表|列表列|主分类树表|词表主列表|作者主列表|申请列表|认证记录|来源账号列表|上传与处理列表|关系列表|^资格名单$|受影响作品|素材选择器/.test(
    name
  );
  }

  function isSubtableName(name) {
    return /版本记录|发布流水|挂载子表|引用明细|衍生物明细|审核记录|合并预览|目录变更|待生效|当前生效|分类引用|影响预览|节点侧栏/.test(
      name
    );
  }

  function looksLikeColumns(rule) {
    const parts = splitItems(rule);
    if (parts.ref) return true;
    return parts.items.length >= 3 && parts.items.every((p) => p.length <= 20);
  }

  function isStatusDef(name, rule) {
    if (!/状态/.test(name)) return false;
    return quoteOptions(rule).length >= 2 && !/默认「/.test(rule);
  }

  function isAction(name, rule) {
    const n = name.replace(/\s/g, "");
    if (/0\s*项输入/.test(rule)) return true;
    if (
      /^(批准|退回|退回补正|公开|撤下|恢复|送审|归档|删除|停用|启用|停用／启用|停用\/启用|暂停|暂停／恢复|暂停\/恢复|确认合并|重新授予／撤销|重新授予\/撤销|认证决定|发布／确认变更|发布\/确认变更|通过并公开|补记退回原因|刷新|重试|替换|迁移|撤回|授予|撤销|通过)$/.test(
        n
      )
    )
      return true;
    if (/点击「[^」]{1,12}」/.test(rule) && n.length <= 12 && !/列表|记录|字段/.test(n)) return true;
    return false;
  }

  function isEditableRule(rule) {
    return /必填|选填|必选|下拉|多选|单选|复选框|搜索|多行|≤\s*\d+\s*字|<\s*\d+\s*字/.test(rule);
  }

  function isFilterRow(name, rule, hasMain) {
    if (!hasMain) return false;
    if (name === "筛选" || /^筛选/.test(name)) return true;
    if (/必填|选填|必选|≤\s*\d+\s*字/.test(rule)) return false;
    if (/^(筛选|文本)$/.test(rule.trim())) return true;
    if (/默认「/.test(rule) && rule.length < 80) return true;
    if (rule.length <= 24 && /、/.test(rule) && !/[；;]/.test(rule)) return true;
    if (/日期|区间|起日/.test(name + rule) && rule.length < 80) return true;
    if (/才展示|启用后才/.test(rule) && rule.length < 48) return true;
    return false;
  }

function inferType(name, rule) {
  if (/文件夹/.test(name)) return "text";
  if (/不需手填|由系统写入|由处理结果给出|不得自填/.test(rule)) return "readonly";
  if (/只读/.test(rule) && !/必填|搜索|单选|多选|下拉/.test(rule)) return "readonly";
  if (/复选框/.test(rule) || (/^同步/.test(name) && /勾选|复选/.test(rule + name))) return "checkbox";
  if (/搜索多选/.test(rule) || (/多选/.test(rule) && !/单选/.test(rule))) return "multiselect";
  if (/分类树|树选择/.test(rule) || (/^分类$/.test(name) && /选择/.test(rule))) return "select";
  if (/搜索单选|单选|下拉/.test(rule)) return "select";
  if (/日期/.test(name) || /日期区间|起日/.test(rule)) return "date";
  if (/图集/.test(name)) return "gallery";
  if (/封面|主视频|^文件$|上传|证明|凭证|材料/.test(name)) return "file";
  if (/拖动|上移下移|排序/.test(rule + name) && /顺序/.test(name)) return "text";
  if (/多行/.test(rule) || /正文|简介|摘要|原因|说明|图注|替代文本|处置/.test(name)) return "textarea";
  if (/挂载$/.test(name)) return "mount";
  return "text";
}

function inferRequired(rule) {
  const cleaned = String(rule || "")
    .replace(/何时必填[^，；。]*/g, "")
    .replace(/是否必填[^，；。]*/g, "");
  if (/选填/.test(cleaned) && !/必填|必选/.test(cleaned)) return false;
  if (/勾选.{0,16}必填|时送审必填/.test(cleaned)) return false;
  if (/送审必填|发布前必填|首次保存唯一必填|提交时必填|提交补记时/.test(cleaned)) return true;
  if (/必填|必选/.test(cleaned)) return true;
  if (/送审前至少选\s*1/.test(cleaned)) return true;
  return false;
}

  function maxLen(rule) {
    const m = /[≤<]\s*(\d+)\s*字/.exec(rule) || /不超过\s*(\d+)\s*个?字/.exec(rule);
    return m ? Number(m[1]) : null;
  }

function fieldFrom(name, rule) {
  let type = inferType(name, rule);
  let options = extractOptions(rule);
  if (!options.length && /类型|范围|状态/.test(name)) {
    const main = String(rule || "").split(/[；;。]/)[0];
    const parts = splitDun(main)
      .map((s) => s.replace(/（.*?）/g, "").trim())
      .filter((s) => s && s.length <= 28 && !/不得|不建|^限/.test(s));
    if (parts.length >= 2) options = parts;
  }
  if (type === "text" && options.length >= 2) type = "select";
  const def = defaultOf(rule);
  if (def && options.length && !options.includes(def) && def !== "全部") options = [def].concat(options);
  return {
    name,
    hint: rule,
    required: inferRequired(rule),
    type,
    maxLength: maxLen(rule),
    options,
    editable: type !== "readonly" && (isEditableRule(rule) || type !== "text" || /规则见/.test(rule)),
    readonly: type === "readonly",
  };
}

  function defaultOf(rule) {
    const m = /默认「([^」]+)」/.exec(rule);
    if (m) return m[1];
    if (/默认不限|默认空|初始为空|默认未选/.test(rule)) return "";
    return "";
  }

  function filterFrom(name, rule) {
    let options = extractOptions(rule).filter((o) => o !== "全部");
    const def = defaultOf(rule);
    let type = "text";
    if (/日期/.test(name + rule)) type = "date";
    else if (options.length || /下拉|全部|状态|类型/.test(name + rule)) type = "select";
    if (def && def !== "全部" && !options.includes(def)) options = [def].concat(options);
    return {
      name,
      hint: rule,
      type,
      options,
      defaultValue: def === "全部" ? "" : def,
    };
  }

  function actionFrom(name, rule, sectionTitle) {
    let label = name;
    if ((name === "操作" || name === "确认") && /0\s*项输入/.test(rule)) label = sectionTitle.replace(/（.*?）/g, "").trim();
    const needsReason = /原因/.test(name + rule) && /必填|须非空|去空白后须非空/.test(rule);
    return {
      name: label,
      hint: rule,
      needsReason,
      zeroInput: /0\s*项输入/.test(rule),
      confirm: /撤下|删除|归档|撤回|停用|公开|退回|撤销|合并|迁移/.test(label),
    };
  }

  function inferWidgets(node) {
    const widgets = {
      mainColumns: [],
      hasOperationCol: false,
      subtables: [],
      filters: [],
      fields: [],
      actions: [],
      legends: [],
      workflows: [],
      genericTables: [],
      notes: { comment: "", rules: [], version: "", related: "", flow: "" },
    };
    let ruleMode = false;
    const pendingRefs = [];

    for (let bi = 0; bi < node.blocks.length; bi++) {
      const b = node.blocks[bi];
      if (b.type === "label") {
        if (/功能注释/.test(b.kind)) widgets.notes.comment = b.text;
        else if (/版本差异/.test(b.kind)) widgets.notes.version = b.text;
        else if (/关联功能/.test(b.kind)) widgets.notes.related = b.text;
        else if (b.kind === "流程") widgets.notes.flow = b.text;
        ruleMode = /需求描述|展示规则|功能注释/.test(b.kind);
        continue;
      }
      if ((b.type === "ol" || b.type === "ul") && ruleMode) {
        const texts = b.type === "ol" ? b.items : b.items.map((it) => it.text);
        widgets.notes.rules.push(...texts);
        continue;
      }
      if (b.type === "p") ruleMode = false;
      if (b.type !== "table") continue;

      const headers = b.headers || [];
      const joined = headers.join("");
      if (/当前状态/.test(joined) && /动作/.test(joined) || /读者状态/.test(joined)) {
        widgets.workflows.push({ caption: widgets.notes.flow || "流程", headers, rows: b.rows });
        continue;
      }
      if (headers.some((h) => /场景/.test(h)) && headers.some((h) => /处理/.test(h))) {
        widgets.genericTables.push({ headers, rows: b.rows, role: "exception" });
        continue;
      }
      const isField = headers[0] === "字段" || (headers.includes("字段") && headers.some((h) => /规则|说明/.test(h)));
      if (!isField) {
        widgets.genericTables.push({ headers, rows: b.rows, role: "table" });
        continue;
      }

      const body = b.rows.map((cells) => ({ name: cells[0] || "", rule: cells[1] || "" }));
      const hasMain = body.some((r) => isMainListName(r.name) || (isSubtableName(r.name) && looksLikeColumns(r.rule) && /主/.test(r.name)));
      const hasNamedMain = body.some((r) => isMainListName(r.name));

      body.forEach((r) => {
        const name = r.name.trim();
        const rule = r.rule.trim();
        if (!name) return;
        if (isMainListName(name) || (!hasNamedMain && !isSubtableName(name) && looksLikeColumns(rule) && /列表|选择器|目录作品|树表/.test(name))) {
          const parsed = splitItems(rule);
          if (!widgets.mainColumns.length) {
            widgets.mainColumns = parsed.items.slice();
            widgets.hasOperationCol = widgets.mainColumns.includes("操作");
            if (parsed.ref) pendingRefs.push({ target: "main", ref: parsed.ref, group: name, extra: parsed.items, raw: parsed.raw });
          } else {
            widgets.subtables.push({ name, columns: parsed.items, ref: parsed.ref, raw: parsed.raw });
          }
          return;
        }
        if (isSubtableName(name) || (/列表|明细|记录|流水|预览|目录/.test(name) && looksLikeColumns(rule))) {
          const parsed = splitItems(rule);
          widgets.subtables.push({ name, columns: parsed.items, ref: parsed.ref, raw: rule, extra: parsed.items });
          if (parsed.ref) pendingRefs.push({ target: "sub", ref: parsed.ref, group: name, extra: parsed.items, raw: rule, subName: name });
          return;
        }
        if (isAction(name, rule)) {
          widgets.actions.push(actionFrom(name, rule, node.title));
          return;
        }
        if (isStatusDef(name, rule)) {
          widgets.legends.push({ name, options: quoteOptions(rule), hint: rule });
          return;
        }
        if (name === "筛选" || /^筛选/.test(name)) {
          const parsed = splitItems(rule);
          const short = parsed.items.filter((item) => item.length <= 18);
          if (short.length >= 1 && short.length === parsed.items.length) {
            short.forEach((item) => {
              const paren = /^(.+?)（([^）]+)）$/.exec(item);
              const label = paren ? paren[1] : item;
              const localRule = paren ? paren[2] : "筛选";
              const filter = filterFrom(label, localRule);
              if (paren && !filter.options.length) {
                filter.options = paren[2].split(/[／/、，]/).map((s) => s.trim()).filter((s) => s && s.length <= 12);
                if (filter.options.length) filter.type = "select";
              }
              widgets.filters.push(filter);
            });
          } else {
            widgets.fields.push({ ...fieldFrom(name, rule), editable: false, specOnly: true });
          }
          return;
        }
        if (isFilterRow(name, rule, hasNamedMain)) {
          if (rule.trim() === "筛选" && name.includes("、")) {
            name.split("、").map((s) => s.trim()).filter(Boolean).forEach((part) => {
              widgets.filters.push(filterFrom(part, "筛选"));
            });
          } else widgets.filters.push(filterFrom(name, rule));
          return;
        }
        if (!hasNamedMain || isEditableRule(rule) || /规则见/.test(rule)) {
          if (name.includes("、") && name.length <= 40) {
            const parts = name.split("、").map((s) => s.trim()).filter((s) => s && s.length <= 12);
            if (parts.length >= 2 && parts.length <= 8) {
              parts.forEach((part) => widgets.fields.push(fieldFrom(part, rule)));
              return;
            }
          }
          widgets.fields.push(fieldFrom(name, rule));
          return;
        }
        widgets.fields.push({ ...fieldFrom(name, rule), editable: false, specOnly: true });
      });
    }

    widgets._pendingRefs = pendingRefs;
    const editable = widgets.fields.filter((f) => f.editable && !f.specOnly);
    if (/[↑↓←→]/.test(widgets.fields.map((f) => f.name).join(""))) node.pageType = "quickreview";
    else if (widgets.mainColumns.length >= 2) node.pageType = "list";
    else if (editable.length >= 2 && editable.length >= Math.max(1, widgets.fields.length) * 0.45) node.pageType = "form";
    else if (widgets.actions.length && editable.length === 0) node.pageType = "action";
    else node.pageType = "spec";
    return widgets;
  }

  function walk(node, fn) {
    fn(node);
    (node.children || []).forEach((c) => walk(c, fn));
  }

  function parseSrs(markdown) {
    const text = String(markdown || "").replace(/\r\n/g, "\n");
    const lines = text.split("\n");
    const root = { level: 0, number: null, title: "", children: [], blocks: [], parentNumber: null };
    const stack = [{ level: 0, node: root }];
    let current = root;
    let buf = [];
    let docTitle = "";

    function flush() {
      current.blocks = parseBlocks(buf);
      buf = [];
    }

    for (let i = 0; i < lines.length; i++) {
      if (/^```/.test(lines[i])) {
        buf.push(lines[i]);
        i++;
        while (i < lines.length && !/^```/.test(lines[i])) {
          buf.push(lines[i]);
          i++;
        }
        if (i < lines.length) buf.push(lines[i]);
        continue;
      }
      const h = matchHeading(lines[i]);
      if (!h) {
        buf.push(lines[i]);
        continue;
      }
      flush();
      const node = {
        level: h.level,
        number: h.number,
        title: h.title,
        text: h.text,
        children: [],
        blocks: [],
        parentNumber: null,
      };
      while (stack.length && stack[stack.length - 1].level >= h.level) stack.pop();
      const parent = stack[stack.length - 1].node;
      parent.children.push(node);
      node.parentNumber = parent.number || null;
      stack.push({ level: h.level, node });
      current = node;
      if (!docTitle && !h.number) docTitle = h.title;
    }
    flush();

    const byId = {};
    const order = [];
    walk(root, (n) => {
      if (n.number) {
        n.widgets = inferWidgets(n);
        n.anchor = "sec-" + n.number.replace(/\./g, "-");
        byId[n.number] = n;
        order.push(n);
      } else {
        n.widgets = inferWidgets(n);
        n.anchor = "";
      }
    });

    resolveRefs(byId);
    enrichFromRefs(byId);

    const preamble = root.children[0] && !root.children[0].number ? root.children[0] : null;
    const chapters = root.children.filter((n) => n.number && n.number.indexOf(".") === -1);

    return {
      docTitle: docTitle || (preamble && preamble.title) || "需求规格说明书",
      preamble,
      chapters,
      byId,
      order,
      root,
      modules: groupMajor(order, "6"),
      miniPages: groupMajor(order, "7"),
    };
  }

  function groupMajor(order, major) {
    const mods = [];
    const index = {};
    order.forEach((n) => {
      if (!n.number || n.number.split(".")[0] !== major) return;
      const parts = n.number.split(".");
      if (parts.length === 2) {
        const mod = { node: n, children: [] };
        mods.push(mod);
        index[n.number] = mod;
      }
    });
    order.forEach((n) => {
      if (!n.number || n.number.split(".")[0] !== major) return;
      const parts = n.number.split(".");
      if (parts.length < 3) return;
      const mid = parts[0] + "." + parts[1];
      if (!index[mid]) {
        const phantom = {
          node: {
            number: mid,
            title: n.title,
            level: 2,
            blocks: [],
            widgets: emptyWidgets(),
            pageType: "spec",
            anchor: "sec-" + mid.replace(/\./g, "-"),
            children: [],
            text: mid,
          },
          children: [],
          phantom: true,
        };
        mods.push(phantom);
        index[mid] = phantom;
      }
      index[mid].children.push(n);
    });
    return mods;
  }

  function emptyWidgets() {
    return {
      mainColumns: [],
      hasOperationCol: false,
      subtables: [],
      filters: [],
      fields: [],
      actions: [],
      legends: [],
      workflows: [],
      genericTables: [],
      notes: { comment: "", rules: [], version: "", related: "", flow: "" },
    };
  }

  function resolveRefs(byId) {
    Object.keys(byId).forEach((id) => {
      const node = byId[id];
      (node.widgets.subtables || []).forEach((sub) => {
        if (!sub.ref) return;
        const src = findGroupColumns(byId[sub.ref], sub.name);
        if (src && src.length) sub.columns = src.concat(sub.extra || sub.columns || []).filter(unique);
      });
      (node.widgets._pendingRefs || []).forEach((p) => {
        const srcNode = byId[p.ref];
        const src = findGroupColumns(srcNode, p.group) || (srcNode && srcNode.widgets.mainColumns) || [];
        const cols = src.concat(p.extra || []).filter(unique);
        if (p.target === "main" && cols.length) {
          node.widgets.mainColumns = cols;
          node.widgets.hasOperationCol = cols.includes("操作");
          if (node.widgets.mainColumns.length >= 2) node.pageType = "list";
        }
        if (p.target === "sub") {
          const sub = node.widgets.subtables.find((s) => s.name === p.subName);
          if (sub) sub.columns = cols;
        }
      });
    });
  }

  function unique(v, i, a) {
    return v && a.indexOf(v) === i;
  }

  function findGroupColumns(node, groupName) {
    if (!node || !node.widgets) return null;
    if (groupName && /版本记录/.test(groupName)) {
      const sub = (node.widgets.subtables || []).find((s) => /版本记录/.test(s.name));
      if (sub && sub.columns.length) return sub.columns.slice();
    }
    if (isMainListName(groupName || "") && node.widgets.mainColumns.length) return node.widgets.mainColumns.slice();
    const sub = (node.widgets.subtables || []).find((s) => s.name === groupName);
    if (sub && sub.columns.length) return sub.columns.slice();
    return null;
  }

  function enrichFromRefs(byId) {
    Object.keys(byId).forEach((id) => {
      const node = byId[id];
      node.widgets.fields.forEach((field) => {
        const refs = [];
        const re = /(\d+\.\d+(?:\.\d+)?)/g;
        let m;
        const hay = field.hint || "";
        while ((m = re.exec(hay))) refs.push(m[1]);
        refs.forEach((ref) => {
          const src = byId[ref];
          if (!src) return;
          const pool = [src].concat(src.children || []);
          pool.forEach((n) => {
            if (!n.widgets) return;
            const hit = n.widgets.fields.find((f) => f.name === field.name);
            if (!hit) return;
            if (!field.options.length && hit.options.length) field.options = hit.options.slice();
            if (field.type === "text" && hit.type !== "text" && hit.type !== "readonly") field.type = hit.type;
            if (!field.required && hit.required && !/何时必填|待确认/.test(hit.hint || "")) field.required = true;
            if (hit.hint && field.hint.indexOf(hit.hint) === -1) field.hint = (field.hint + " " + hit.hint).trim();
          });
        });
      });
    });
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c]));
  }

  function renderInline(s) {
    let t = escapeHtml(s);
    t = t.replace(/待确认/g, '<span class="tbd">待确认</span>');
    t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
    t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
    t = t.replace(/(^|[\s（(])(https?:\/\/[^\s<）)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
    return t;
  }

  return {
    parseSrs,
    parseBlocks,
    escapeHtml,
    renderInline,
    matchHeading,
    splitItems,
    extractOptions,
  };
});
