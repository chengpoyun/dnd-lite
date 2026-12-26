# 從網站抓資料

用 claude-in-chrome（使用者的 Chrome）。下面的腳本是 2026-12-26 實際跑通的版本，網站改版時選擇器可能要調整。

## 通則
- 只抓需要的；抓完**核對筆數**（和頁面「找到 N 個結果」比）。
- 用網站自己的按鈕與分頁，不要繞過它的金鑰或登入限制。
- 存檔：Chrome 設定每次下載都詢問位置，而且同一分頁第二次自動下載會被擋。做法是在頁面放一顆按鈕、實際點它，再請使用者按「儲存」（預設 `Documents\DnD`），之後複製進 `data/import/`。下載檔案前要有使用者同意。
- 工具回傳含 `[BLOCKED: ...]` 時，改用 `get_page_text` 讀，不要改寫字元去閃過濾。
- 抓很久的（物品約 50 分鐘）先告訴使用者不要關分頁。

## 清單分頁（法術、物品）
一覽頁換頁時會自己載入完整 JSON：先攔截 `fetch`／XHR，再翻頁收集 `_embedded`。

篩選：版本下拉選「广义5.5E」或「只限5E」，勾「排除合作方」「车卡辅助」。

1. 攔截回應並選版本（改 `广义5.5E` 那兩處的文字即可換版本）：
```js
window.__resp=[]; const os=XMLHttpRequest.prototype.send; XMLHttpRequest.prototype.send=function(...a){this.addEventListener('load',()=>{try{window.__resp.push(typeof this.response==='string'?this.response:JSON.stringify(this.response))}catch(e){}}); return os.apply(this,a)}; const of=window.fetch; window.fetch=async(...a)=>{const r=await of(...a); try{r.clone().text().then(t=>window.__resp.push(t))}catch(e){} return r;};
const sel=[...document.querySelectorAll('select')].find(s=>[...s.options].some(o=>o.textContent.trim()==='广义5.5E'));
sel.value=[...sel.options].find(o=>o.textContent.trim()==='广义5.5E').value; sel.dispatchEvent(new Event('change',{bubbles:true}));
[...document.querySelectorAll('input[type=checkbox]')].forEach(b=>{const t=(b.closest('label')||b.parentElement).textContent; if((t.includes('排除合作方')||t.includes('车卡辅助'))&&!b.checked) b.click()}); 'ok'
```

2. 按「提交」，停在第 1 頁後自動翻頁收集（`dataType` 物品是 `item`，法術改成 `spell`）：
```js
const S=window.__S={items:{},loads:0,end:false,retry:0};
const take=t=>{try{const j=JSON.parse(t); if(j._embedded&&j._embedded[0]?.dataType==='item'){ j._embedded.forEach(d=>S.items[d._id]=d); S.loads++; S.tick&&setTimeout(S.tick,50); }}catch(e){}};
const old=window.__resp; const lastItems=[...old].reverse().find(t=>t.includes('"_total_pages"')); if(lastItems) take(lastItems);
window.__resp={push:take,length:0};
const active=()=>+(document.querySelector('button.gs-paginator-page.active')?.textContent.trim()||0);
const busy=()=>document.body.innerText.includes('正在渲染');
const btn=n=>[...document.querySelectorAll('button.gs-paginator-page')].find(x=>x.textContent.trim()===String(n));
S.page=active(); S.total=+(document.querySelector('.gs-paginator-info').textContent.match(/共(\d+)页/)[1]); S.need=S.loads; S.t=Date.now();
S.go=()=>{const b=btn(S.page+1); if(!b) return; S.need=S.loads+1; S.page++; S.t=Date.now(); b.click();};
S.tick=()=>{ if(S.end) return;
  if(S.loads>=S.need && active()===S.page && !busy()){ if(S.page>=S.total){S.end=true;S.obs.disconnect();clearInterval(S.iv);return;} S.go(); return; }
  if(Date.now()-S.t>30000){ S.retry++; S.page=active(); S.need=S.loads; S.t=Date.now(); if(S.retry>20){S.end='stuck'; return;} if(!busy()) S.go(); } };
S.obs=new MutationObserver(()=>S.tick()); S.obs.observe(document.body,{subtree:true,childList:true,attributes:true,characterData:true});
S.iv=setInterval(S.tick,700);
await new Promise(r=>setTimeout(r,30000));
JSON.stringify({page:S.page,total:S.total,n:Object.keys(S.items).length,retry:S.retry,end:S.end})
```

3. 放存檔按鈕（檔名自己改）：
```js
const b=document.createElement('button'); b.textContent='存檔'; b.style.cssText='position:fixed;left:200px;top:200px;width:320px;height:80px;z-index:999999;font-size:22px;background:#fff;border:3px solid #900';
b.onclick=e=>{e.stopPropagation(); const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(Object.values(window.__S.items))],{type:'application/json'})); a.download='huiji-items-bundle.json'; a.addEventListener('click',ev=>ev.stopPropagation()); document.body.appendChild(a); a.click(); b.textContent='已送出'};
document.body.appendChild(b); 'ok'
```

