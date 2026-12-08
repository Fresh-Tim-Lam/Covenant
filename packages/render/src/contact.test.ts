import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDocument } from "@covenant/core";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { contactMarker } from "./contact";
import { renderSvg } from "./index";

/** contact 关系静态渲染：不画线、画接触标记；line 关系不回归。 */

function loadContact(): CovenantDoc {
  const file = "examples/atom-contact.cvn.yaml";
  const parsed = parseDocument(readFileSync(file, "utf8"), file);
  expect(parsed.findings, "示例应 check 0/0").toEqual([]);
  return parsed.doc!;
}

describe("contact 关系渲染（P1-1）", () => {
  it("contact 关系不画线：SVG 无整条 path/marker，只有接触标记", () => {
    const d = loadContact();
    const svg = renderSvg(d, layout(d));
    expect(svg).toContain('class="edge contact" data-id="r.contact" data-representation="contact"');
    expect(svg).toContain('class="contact-mark"');
    expect(svg).not.toContain('marker-end="url(#cvn-arrow)"');
    // contact 组内只能是命中圆 + 接触刻线 path，不得有完整路径的普通边 path
    const g = /<g class="edge contact"[^>]*>([\s\S]*?)<\/g>/.exec(svg)?.[1] ?? "";
    expect(g).toContain("contact-hit");
    expect(g).not.toContain('stroke-width="1.6"');
    expect(g).not.toContain("marker-end");
  });

  it("contact 标记位于两元素之间，且与 junction 圆点区分（双刻线非圆点）", () => {
    const d = loadContact();
    const l = layout(d);
    const svg = renderSvg(d, l);
    const g = /<g class="edge contact"[^>]*>([\s\S]*?)<\/g>/.exec(svg)?.[1] ?? "";
    expect(g).toContain('stroke="#7c3aed"');
    expect(g).not.toContain('r="6"');
    const edge = l.edges.find((e) => e.id === "r.contact")!;
    const a = edge.points[0]!, b = edge.points[edge.points.length - 1]!;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    expect(g).toContain(`cx="${Math.round(mx * 100) / 100}"`);
    expect(g).toContain(`cy="${Math.round(my * 100) / 100}"`);
  });

  it("line 关系保持原样（普通边 path + marker 仍渲染）", () => {
    const d = loadContact();
    d.relations!.push({
      id: "r.line",
      kind: "depends-on",
      from: "e.order",
      to: "e.pay",
      summary: "普通线关系（回归）",
    });
    const svg = renderSvg(d, layout(d));
    expect(svg).toContain('class="edge" data-id="r.line"');
    expect(svg).toMatch(/<g class="edge" data-id="r.line">[\s\S]*marker-end="url\(#cvn-arrow\)"/);
    expect(svg).toContain('class="edge contact" data-id="r.contact"');
  });

  it("contactMarker 输出确定性且不含完整折线", () => {
    const a = contactMarker([{ x: 0, y: 0 }, { x: 10, y: 0 }], "r.x");
    expect(a).toBe(contactMarker([{ x: 0, y: 0 }, { x: 10, y: 0 }], "r.x"));
    expect(a).toContain("M2,-4");
    expect(a).toContain("M8,-4");
  });
});
