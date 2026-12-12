import { chromium } from "playwright-core"; import { pathToFileURL } from "node:url";
const b=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true});
const p=await b.newPage(); await p.goto(pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href,{waitUntil:"load"}); await p.waitForTimeout(300);
await p.locator('.type-row[data-type=table]').click();
const c=async(x,y)=>p.evaluate(({x,y})=>{const r=document.querySelector("#canvas-wrap").getBoundingClientRect();const s=BR.canvas.view.project(x,y);return{x:r.left+s.x,y:r.top+s.y}},{x,y});
let q=await c(120,100);await p.mouse.click(q.x,q.y);q=await c(540,280);await p.mouse.click(q.x,q.y);await p.waitForTimeout(100);
console.log(JSON.stringify(await p.evaluate(()=>{const n=BR.data.board.nodes.find(x=>x.type==='table');return {keys:Object.keys(n),tableKeys:Object.keys(n.table||{}),table:n.table,doms:document.querySelectorAll('g[data-node-id^=table] [data-cell]').length}}),null,2));
await b.close();
