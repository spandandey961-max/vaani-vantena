import {placeName} from './places.js';
const choose=(language,en,hi,te)=>language==='hi'?hi:language==='te'?te:en;
const modes={all:['bus, train or cab','बस, ट्रेन या कैब','బస్సు, రైలు లేదా క్యాబ్'],bus:['bus','बस','బస్సు'],train:['train','ट्रेन','రైలు'],cab:['cab','कैब','క్యాబ్'],auto:['auto','ऑटो','ఆటో']};
export function journeyReply({destination,origin='',mode='all',result=null,language='en'}){
 const to=placeName(destination,language),from=origin&&!/^[-\d.,]+$/.test(origin)?placeName(origin,language):'',names=(result?.providers||[]).slice(0,mode==='all'?4:3).map(p=>p.name).join(', '),kind=modes[mode]||modes.all;
 const offer=result?.connection==='connected'?result.offers?.[0]:null;
 if(offer)return choose(language,`For ${to}, ${offer.name} on ${offer.provider} is listed at ₹${offer.price}. Confirm the route, departure and final fare with the provider.`,`${to} के लिए ${offer.provider} पर ${offer.name} का किराया ₹${offer.price} दिख रहा है। बुक करने से पहले रास्ता, समय और अंतिम किराया जाँच लें।`,`${to} వెళ్లడానికి ${offer.provider}లో ${offer.name} ధర ₹${offer.price}గా ఉంది. బుక్ చేసే ముందు మార్గం, సమయం, తుది ధర నిర్ధారించండి.`);
 const intro=choose(language,`${from?from+' to ':''}${to}: here are services to check ${kind[0]} options.`,`${from?from+' से ':''}${to} जाने के लिए ${kind[1]} के विकल्प यहाँ जाँच सकते हैं।`,`${from?from+' నుంచి ':''}${to} వెళ్లడానికి ${kind[2]} ఎంపికలను ఇక్కడ చూడవచ్చు.`);
 const action=names?choose(language,` Open ${names} to check routes and availability.`,` रास्ता और उपलब्धता जाँचने के लिए ${names} खोलें।`,` మార్గాలు, లభ్యత కోసం ${names} తెరవండి.`):'';
 const finish=choose(language,' Current fares and departure times must be checked there.',' सही किराया और चलने का समय उसी सेवा पर जाँच लें।',' ప్రస్తుత ధరలు, బయలుదేరే సమయాలు ఆ సేవలో నిర్ధారించండి.');
 return intro+action+finish;
}
export function productReply({product,language='en',otherCount=0}){
 const p=product,aisle=p.aisle.replace(/^Aisle\s*/i,''),name=p[language]||p.name;
 return choose(language,`${name} is in ${p.aisle}, priced at ₹${p.price} in this demo store. Follow the aisle directions below.${otherCount?' More matching items are listed below.':''}`,`${name} इस डेमो दुकान के गलियारे ${aisle} में है। इसकी कीमत ₹${p.price} है। वहाँ पहुँचने का रास्ता नीचे दिया है।${otherCount?' बाकी मिलते-जुलते सामान भी नीचे हैं।':''}`,`${name} ఈ నమూనా దుకాణంలో వరుస ${aisle}లో ఉంది. ధర ₹${p.price}. అక్కడికి వెళ్లే దారి కింద ఉంది.${otherCount?' సరిపోలే ఇతర వస్తువులు కూడా కింద ఉన్నాయి.':''}`);
}
export function noProductReply({query,budget=null,language='en'}){const item=String(query||'the requested item').slice(0,90);return choose(language,`I couldn't find an in-stock match for “${item}”${budget!==null?' within ₹'+budget:''} in this demo catalogue. Change the budget or ask shop staff.`,`इस डेमो सूची में “${item}”${budget!==null?' के लिए ₹'+budget+' तक':''} का उपलब्ध सामान नहीं मिला। बजट बदलें या दुकान के कर्मचारी से पूछें।`,`ఈ నమూనా జాబితాలో “${item}”${budget!==null?' కోసం ₹'+budget+' లోపు':''} సరుకు అందుబాటులో లేదు. బడ్జెట్ మార్చండి లేదా సిబ్బందిని అడగండి.`);}
export function nearbyReply({category,result,language='en'}){
 const label={supermarket:['supermarkets','सुपरमार्केट','సూపర్ మార్కెట్లు'],pharmacy:['pharmacies','दवा की दुकानें','మందుల దుకాణాలు'],hospital:['hospitals','अस्पताल','ఆసుపత్రులు'],restaurant:['restaurants','खाने की जगहें','భోజనశాలలు'],bus:['bus stops','बस स्टॉप','బస్ స్టాప్‌లు'],railway:['railway stations','रेलवे स्टेशन','రైల్వే స్టేషన్లు']}[category]||[category,category,category];
 const first=result?.places?.[0];
 if(first)return choose(language,`The nearby result is ${first.name}, ${first.address}. Walking directions and cab options are below.`,`पास में ${first.name}, ${first.address} मिला है। पैदल जाने का रास्ता और कैब के विकल्प नीचे हैं।`,`దగ్గరలో ${first.name}, ${first.address} కనిపించింది. నడక మార్గం, క్యాబ్ ఎంపికలు కింద ఉన్నాయి.`);
 return choose(language,`Open Google Maps to find ${label[0]} near your location and check the walking distance. Cab services are also below.`,`अपनी जगह के पास ${label[1]} खोजने और पैदल दूरी देखने के लिए Google Maps खोलें। कैब की सेवाएँ भी नीचे हैं।`,`మీ దగ్గరలోని ${label[2]} వెతకడానికి, నడక దూరం చూడటానికి Google Maps తెరవండి. క్యాబ్ సేవలు కూడా కింద ఉన్నాయి.`);
}
