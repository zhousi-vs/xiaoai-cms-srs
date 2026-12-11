import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const mdPath = path.join(root, "【晓艾】内容管理系统_需求规格说明书_V1.0.1.md");
const htmlPath = path.join(root, "public/doc/index.html");
const md = fs.readFileSync(mdPath, "utf8").replace(/\r\n/g, "\n");
const previous = fs.readFileSync(htmlPath, "utf8");
const style = previous.match(/<style>[\s\S]*?<\/style>/)[0];
const script = previous.match(/<script>[\s\S]*?<\/script>/)[0];

function escapeHtml(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inline(value) {
  let text = escapeHtml(value);
  text = text.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  text = text.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  text = text.replace(/`([^`]+)`/g, "<code>$1</code>");
  text = text.replace(/待确认/g, '<span class="tbd">待确认</span>');
  return text;
}

function headingId(text) {
  const numbered = text.match(/^(\d+(?:\.\d+)*)/);
  if (numbered) return `sec-${numbered[1].replaceAll(".", "-")}`;
  if (text.startsWith("修订记录")) return "sec-changelog";
  return `sec-${text.replace(/\s+/g, "-").slice(0, 24)}`;
}

const lines = md.split("\n");
const headings = [];
let title = "";
const blocks = [];
let i = 0;
let seenTitle = false;

function takeTable(start) {
  const rows = [];
  let cursor = start;
  while (cursor < lines.length && lines[cursor].trim().startsWith("|")) {
    const cells = lines[cursor].trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
    rows.push(cells);
    cursor += 1;
  }
  const body = rows.filter((row) => !row.every((cell) => /^:?-+:?$/.test(cell)));
  return { rows: body, next: cursor };
}

while (i < lines.length) {
  const line = lines[i];
  const heading = /^(#{1,4})\s+(.*)$/.exec(line);
  if (heading) {
    const level = heading[1].length;
    const text = heading[2].trim();
    if (!seenTitle && level === 1) {
      title = text;
      seenTitle = true;
      i += 1;
      const front = [];
      while (i < lines.length && !/^#{1,4}\s+/.test(lines[i])) {
        if (lines[i].trim()) front.push(lines[i].trim());
        i += 1;
      }
      blocks.push({ type: "front", lines: front });
      continue;
    }
    const id = headingId(text);
    headings.push({ level, text, id });
    blocks.push({ type: "h", level, text, id });
    i += 1;
    continue;
  }
  if (line.trim().startsWith("|")) {
    const table = takeTable(i);
    blocks.push({ type: "table", rows: table.rows });
    i = table.next;
    continue;
  }
  if (/^\s*[-*]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
    const items = [];
    while (i < lines.length && (/^\s*[-*]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]))) {
      const match = /^(\s*)(?:[-*]|\d+\.)\s+(.*)$/.exec(lines[i]);
      items.push({ depth: Math.floor(match[1].length / 2), text: match[2], ordered: /^\s*\d+\./.test(lines[i]) });
      i += 1;
    }
    blocks.push({ type: "list", items });
    continue;
  }
  if (!line.trim()) {
    i += 1;
    continue;
  }
  const para = [line.trim()];
  i += 1;
  while (i < lines.length && lines[i].trim() && !/^#{1,4}\s+/.test(lines[i]) && !lines[i].trim().startsWith("|") && !/^\s*[-*]\s+/.test(lines[i]) && !/^\s*\d+\.\s+/.test(lines[i])) {
    para.push(lines[i].trim());
    i += 1;
  }
  blocks.push({ type: "p", text: para.join("") });
}

function renderList(items) {
  const renderRange = (start, depth, ordered) => {
    let html = ordered ? "<ol>" : "<ul>";
    let cursor = start;
    while (cursor < items.length && items[cursor].depth >= depth) {
      if (items[cursor].depth > depth) {
        cursor += 1;
        continue;
      }
      const item = items[cursor];
      cursor += 1;
      let child = "";
      if (cursor < items.length && items[cursor].depth > depth) {
        const nested = renderRange(cursor, items[cursor].depth, items[cursor].ordered);
        child = nested.html;
        cursor = nested.next;
      }
      html += `<li>\n${inline(item.text)}\n${child}</li>`;
    }
    html += ordered ? "</ol>" : "</ul>";
    return { html, next: cursor };
  };
  return renderRange(0, items[0].depth, items[0].ordered).html;
}

function renderTable(rows) {
  if (!rows.length) return "";
  const [head, ...body] = rows;
  const klass = head.length === 2 ? "kv" : "";
  const th = head.map((cell) => `<th>${inline(cell)}</th>`).join("");
  const trs = body.map((row) => `<tr>${row.map((cell) => `<td>${inline(cell)}</td>`).join("")}</tr>`).join("\n");
  return `<div class="tbl-wrap"><table class="${klass}"><thead><tr>${th}</tr></thead><tbody>\n${trs}\n</tbody></table></div>`;
}

let article = `<h1 class="doc-title" id="top">${inline(title)}</h1>\n`;
for (const block of blocks) {
  if (block.type === "front") {
    article += `<div class="frontmatter">${block.lines.map((line) => `<div class="fm-row">${inline(line)}</div>`).join("")}</div>\n`;
  } else if (block.type === "h") {
    const tag = `h${block.level}`;
    article += `<${tag} id="${block.id}">${inline(block.text)}<a class="anchor" href="#${block.id}" aria-label="链接到本节">#</a></${tag}>\n`;
  } else if (block.type === "p") {
    const label = /^\*\*[^*]+\*\*$/.test(block.text);
    article += label ? `<p class="sublabel">${inline(block.text)}</p>\n` : `<p>${inline(block.text)}</p>\n`;
  } else if (block.type === "list") {
    article += `${renderList(block.items)}\n`;
  } else if (block.type === "table") {
    article += `${renderTable(block.rows)}\n`;
  }
}

function renderToc(items) {
  const rootList = [];
  const stack = [{ level: 0, children: rootList }];
  for (const item of items) {
    while (stack.length > 1 && stack[stack.length - 1].level >= item.level) stack.pop();
    const node = { ...item, children: [] };
    stack[stack.length - 1].children.push(node);
    stack.push(node);
  }
  const walk = (nodes) => `<ul>${nodes.map((node) => `<li data-lvl="${node.level}"><div class="ti"><span class="tg"></span><a href="#${node.id}">${escapeHtml(node.text)}</a></div>${node.children.length ? walk(node.children) : ""}</li>`).join("")}</ul>`;
  return walk(rootList);
}

const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>${style}</head>
<body>
<button id="menuBtn" aria-label="打开目录">☰ 目录</button>
<div id="overlay"></div>
<aside id="sidebar">
  <div class="sb-head"><div class="sb-title">${escapeHtml(title)}</div>
  <div class="search"><input id="q" type="search" placeholder="搜索标题或正文…" autocomplete="off"><span id="qinfo"></span></div>
  <div class="sb-tools"><button id="expandAll">全部展开</button><button id="collapseAll">全部收起</button></div></div>
  <nav id="toc">${renderToc(headings)}</nav>
</aside>
<main id="main"><article id="content">
${article}</article></main>
<button id="toTop" aria-label="回到顶部">↑</button>
${script}
</body></html>
`;

fs.writeFileSync(htmlPath, html);
console.log(`doc html headings ${headings.length} bytes ${html.length}`);
