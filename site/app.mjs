import {initial,valid,begin,finish,receipt} from "./model.mjs";
const $=id=>document.getElementById(id);
const dialog=$("chamber"),toneColors={plum:"#70536f",ochre:"#a67729",teal:"#3d7068"};
let applied={...initial},session=null,history=[],opener=null,probe=0;
const svg=(tag,attrs)=>{
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [k,v] of Object.entries(attrs))node.setAttribute(k,String(v));
  return node;
};
function paint(){
  const g=$("proof"),color=toneColors[applied.tone];
  g.replaceChildren(svg("rect",{width:300,height:170,fill:"#f3e8d2"}),
    svg("rect",{x:9,y:9,width:282,height:152,fill:"none",stroke:"#382f37"}));
  for(let i=0;i<applied.count;i++){
    const x=40+i*72,y=85,common={"data-mark":i,"data-motif":applied.motif};
    if(applied.motif==="bar"){
      g.append(svg("rect",{...common,x:x-22,y:y-9,width:44,height:18,fill:color}));
    }else if(applied.motif==="ring"){
      g.append(svg("circle",{...common,cx:x,cy:y,r:20,fill:"none",stroke:color,"stroke-width":7}));
    }else{
      g.append(svg("path",{...common,d:"M"+(x-20)+" "+y+"h40M"+x+" "+(y-20)+"v40",
        stroke:color,"stroke-width":7}));
    }
  }
}
function render(){
  paint();$("applied-receipt").textContent=receipt(applied);
  $("history").textContent=String(history.length);$("probe-count").textContent=String(probe);
  $("mode-receipt").textContent=session?session.mode:"Closed";
  $("undo").disabled=Boolean(session)||!history.length;$("reset").disabled=Boolean(session);
  $("open-modal").disabled=Boolean(session);$("open-nonmodal").disabled=Boolean(session);
}
function draftUI(){
  const d=session.draft;
  $("tone").value=d.tone;$("motif").value=d.motif;$("count").value=String(d.count);
  $("draft-receipt").textContent=receipt(d);
}
function readDraft(){
  if(!session)return;
  const d={tone:$("tone").value,motif:$("motif").value,count:Number($("count").value)};
  if(valid(d)){session.draft=d;$("draft-receipt").textContent=receipt(d);}
}
function open(mode,button){
  if(session||dialog.open)return;
  session=begin(applied,mode);opener=button;dialog.returnValue="";draftUI();
  if(mode==="modal")dialog.showModal();else dialog.show();
  $("tone").focus();render();$("status").textContent="Draft opened.";
}
$("open-modal").addEventListener("click",e=>open("modal",e.currentTarget));
$("open-nonmodal").addEventListener("click",e=>open("nonmodal",e.currentTarget));
for(const id of ["tone","motif","count"])$(id).addEventListener("input",readDraft);
$("editor").addEventListener("submit",readDraft); // method=dialog handles native close.
dialog.addEventListener("cancel",e=>{e.preventDefault();dialog.close("escape");});
dialog.addEventListener("close",()=>{
  if(!session)return;
  const outcome=["apply","cancel","escape"].includes(dialog.returnValue)?dialog.returnValue:"cancel";
  const result=finish(applied,session,outcome);
  if(result.changed){history.push({...applied});applied=result.next;}
  session=null;render();$("return-receipt").textContent=outcome;
  $("status").textContent=outcome==="apply"?(result.changed?"Draft applied.":"No applied change."):"Draft discarded.";
  opener?.focus();opener=null;
});
$("probe").addEventListener("click",()=>{probe++;$("probe-count").textContent=String(probe);});
$("undo").addEventListener("click",()=>{
  if(session||!history.length)return;
  applied=history.pop();render();$("status").textContent="Previous plate restored.";
});
$("reset").addEventListener("click",()=>{
  if(session)return;applied={...initial};history=[];probe=0;render();
  $("return-receipt").textContent="none";$("status").textContent="Initial plate restored.";
});
render();
