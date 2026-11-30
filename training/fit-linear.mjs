import {linearVector} from '../linear-intent.js';
import {intentFeatures} from '../intent-engine.js';
export function fitLinear(rows,model){
 const dimensions=2048,classes=model.classes.length,weights=new Float64Array(classes*dimensions),bias=new Float64Array(classes),labels=new Map(model.classes.map((c,i)=>[c.label,i]));
 const data=rows.map(r=>({v:linearVector(intentFeatures(r.text),model.df,model.documents,dimensions),y:labels.get(r.label)}));let seed=17329;const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};const order=data.map((_,i)=>i),losses=[];
 for(let epoch=0;epoch<24;epoch++){
  for(let k=order.length-1;k>0;k--){const j=Math.floor(random()*(k+1));[order[k],order[j]]=[order[j],order[k]];}
  let loss=0;const rate=.28/(1+epoch*.07);
  for(const index of order){const {v,y}=data[index],scores=new Float64Array(classes);for(let j=0;j<classes;j++){scores[j]=bias[j];for(const [i,w] of v)scores[j]+=weights[j*dimensions+i]*w;}const max=Math.max(...scores);let total=0;for(let j=0;j<classes;j++){scores[j]=Math.exp(scores[j]-max);total+=scores[j];}loss-=Math.log(Math.max(1e-12,scores[y]/total));
   const balance=Math.min(3,Math.sqrt(model.documents/classes/model.classes[y].documents));
   for(let j=0;j<classes;j++){const delta=rate*balance*(scores[j]/total-(j===y?1:0));bias[j]-=delta;for(const [i,w] of v)weights[j*dimensions+i]-=delta*w;}
  }losses.push(Number((loss/data.length).toFixed(5)));
 }
 return {kind:'feature-hashed-multinomial-logistic-regression',dimensions,epochs:24,seed:17329,weights:[...weights].map(w=>Number(w.toFixed(5))),bias:[...bias].map(w=>Number(w.toFixed(5))),trainingLoss:losses};
}
