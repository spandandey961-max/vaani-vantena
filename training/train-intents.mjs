import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {CATEGORY_ALIASES} from '../catalog.js';
import {PLACES} from '../places.js';
import {intentFeatures,predictIntent} from '../intent-engine.js';
import {DESCRIPTIONS,WRAPPERS} from './task-seeds.mjs';
import {fitLinear} from './fit-linear.mjs';
const heldout=JSON.parse(await readFile(new URL('heldout.json',import.meta.url),'utf8'));
const reserved=new Set(heldout.map(r=>r.text.normalize('NFKC').toLowerCase()));
const started=performance.now(),rows=[],seen=new Set(),add=(text,label,language)=>{const key=text.normalize('NFKC').toLowerCase();if(!seen.has(key)&&!reserved.has(key)){seen.add(key);rows.push({text,label,language,source:'original-authored-template'});}};
for(const [category,aliases] of Object.entries(CATEGORY_ALIASES)){
 const groups={en:[],hi:[],te:[]};
 for(const alias of aliases){const lang=/[\u0c00-\u0c7f]/.test(alias)?'te':/[\u0900-\u097f]/.test(alias)?'hi':'en';groups[lang].push(alias);}
 for(const [i,lang] of ['en','hi','te'].entries()){
  if(DESCRIPTIONS[category])groups[lang].push(DESCRIPTIONS[category][i]);
  for(const phrase of groups[lang])for(const wrapper of WRAPPERS[lang])add(wrapper.replace('{x}',phrase),'shop:'+category,lang);
 }
}
const travel={
 all:{en:['I want to go to {p}','Take me to {p}','How can I reach {p}','I need to travel to {p}','Help me get to {p}','Ways to reach {p}'],hi:['मुझे {p} जाना है','{p} कैसे पहुँचूँ','{p} जाने का रास्ता दिखाओ','मैं {p} जाना चाहता हूँ','{p} पहुँचने में मदद करो'],te:['నాకు {p} వెళ్లాలి','నేను {p} వెళ్ళాలి','{p} ఎలా వెళ్లాలి','{p} చేరడానికి సహాయం చేయండి','{p} ప్రయాణం చేయాలి']},
 cab:{en:['I need a cab to {p}','Taxi options for {p}','Book a car to {p}','Find Uber to {p}','Get a Rapido cab to {p}'],hi:['{p} जाने के लिए कैब चाहिए','मुझे {p} की टैक्सी चाहिए','{p} के लिए कार बुक करो','{p} की ऊबर दिखाओ'],te:['{p} వెళ్ళడానికి క్యాబ్ కావాలి','{p} కోసం టాక్సీ చూపించండి','{p} కారు బుక్ చేయాలి','{p} ఊబర్ చూపించండి']},
 bus:{en:['Bus options to {p}','Find a coach to {p}','Book bus tickets to {p}','Show redBus for {p}','RTC services to {p}'],hi:['{p} की बस चाहिए','{p} के लिए बस टिकट दिखाओ','{p} जाने वाली बस बताओ','{p} की आरटीसी बस'],te:['{p} బస్సు కావాలి','{p} బస్ టికెట్ చూపించండి','{p} వెళ్లే బస్సులు చెప్పండి','{p} ఆర్టీసీ బస్సులు']},
 train:{en:['Train options to {p}','Find railway tickets to {p}','Rail services for {p}','Book a train ticket to {p}'],hi:['{p} की ट्रेन चाहिए','{p} के लिए रेल टिकट दिखाओ','{p} जाने वाली ट्रेन बताओ','{p} रेलवे की जानकारी'],te:['{p} రైలు కావాలి','{p} రైలు టికెట్ చూపించండి','{p} వెళ్లే రైళ్లు చెప్పండి','{p} రైల్వే సమాచారం']},
 auto:{en:['Auto rickshaw to {p}','Find an auto to {p}','I need a rickshaw for {p}','Auto stand for {p}'],hi:['{p} के लिए ऑटो चाहिए','{p} का रिक्शा दिखाओ','{p} जाने को ऑटो रिक्शा','{p} का ऑटो स्टैंड'],te:['{p} ఆటో కావాలి','{p} కోసం ఆటో రిక్షా','{p} ఆటో స్టాండ్','{p} వెళ్లేందుకు ఆటో']}
};
for(const [mode,languages] of Object.entries(travel))for(const [lang,phrases] of Object.entries(languages))for(const place of PLACES)for(const phrase of phrases)add(phrase.replace('{p}',place[lang]),'travel:'+mode,lang);
const unknown={en:['Write a story about the moon','Solve my maths homework','What is the weather tomorrow','Tell me a joke','Explain quantum physics','Play a song','Who won the match','Give me medical advice','Delete all my files','Show my bank balance'],hi:['चाँद के बारे में कहानी लिखो','गणित का सवाल हल करो','कल मौसम कैसा है','चुटकुला सुनाओ','भौतिकी समझाओ','गाना चलाओ','मैच किसने जीता','दवा बताओ','मेरी फाइलें मिटाओ','बैंक बैलेंस बताओ'],te:['చంద్రుని గురించి కథ రాయండి','గణితం సమస్య పరిష్కరించండి','రేపు వాతావరణం ఎలా ఉంది','జోక్ చెప్పండి','భౌతిక శాస్త్రం వివరించండి','పాట వినిపించండి','మ్యాచ్ ఎవరు గెలిచారు','మందులు చెప్పండి','ఫైళ్ళు తొలగించండి','బ్యాంక్ బ్యాలెన్స్ చూపించండి']};
for(const [language,texts] of Object.entries(unknown))for(const text of texts)add(text,'unknown',language);
const df={},classes=new Map();
for(const row of rows){const features=intentFeatures(row.text);let cls=classes.get(row.label);if(!cls){cls={label:row.label,documents:0,total:0,counts:{}};classes.set(row.label,cls);}cls.documents++;for(const f of features){df[f]=(df[f]||0)+1;cls.counts[f]=(cls.counts[f]||0)+1;cls.total++;}}
const model={version:1,kind:'idf-weighted-multinomial-naive-bayes',scope:'text task understanding; not speech recognition',minimumMargin:.12,documents:rows.length,vocabulary:Object.keys(df).length,df,classes:[...classes.values()]};
const corpus=rows.map(r=>JSON.stringify(r)).join('\n')+'\n';
model.linear=fitLinear(rows,model);model.kind=model.linear.kind;model.minimumMargin=.8;
for(const row of heldout)if(seen.has(row.text.normalize('NFKC').toLowerCase()))throw new Error('Held-out text leaked into training: '+row.text);
const results=heldout.map(row=>({...row,prediction:predictIntent(row.text,model)}));
const correct=results.filter(r=>r.prediction.label===r.label).length,accepted=results.filter(r=>r.prediction.accepted),acceptedCorrect=accepted.filter(r=>r.prediction.label===r.label).length;
const report={model:model.kind,scope:model.scope,source:'Original synthetic text templates and authored phrases; no audio training',trainingExamples:rows.length,trainingByLanguage:Object.fromEntries(['en','hi','te'].map(l=>[l,rows.filter(r=>r.language===l).length])),classes:classes.size,vocabulary:model.vocabulary,corpusSha256:createHash('sha256').update(corpus).digest('hex'),heldoutExamples:results.length,heldoutCorrect:correct,accepted:accepted.length,acceptedCorrect,elapsedMs:Math.round(performance.now()-started),byLanguage:Object.fromEntries(['en','hi','te'].map(l=>{const rs=results.filter(r=>r.language===l);return [l,{total:rs.length,correct:rs.filter(r=>r.prediction.label===r.label).length}];})),failures:results.filter(r=>r.prediction.label!==r.label).map(r=>({text:r.text,expected:r.label,predicted:r.prediction.label,accepted:r.prediction.accepted})),limitations:['Held-out templates share product and city vocabulary with training.','Synthetic text performance does not establish accent, noise or speech recognition accuracy.','Unknown requests must still use explicit supported-task guards.']};
await writeFile(new URL('corpus.jsonl',import.meta.url),corpus);
await writeFile(new URL('../intent-model.js',import.meta.url),'// Generated by training/train-intents.mjs. See training/report.json.\nexport const INTENT_MODEL='+JSON.stringify(model)+';\n');
await writeFile(new URL('report.json',import.meta.url),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify(report,null,2));
