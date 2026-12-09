/** `covenant --help` 文本（从 index.ts 移出，供入口与命令模块共用；新命令必须同步此处）。 */
export function usage(): string {
  return [
    "covenant — 契约式架构图示语言 CLI",
    "",
    "用法:",
    "  covenant check <file-or-dir>... [--strict] [--json]",
    "  covenant render <file.cvn.yaml> [-o out.svg]",
    "  covenant build <file-or-dir>... [-o out.html] [--web]   默认旧 renderHtml；--web 用新前端 shell",
    "  covenant bundle <file-or-dir>... [-o outdir]   打成一整套图（index.html + manifest.json + views/*.svg）",
    "  covenant apply <doc.cvn.yaml> <patch.json> [--by actor] [--dry-run]",
    "  covenant apply-bundle <all.patches.json> [--root <dir>] [--by actor] [--dry-run]",
    "  covenant patch-check <doc.cvn.yaml> <patch.json> [--actor human:|ai:] [--json]",
    "  covenant diff <a.cvn.yaml> <b.cvn.yaml> [--json]",
    "  covenant index [--write] [--json]",
    "  covenant ai brief <doc> [--json]",
    "  covenant ai annotate <doc> --target <id> --title <t> [--body ...] [--actor ai:name] [-o patch.json]",
    "  covenant adr [dir] [--json]",
    "  covenant serve [dir] [--port 4173] [--host 127.0.0.1]",
    "  covenant edit <doc> <edits.json> [--out <file>] [--diff] [--accept] [--actor human:you]",
    "  covenant doctor [--json]",
    "  covenant align <file-or-dir>... [--json]        设计与实现对齐计算（covenant/alignment/v1，不写回）",
    "  covenant bridge chorus <file-or-dir>... --out <file>   open 批注 → chorus/annotation-task/v1 JSONL",
    "  covenant ns list [--json]                            列出项目 use 的 namespace + 文件 + 合法性",
    "  covenant ns describe <name@major> [--json]           打印 namespace 六段声明摘要",
    "",
    "退出码: 0 通过 / 1 有 error / 2 仅 warning 且 --strict / 3 工具失败 / 4 门禁自身异常",
  ].join("\n");
}
