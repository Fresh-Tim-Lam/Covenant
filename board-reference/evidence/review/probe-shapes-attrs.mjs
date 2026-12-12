import { chromium } from "playwright-core"; import { pathToFileURL } from "node:url";
const b=await chromium.launch({executablePath:"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",headless:true});
const p=await b.newPage(); await p.goto(pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href,{waitUntil:"load"}); await p.waitForTimeout(300);
console.log(JSON.stringify(await p.evaluate(()=>[...document.querySelectorAll(".type-row[data-type=composite_shape]")].slice(0,12).map(e=>({attrs:[...e.attributes].map(a=>a.name+'='+a.value),text:e.textContent.trim()}))),null,2));
await b.close();
