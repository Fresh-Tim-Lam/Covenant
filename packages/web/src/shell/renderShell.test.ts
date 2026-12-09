import { describe, expect, it } from "vitest";
import { renderShell, type ShellOptions } from "./renderShell";

const DATA = {
  version: "covenant/viewer-data/v2",
  meta: { title: "看板 <&>" },
  docs: [],
};

describe("renderShell（Node 模板）", () => {
  it("生成最小 HTML：head/CSS/侧栏/app 容器/内联数据/window.__DATA__", () => {
    const html = renderShell(DATA);
    expect(html.startsWith("<!doctype html>")).toBe(true);
    expect(html).toContain('<meta charset="utf-8">');
    expect(html).toContain("<style>");
    expect(html).toContain('<aside id="views"');
    expect(html).toContain('<div id="app">');
    expect(html).toContain('id="covenant-data" type="application/json"');
    expect(html).toContain("window.__DATA__=JSON.parse");
    expect(html).toContain("<title>看板 &lt;&amp;&gt;</title>");
  });

  it("appScript/appCss 内联；JSON 中的 </script> 被转义", () => {
    const options: ShellOptions = {
      appScript: "window.__APP_READY__=true;",
      appCss: "body{margin:0}",
    };
    const html = renderShell({ docs: ["</script><script>alert(1)</script>"] }, options);
    expect(html).toContain("<style>body{margin:0}</style>");
    expect(html).toContain("window.__APP_READY__=true;");
    expect(html).not.toContain("</script><script>alert(1)");
    expect((html.match(/<script/g) ?? []).length).toBeGreaterThanOrEqual(3);
  });

  it("无外部请求/资源引用", () => {
    const html = renderShell(DATA, { appScript: "void 0;" });
    expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
    expect(html).not.toContain("http://");
    expect(html).not.toContain("https://");
  });
});
