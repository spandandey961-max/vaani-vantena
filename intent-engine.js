// Small supervised text-intent classifier. This does not change Whisper weights.
import {linearScores} from './linear-intent.js';
export function outOfScopeRequest(text){return /\b(?:write (?:me )?(?:a |an )?(?:story|essay|poem)|homework|quantum|weather|bank balance|medical advice)\b|कहानी|गणित|मौसम|बैंक बैलेंस|दवा बताओ|కథ రాయ|గణితం|వాతావరణం|బ్యాంక్ బ్యాలెన్స్|మందులు చెప్ప/i.test(text);}
export function intentFeatures(text){
 const words=String(text).normalize('NFKC').toLowerCase().match(/[\p{L}\p{M}]+/gu)||[];
 const features=new Set();
 for(const word of words.slice(0,80)){features.add('w:'+word);const chars=[...'^'+word+'$'];for(let i=0;i+2<chars.length;i++)features.add('c:'+chars.slice(i,i+3).join(''));}
 return [...features];
}
export function predictIntent(text,model){
 if(!model)return {label:'unknown',accepted:false,score:0,margin:0};
 const features=intentFeatures(text).filter(f=>Object.hasOwn(model.df,f));
 if(!features.length)return {label:'unknown',accepted:false,score:0,margin:0};
 const ranked=model.linear?linearScores(features,model):model.classes.map(cls=>{
  let score=Math.log(cls.documents/model.documents),weight=0;
  for(const feature of features){const idf=Math.log((model.documents+1)/(model.df[feature]+1))+1;weight+=idf;score+=idf*Math.log((cls.counts[feature]||0)+1);}
  return {label:cls.label,score:score-weight*Math.log(cls.total+model.vocabulary)};
 }).sort((a,b)=>b.score-a.score);
 const margin=(ranked[0].score-ranked[1].score)/(model.linear?1:Math.max(1,features.length)),evidence=features.filter(f=>f.startsWith('w:')).length;
 const winner=model.classes.find(c=>c.label===ranked[0].label);
 const grammar=new Set('the a an i me my please need want get find show where is are can you for to of with something some in it this that at on have help मुझे चाहिए कहाँ है हैं दिखाओ लिए का की के दो यह वो में నాకు కావాలి ఎక్కడ ఉంది చూపించండి కోసం చేయండి'.split(' '));
 const specificEvidence=features.filter(f=>f.startsWith('w:')&&!grammar.has(f.slice(2))&&(winner.counts[f]||0)>=4&&(winner.counts[f]/winner.documents)/(model.df[f]/model.documents)>3).length;
 return {...ranked[0],margin,evidence,specificEvidence,accepted:ranked[0].label!=='unknown'&&margin>=model.minimumMargin&&evidence>=2&&specificEvidence>=1};
}
