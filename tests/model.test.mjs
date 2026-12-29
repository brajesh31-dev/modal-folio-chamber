import {test} from "node:test";
import assert from "node:assert/strict";
import {tones,motifs,initial,valid,same,begin,finish,receipt} from "../site/model.mjs";
test("complete finite applied/draft/modal/outcome space against independent tuple oracle",()=>{
  const states=[];
  for(const tone of ["plum","ochre","teal"])for(const motif of ["bar","ring","cross"]){
    for(let count=1;count<=4;count++)states.push({tone,motif,count});
  }
  assert.equal(states.length,36);
  let n=0,changed=0;
  for(const a of states)for(const d of states){
    for(const mode of ["modal","nonmodal"])for(const outcome of ["apply","cancel","escape"]){
      const session=begin(a,mode);
      assert.deepEqual(session,{mode,draft:a});
      assert.notEqual(session.draft,a);
      session.draft=d;
      const r=finish(a,session,outcome),expected=outcome==="apply"?d:a;
      assert.deepEqual(r.next,expected);assert.notEqual(r.next,expected);
      const eq=JSON.stringify(a)===JSON.stringify(d);
      assert.equal(r.changed,outcome==="apply"&&!eq);assert.equal(r.outcome,outcome);
      if(r.changed)changed++;n++;
    }
  }
  assert.equal(n,7776);assert.equal(changed,2520);
});
test("valid state bounds, exact initial and invalid close",()=>{
  assert.deepEqual(tones,["plum","ochre","teal"]);assert.deepEqual(motifs,["bar","ring","cross"]);
  assert.ok(same(initial,{tone:"plum",motif:"bar",count:2}));
  assert.equal(receipt(initial),"plum / bar / 2 marks");
  for(const s of [null,{}, {...initial,tone:"unknown"},{...initial,motif:"unknown"},
    {...initial,count:0},{...initial,count:5},{...initial,count:"2"},{...initial,count:1.5}]){
    assert.equal(valid(s),false);assert.throws(()=>begin(s,"modal"),RangeError);
  }
  assert.throws(()=>finish(initial,null,"apply"),RangeError);
  assert.throws(()=>finish(initial,begin(initial,"modal"),"dismiss"),RangeError);
  assert.throws(()=>begin(initial,"invalid"),RangeError);
  assert.throws(()=>receipt(null),RangeError);
});
