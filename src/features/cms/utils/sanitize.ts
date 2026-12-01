const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ul",
  "ol",
  "li",
  "a",
  "img",
  "h1",
  "h2",
  "h3",
  "h4",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "div",
  "span",
  "hr",
  "figure",
  "figcaption",
]);

const DROP_CONTENT = new Set([
  "script",
  "iframe",
  "object",
  "embed",
  "style",
  "form",
  "video",
  "audio",
  "input",
  "button",
  "select",
  "textarea",
  "canvas",
  "noscript",
  "noembed",
  "noframes",
  "plaintext",
  "template",
  "xmp",
]);

const VOID_TAGS = new Set(["br", "hr", "img"]);

const ATTRIBUTES_BY_TAG = new Map<string, ReadonlySet<string>>([
  ["a", new Set(["href"])],
  ["img", new Set(["src", "alt", "width", "height"])],
  ["td", new Set(["colspan", "rowspan"])],
  ["th", new Set(["colspan", "rowspan", "scope"])],
]);

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function safeUrl(value: string, isLink: boolean): string | null {
  const url = value.trim();
  if (/[\u0000-\u001F\u007F]/.test(url)) return null;
  if (url.startsWith("//")) return `https:${url}`;
  if (/^https?:\/\//i.test(url) || (isLink && /^(mailto|tel):/i.test(url))) return url;
  return null;
}

/** Rebuild display-only HTML from parsed nodes before passing it to the WebView. */
export function sanitizeCmsHtml(html: string): string {
  if (!html) return "";
  const fragment = parseFragment(html);
  const pending: (DefaultTreeAdapterTypes.ChildNode | string)[] = fragment.childNodes.slice().reverse();
  const output: string[] = [];

  while (pending.length > 0) {
    const node = pending.pop()!;
    if (typeof node === "string") {
      output.push(node);
      continue;
    }
    if (defaultTreeAdapter.isTextNode(node)) {
      output.push(escapeHtml(node.value));
      continue;
    }
    if (!defaultTreeAdapter.isElementNode(node) || node.namespaceURI !== htmlNamespace.NS.HTML) continue;

    const tag = node.tagName;
    if (DROP_CONTENT.has(tag)) continue;
    if (ALLOWED_TAGS.has(tag)) {
      const allowedAttributes = ATTRIBUTES_BY_TAG.get(tag);
      output.push(`<${tag}`);
      for (const attr of node.attrs) {
        if (attr.namespace || (attr.name !== "title" && !allowedAttributes?.has(attr.name))) continue;
        const value = attr.name === "href" || attr.name === "src"
          ? safeUrl(attr.value, attr.name === "href")
          : attr.value;
        if (value !== null) output.push(` ${attr.name}="${escapeHtml(value)}"`);
      }
      output.push(">");
      if (VOID_TAGS.has(tag)) continue;
      pending.push(`</${tag}>`);
    }
    for (let index = node.childNodes.length - 1; index >= 0; index--) {
      pending.push(node.childNodes[index]!);
    }
  }

  return output.join("");
}
import { defaultTreeAdapter, html as htmlNamespace, parseFragment, type DefaultTreeAdapterTypes } from "parse5";

