// Sparse feature-hashed, L2-normalized multinomial logistic regression.
export function linearVector(features,df,documents,dimensions){
 const entries=new Map();for(const f of features){if(!df[f])continue;let hash=2166136261;for(const ch of f){hash^=ch.codePointAt(0);hash=Math.imul(hash,16777619);}const i=(hash>>>0)%dimensions,w=Math.log((documents+1)/(df[f]+1))+1;entries.set(i,(entries.get(i)||0)+w);}
 const norm=Math.sqrt([...entries.values()].reduce((s,v)=>s+v*v,0))||1;return [...entries].map(([i,w])=>[i,w/norm]);
}
export function linearScores(features,model){const m=model.linear,v=linearVector(features,model.df,model.documents,m.dimensions);return model.classes.map((c,j)=>{let score=m.bias[j];for(const [i,w] of v)score+=m.weights[j*m.dimensions+i]*w;return {label:c.label,score};}).sort((a,b)=>b.score-a.score);}
