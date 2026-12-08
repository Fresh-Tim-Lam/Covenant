import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { parseDocument } from "@covenant/core";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

function contactDoc(): CovenantDoc {
  const file = "examples/atom-contact.cvn.yaml";
  const parsed = parseDocument(readFileSync(file, "utf8"), file);
  return parsed.doc!;
}

function boot(): { window: JSDOM["window"]; document: Document } {
  const d = contactDoc();
  const l = layout(d);
  const html = renderHtml([{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }]);
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
  return { window: dom.window, document: dom.window.document };
}

function click(w: JSDOM["window"], el: Element): void {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
}

describe("contact 关系 viewer 显示（P1-1）", () => {
  it("contact 可悬停/点击：无段热区，点击开整边窗口", () => {
    const { window: w, document: d } = boot();
    const g = d.querySelector('.edge.contact[data-id="r.contact"]');
    expect(g).not.toBeNull();
    expect(g!.querySelectorAll(".seg-hit")).toHaveLength(0);
    expect(g!.querySelector(".contact-mark")).not.toBeNull();

    g!.dispatchEvent(new w.Event("pointerenter", { bubbles: true }));
    expect(d.querySelector('.cvn-win[data-kind="relation"]')).not.toBeNull();

    click(w, g!.querySelector(".contact-hit")!);
    const win = d.querySelector('.cvn-win[data-kind="relation"]');
    expect(win).not.toBeNull();
    expect(win!.hasAttribute("data-segment")).toBe(false);
    const text = win!.textContent ?? "";
    expect(text).toContain("relates");
    expect(text).toContain("同层模块贴边");
    expect(text).toContain("contact");
    expect(text).toContain("planned");
    expect(text).toContain("alignment");
  });

  it("contact 关系仍可点击，line 关系不回归（普通边已有 path/段热区）", () => {
    const d = contactDoc();
    d.relations!.push({
      id: "r.line",
      kind: "depends-on",
      from: "e.order",
      to: "e.pay",
      summary: "普通线回归",
    });
    const l = layout(d);
    const html = renderHtml([{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }]);
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const w = dom.window;
    const dd = w.document;
    const line = dd.querySelector('.edge[data-id="r.line"]');
    expect(line).not.toBeNull();
    expect(line!.querySelectorAll(".seg-hit").length).toBeGreaterThan(0);
    expect(line!.querySelector('path[marker-end="url(#cvn-arrow)"]')).not.toBeNull();
    expect(dd.querySelector('.edge.contact[data-id="r.contact"] .seg-hit')).toBeNull();
  });
});
