/* 一次性测试改造脚本：把 scenarios 中 connectorGeometry/polylinePointAt 调用替换为 DOM-only 助手。只写 scenarios/。 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const dir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "scenarios");
const helper = {
  action: "eval",
  desc: "DOM-only 几何助手（setup：从可见 path 的 d 解析点，不调用被测几何函数）",
  script: "window.__geo=(x)=>{const id=typeof x==='string'?x:(x&&x.id);const el=document.querySelector('#layer-connectors g[data-node-id=\"'+id+'\"] path.connector-line');const d=el?el.getAttribute('d')||'':'';const pts=[...d.matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map(m=>({x:+m[1],y:+m[2]}));return{d,points:pts,s:pts[0],e:pts[pts.length-1]};};window.__atU=(pts,u)=>{if(!pts||!pts.length)return{x:0,y:0};let total=0;for(let i=1;i<pts.length;i++)total+=Math.hypot(pts[i].x-pts[i-1].x,pts[i].y-pts[i-1].y);let want=u*total;for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],len=Math.hypot(b.x-a.x,b.y-a.y);if(want<=len||i===pts.length-1){const t=len?Math.min(1,want/len):0;return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};}want-=len;}return pts[pts.length-1];};"
};
let changed = [];
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const path = join(dir, f);
  let txt = readFileSync(path, "utf8");
  if (!/connectorGeometry|polylinePointAt|pickSnap|resolveAnchor|segPoint|findTarget/.test(txt)) continue;
  const obj = JSON.parse(txt);
  const gi = obj.steps.findIndex((s) => s.action === "goto");
  if (gi >= 0 && !obj.steps.some((s) => String(s.script || "").includes("window.__geo="))) obj.steps.splice(gi + 1, 0, { ...helper });
  txt = JSON.stringify(obj, null, 2) + "\n";
  txt = txt.replace(/BR\.render\.connectorGeometry\(([^,]*?),BR\.data\.board\)/g, "__geo($1)");
  txt = txt.replace(/BR\.route\.polylinePointAt\(/g, "__atU(");
  writeFileSync(path, txt);
  changed.push(f);
}
console.log(JSON.stringify({ changed }, null, 2));