## 逐頁匯出按鈕（專長）
清單頁收集每一列的連結，再用隱藏 iframe 開每一頁、按 `button[data-dnd-action="json"]` 並攔下檔案內容。

1. 定義讀清單列的函式（不同類別欄位順序不同，先看表頭）：
```js
window.__rows=()=>{const t=[...document.querySelectorAll('table')].pop(); return [...t.rows].slice(1).map(r=>{const c=[...r.cells].map(x=>x.textContent.trim()); const a=r.cells[0].querySelector('a'); return {name:c[0],type:c[1],prereq:c[2],bonus:c[3],source:c[4],href:a?a.getAttribute('href'):null,missing:!a||a.classList.contains('new')}})}; const pager=[...document.querySelectorAll('a,button,li,span')].filter(e=>e.childElementCount===0&&/^(首页|尾页|下一页|\d)$/.test(e.textContent.trim())&&e.offsetParent); JSON.stringify(pager.map(e=>e.tagName+'.'+e.className+'='+e.textContent.trim()))
```

2. 翻完所有分頁，結果在 `window.__feats`：
```js
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const active=()=>+([...document.querySelectorAll('button.gs-paginator-page.active')][0]?.textContent.trim()||0); const data=()=>window.__rows().filter(r=>r.source); const sig=()=>data().map(r=>r.name+r.source).join(); const settle=async(n,prev)=>{let last='',same=0; for(let i=0;i<80;i++){ await sleep(400); const s=sig(); if(active()===n&&s&&s!==prev){ same = s===last?same+1:0; last=s; if(same>=3) return true; } } return false}; const first=document.querySelector('button.gs-paginator-first'); if(active()!==1){ first.click(); await settle(1,''); } window.__feats=[]; let page=1, bad=[]; for(;;){ window.__feats.push(...data()); const b=[...document.querySelectorAll('button.gs-paginator-page')].find(x=>x.textContent.trim()===String(page+1)); if(!b) break; const prev=sig(); b.click(); page++; if(!(await settle(page,prev))) { bad.push(page); break; } } const by=(k)=>window.__feats.reduce((o,f)=>(o[f[k]]=(o[f[k]]||0)+1,o),{}); JSON.stringify({pages:page,bad,n:window.__feats.length,missing:window.__feats.filter(f=>f.missing).length,source:by('source')})
```

3. 單頁抓取函式（先跑一筆確認格式）：
```js
window.__out=[]; window.__log={done:0,errors:[],current:''}; window.__grab=async(i)=>{ const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const meta=window.__feats[i]; const f=document.createElement('iframe'); f.style.cssText='position:fixed;left:0;top:0;width:1200px;height:700px;opacity:0.01;z-index:-1'; document.body.appendChild(f); try{ f.src=meta.href; let btn=null; for(let k=0;k<80;k++){ await sleep(400); const d=f.contentDocument; btn=d&&d.querySelector('button[data-dnd-action="json"]'); if(btn&&d.readyState==='complete') break; } if(!btn) throw new Error('no json button'); const w=f.contentWindow; let blob=null,name='',link=''; const o=w.URL.createObjectURL.bind(w.URL); w.URL.createObjectURL=b=>{blob=b; return o(b)}; w.HTMLAnchorElement.prototype.click=function(){ name=this.download||name; link=this.href; }; await sleep(300); btn.click(); for(let k=0;k<60&&!name;k++) await sleep(200); if(!name) throw new Error('nothing'); const text=blob?await blob.text():await (await fetch(link)).text(); window.__out[i]={meta:{name:meta.name,type:meta.type,prereq:meta.prereq,bonus:meta.bonus,source:meta.source},file:name,text}; } finally { f.remove(); } }; await window.__grab(0); const o=window.__out[0]; const j=JSON.parse(o.text); JSON.stringify({file:o.file,len:o.text.length,keys:Object.keys(j),zh:Object.keys(j.zh||{}),src:j.mainSource&&j.mainSource.source,srd:[j.zh&&j.zh.srd52,j.zh&&j.zh.srd]})
```

4. 兩個 worker 跑完剩下的：
```js
let next=1; const sleep=ms=>new Promise(r=>setTimeout(r,ms)); const worker=async()=>{ while(next<window.__feats.length){ const i=next++; window.__log.current=i; try{ await window.__grab(i); }catch(e){ window.__log.errors.push(i+': '+e.message); } window.__log.done++; await sleep(300); } }; window.__run=Promise.all([worker(),worker()]).then(()=>window.__log.current='END'); 'started'
```

`window.__out`（`[{meta, file, text}]`）用上面的存檔按鈕存成 `bundle.json`。

## 職業
灰機職業頁右上角的「導出JSON數據」只有職業本體，各子職有自己的按鈕（子職 JSON 只有特性名稱，內文要讀頁面，見 `abilities.md`）。同樣用 iframe 攔截的方式批次抓，存 `data/import/huijiwiki-classes/{版本}/{職業}/`。

## 5e.tools
直接 `fetch('/data/...json')`（在 5e.tools 分頁裡執行）：職業 `data/class/class-{英文}.json`、物品 `data/items.json`、表格 `data/generated/gendata-tables.json`。把要的部分轉成文字放進頁面的 `<article>`，用 `get_page_text` 讀出來存檔。
