const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),http=require("node:http");
const {chromium}=require("playwright");
const root=path.resolve(__dirname,"../site"),prefix="/modal-folio-chamber/";
const known=new Set(fs.readdirSync(root,{recursive:true})
  .filter(f=>fs.statSync(path.join(root,f)).isFile()));
const mime={".html":"text/html",".mjs":"text/javascript",".css":"text/css",
  ".svg":"image/svg+xml",".xml":"application/xml",".txt":"text/plain"};
const server=http.createServer((req,res)=>{
  const u=new URL(req.url,"http://localhost");
  let file=u.pathname===prefix?"index.html":
    u.pathname.startsWith(prefix)?u.pathname.slice(prefix.length):"";
  const ok=known.has(file);
  if(!ok)file="404.html";
  res.writeHead(ok?200:404,{"Content-Type":mime[path.extname(file)]||"text/plain"});
  res.end(fs.readFileSync(path.join(root,file)));
});

async function run(browser,url,width,motion){
  const c=await browser.newContext({viewport:{width,height:900},
    hasTouch:width<=390,reducedMotion:motion});
  const p=await c.newPage(),errors=[],requests=[];
  p.on("pageerror",e=>errors.push(e.message));p.on("request",r=>requests.push(r));
  assert.equal((await p.goto(url)).status(),200);
  await p.getByRole("link",{name:"Enter the chamber ↗"}).click();
  const read=id=>p.locator("#"+id).textContent();
  const l=id=>p.locator("#"+id);
  const click=async id=>{
    if(width<=390)await l(id).tap();else await l(id).click();
  };
  const focus=id=>l(id).evaluate(el=>document.activeElement===el);
  const state=()=>l("chamber").evaluate(el=>[el.open,el.matches(":modal"),el.returnValue]);
  const closed=async expected=>p.waitForFunction(value=>
    document.querySelector("#return-receipt").textContent===value
    &&!document.querySelector("#chamber").open&&!document.querySelector("#open-modal").disabled,expected);
  const marks=()=>p.locator("#proof [data-mark]").evaluateAll(els=>
    els.map(el=>[el.tagName,el.getAttribute("data-motif"),el.getAttribute("x")]));
  await p.waitForFunction(()=>document.querySelector("#proof [data-mark]"));
  await p.evaluate(()=>{
    window.eventLog=[];
    const d=document.querySelector("#chamber");
    d.addEventListener("cancel",()=>window.eventLog.push("cancel"));
    d.addEventListener("close",()=>window.eventLog.push("close:"+d.returnValue));
  });
  const original=await marks();
  assert.deepEqual(original,[["rect","bar","18"],["rect","bar","90"]]);
  assert.equal(await read("applied-receipt"),"plum / bar / 2 marks");
  await click("open-modal");assert.deepEqual(await state(),[true,true,""]);
  assert.ok(await focus("tone"));
  assert.ok(await l("chamber").evaluate(el=>{
    const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.height<=innerHeight;
  }));
  assert.ok(await l("reset").isDisabled());
  await p.keyboard.press("Tab");assert.ok(await focus("motif"));
  await p.keyboard.press("Tab");assert.ok(await focus("count"));
  await p.keyboard.press("Tab");assert.ok(await focus("cancel"));
  await p.keyboard.press("Tab");assert.ok(await focus("apply"));
  await p.keyboard.press("Shift+Tab");assert.ok(await focus("cancel"));
  await l("probe").evaluate(el=>el.focus());assert.equal(await focus("probe"),false);
  assert.ok(await l("chamber").evaluate(el=>el.contains(document.activeElement)));
  await l("tone").selectOption("ochre");await l("motif").selectOption("ring");
  await l("count").selectOption("4");assert.deepEqual(await marks(),original);
  assert.equal(await read("draft-receipt"),"ochre / ring / 4 marks");
  await p.keyboard.press("Escape");await closed("escape");
  assert.deepEqual(await state(),[false,false,"escape"]);assert.ok(await focus("open-modal"));
  assert.deepEqual(await p.evaluate(()=>window.eventLog),["cancel","close:escape"]);
  assert.equal(await read("history"),"0");assert.deepEqual(await marks(),original);
  await click("open-modal");assert.deepEqual(await state(),[true,true,""]);
  await l("tone").selectOption("ochre");await l("motif").selectOption("ring");
  await l("count").selectOption("4");await click("apply");await closed("apply");
  assert.ok(await focus("open-modal"));assert.equal(await read("history"),"1");
  const circles=p.locator("#proof circle[data-mark]");
  assert.equal(await circles.count(),4);
  assert.deepEqual(await circles.last().evaluate(el=>
    ["cx","cy","r","stroke"].map(k=>el.getAttribute(k))),["256","85","20","#a67729"]);
  assert.equal(await read("applied-receipt"),"ochre / ring / 4 marks");
  await click("open-nonmodal");assert.deepEqual(await state(),[true,false,""]);
  assert.ok(await focus("tone"));
  assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await click("probe");await l("probe").focus();assert.ok(await focus("probe"));
  assert.equal(await read("probe-count"),"1");assert.deepEqual(await state(),[true,false,""]);
  await l("motif").selectOption("cross");await l("tone").selectOption("teal");
  await click("cancel");await closed("cancel");assert.ok(await focus("open-nonmodal"));
  assert.equal(await read("history"),"1");assert.equal(await circles.count(),4);
  await click("open-nonmodal");await l("motif").selectOption("cross");
  await l("tone").selectOption("teal");await l("count").selectOption("1");
  await click("apply");await closed("apply");
  assert.equal(await read("history"),"2");
  assert.deepEqual(await p.locator("#proof path[data-mark]").evaluate(el=>
    [el.getAttribute("d"),el.getAttribute("stroke")]),["M20 85h40M40 65v40","#3d7068"]);
  await click("undo");assert.equal(await circles.count(),4);
  await click("open-modal");await click("apply");await closed("apply");
  assert.equal(await read("history"),"1");
  await click("reset");assert.deepEqual(await marks(),original);
  assert.equal(await read("probe-count"),"0");assert.equal(await read("history"),"0");
  assert.deepEqual(await p.evaluate(()=>window.eventLog),
    ["cancel","close:escape","close:apply","close:cancel","close:apply","close:apply"]);
  const layout=await p.evaluate(()=>({viewport:innerWidth,width:document.documentElement.scrollWidth}));
  assert.ok(layout.width<=layout.viewport,JSON.stringify({width,motion,layout}));
  for(const route of ["","work.html","notes.html"]){
    assert.equal((await p.goto(url+route)).status(),200);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  }
  assert.equal((await p.goto(url+"absent")).status(),404);
  assert.deepEqual(errors,[]);
  assert.ok(requests.every(r=>r.method()==="GET"&&r.url().startsWith(url)));
  await c.close();
}
(async()=>{
  assert.ok(process.env.CHROMIUM_PATH);
  await new Promise(r=>server.listen(0,"127.0.0.1",r));
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,
    headless:true,args:["--no-sandbox"]});
  try{
    for(const width of [1280,768,390,320]){
      for(const motion of ["reduce","no-preference"]){
        await run(browser,"http://127.0.0.1:"+server.address().port+prefix,width,motion);
      }
    }
  }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1;});
