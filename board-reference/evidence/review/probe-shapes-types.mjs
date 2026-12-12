import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const b=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true});
const p=await b.newPage(); await p.goto(pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href,{waitUntil:"load"}); await p.waitForTimeout(300);
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll(".type-row")].map(e=>e.dataset.type)),null,2));
await b.close();
