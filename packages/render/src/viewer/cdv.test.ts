import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc, ViewDef } from "@covenant/core";
import { layout } from "@covenant/layout";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

/**
 * CDV B2 viewer 投影验收（jsdom，走 renderHtml 产出的真实页面脚本）：
 *   - 层级切换（view.x-layer → 顶部选择器 → 切换 view）
 *   - Inspector 双区（Design Intent / Implementation Projection）
 *   - alignment 徽章（节点角标）
 *   - relation.props.duration → 线型
 *   - props.closeReason → 当前视图隐藏 / 历史视图（x-include-closed）显示
 */

function viewOf(id: string, title: string, x: Record<string, unknown>): ViewDef {
  return { id, title, ...x } as unknown as ViewDef;
}

function docA(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/cdv-a",
    profile: "c4-container@1",
    meta: { title: "L0 视图", purpose: "p", non_goals: [] },
    elements: [
      {
        id: "e.a",
        kind: "container",
        name: "服务 A",
        summary: "做 A",
        tech: "TS",
        evidence: [{ kind: "code", path: "src/a.ts" }],
      },
      { id: "e.b", kind: "container", name: "服务 B", summary: "做 B", tech: "TS", impl_status: "planned" },
      { id: "e.c", kind: "datastore", name: "存储 C", summary: "存 C", tech: "PG", props: { storage_kind: "rdbms" } },
    ],
    relations: [
      {
        id: "r.ab",
        kind: "calls",
        from: "e.a",
        to: "e.b",
        summary: "调 B",
        props: { duration: "ephemeral" },
        evidence: [{ kind: "code", path: "src/ab.ts" }],
      },
      { id: "r.bc", kind: "calls", from: "e.b", to: "e.c", summary: "调 C", props: { closeReason: "已废弃" } },
    ],
    views: [viewOf("v.l0", "L0 视图", { "x-layer": "L0" })],
    annotations: [
      {
        id: "a.01JAYCDVTEST000000001",
        target: { kind: "element", id: "e.a" },
        type: "conflict",
        severity: "high",
        title: "设计与实现冲突",
        body: "设计说异步，实现是同步",
        status: "open",
        author: "human:me",
        created: "2026-12-07T00:00:00Z",
      },
    ],
  };
}

function docB(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/cdv-b",
    profile: "c4-container@1",
    meta: { title: "L1 历史视图", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "A1", summary: "s", tech: "TS" },
      { id: "e.b", kind: "container", name: "B1", summary: "s", tech: "TS" },
    ],
    relations: [
      { id: "r.ab", kind: "calls", from: "e.a", to: "e.b", summary: "调 B", props: { closeReason: "已废弃" } },
    ],
    views: [viewOf("v.l1", "L1 历史视图", { "x-layer": "L1", "x-include-closed": true })],
  };
}

interface Booted {
  window: JSDOM["window"];
  document: Document;
}

function boot(): Booted {
  const ds = [docA(), docB()];
  const views = ds.map((d) => {
    const l = layout(d);
    return { doc: d, svg: renderSvg(d, l), layout: l };
  });
  const html = renderHtml(views);
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
  const w = dom.window;
  w.alert = (() => undefined) as unknown as typeof w.alert;
  return { window: w, document: w.document };
}

function click(w: JSDOM["window"], el: Element): void {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
}

async function tick(): Promise<void> {
  await new Promise((r) => setTimeout(r, 20));
}

function visibleSection(d: Document): Element {
  const secs = Array.from(d.querySelectorAll("section.doc"));
  const vis = secs.find((s) => !(s as HTMLElement).hidden);
  expect(vis, "应有一个可见 section").toBeTruthy();
  return vis!;
}

describe("CDV：层级切换", () => {
  it("顶部出现层级选择器，按钮数 = 视图层级数", async () => {
    const { document } = boot();
    await tick();
    const bar = document.getElementById("cdv-layers");
    expect(bar).toBeTruthy();
    const btns = bar!.querySelectorAll(".cdv-layer-btn");
    expect(btns.length).toBe(2);
    expect(Array.from(btns).map((b) => b.textContent)).toEqual(["L0", "L1"]);
  });

  it("点击层级按钮切换到对应视图", async () => {
    const { window, document } = boot();
    await tick();
    const btn = document.querySelector('.cdv-layer-btn[data-layer="L1"]')!;
    click(window, btn);
    await tick();
    const sec = visibleSection(document);
    expect(sec.getAttribute("data-doc")).toContain("t/cdv-b");
  });
});

