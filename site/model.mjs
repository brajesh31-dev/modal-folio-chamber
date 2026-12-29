export const tones=Object.freeze(["plum","ochre","teal"]);
export const motifs=Object.freeze(["bar","ring","cross"]);
export const initial=Object.freeze({tone:"plum",motif:"bar",count:2});
export function valid(s){
  return Boolean(s&&tones.includes(s.tone)&&motifs.includes(s.motif)
    &&Number.isInteger(s.count)&&s.count>=1&&s.count<=4);
}
export function same(a,b){
  return a.tone===b.tone&&a.motif===b.motif&&a.count===b.count;
}
export function begin(applied,mode){
  if(!valid(applied)||!["modal","nonmodal"].includes(mode))throw new RangeError("Invalid chamber");
  return {mode,draft:{...applied}};
}
export function finish(applied,session,outcome){
  if(!valid(applied)||!session||!valid(session.draft)
    ||!["modal","nonmodal"].includes(session.mode)
    ||!["apply","cancel","escape"].includes(outcome))throw new RangeError("Invalid close");
  const changed=outcome==="apply"&&!same(applied,session.draft);
  return {next:changed?{...session.draft}:{...applied},changed,outcome};
}
export function receipt(s){
  if(!valid(s))throw new RangeError("Invalid plate");
  return s.tone+" / "+s.motif+" / "+s.count+" marks";
}