describe("CDV：alignment 徽章", () => {
  it("可见视图的节点有徽章，状态与 alignment 一致", async () => {
    const { document } = boot();
    await tick();
    const sec = visibleSection(document);
    const badges = sec.querySelectorAll(".cvn-cdv-badge");
    expect(badges.length).toBeGreaterThanOrEqual(3); // e.a / e.b / e.c（边徽章在 jsdom 中可能因 getTotalLength 缺失跳过）
    const aBadge = sec.querySelector('.node[data-id="e.a"] .cvn-cdv-badge')!;
    expect(aBadge.getAttribute("data-align")).toBe("drifted"); // open conflict 批注
    const bBadge = sec.querySelector('.node[data-id="e.b"] .cvn-cdv-badge')!;
    expect(bBadge.getAttribute("data-align")).toBe("planned");
    const cBadge = sec.querySelector('.node[data-id="e.c"] .cvn-cdv-badge')!;
    expect(cBadge.getAttribute("data-align")).toBe("unknown"); // 无实现证据
  });
});

describe("CDV：Inspector 双区", () => {
  it("点选元素后窗口含 Design Intent 与 Implementation Projection 两区", async () => {
    const { window, document } = boot();
    await tick();
    const sec = visibleSection(document);
    const node = sec.querySelector('.node[data-id="e.a"]')!;
    click(window, node);
    await tick();
    const win = document.querySelector(".cvn-win:not([hidden])")!;
    expect(win).toBeTruthy();
    const intent = win.querySelector(".cdv-intent");
    const impl = win.querySelector(".cdv-impl");
    expect(intent).toBeTruthy();
    expect(impl).toBeTruthy();
    expect(intent!.textContent).toContain("做 A"); // summary
    expect(intent!.textContent).toContain("设计与实现冲突"); // human 批注
    expect(impl!.textContent).toContain("drifted");
    expect(impl!.textContent).toContain("src/a.ts"); // evidence
  });
});

describe("CDV：duration 线型与 closeReason", () => {
  it("ephemeral 关系为虚线；closeReason 关系在当前视图隐藏", async () => {
    const { document } = boot();
    await tick();
    const sec = visibleSection(document);
    const durEdge = sec.querySelector('.edge[data-id="r.ab"]')!;
    expect(durEdge.classList.contains("cvn-dur-ephemeral")).toBe(true);
    const path = durEdge.querySelector("path")!;
    expect((path as SVGPathElement).style.strokeDasharray).toBe("7 4");

    const closedEdge = sec.querySelector('.edge[data-id="r.bc"]')!;
    expect((closedEdge as HTMLElement).style.display).toBe("none");
  });

  it("历史视图（x-include-closed）显示已关闭关系", async () => {
    const { window, document } = boot();
    await tick();
    click(window, document.querySelector('.cdv-layer-btn[data-layer="L1"]')!);
    await tick();
    const sec = visibleSection(document);
    const edge = sec.querySelector('.edge[data-id="r.ab"]')!;
    expect((edge as HTMLElement).style.display).not.toBe("none");
    expect(edge.classList.contains("cvn-closed")).toBe(true);
  });
});

describe("CDV：编辑态与层级切换共存", () => {
  it("放置态在切层级后清理（曾残留导致点哪都取消）", async () => {
    const { window, document } = boot();
    await tick();
    click(window, document.getElementById("btn-edit") as HTMLElement);
    await tick();
    const tb = document.querySelector('.elem-tb-btn[data-kind="person"]');
    expect(tb, "编辑模式应有元素工具栏").not.toBeNull();
    click(window, tb!);
    expect(document.body.classList.contains("placing")).toBe(true);
    click(window, document.querySelector('.cdv-layer-btn[data-layer="L1"]')!);
    await tick();
    expect(document.body.classList.contains("placing")).toBe(false);
  });
});
