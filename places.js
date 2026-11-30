// Authored city names for entity resolution, not a geocoder or acoustic model.
export const PLACES=[
 ['guntur','Guntur','गुंटूर','గుంటూరు',['guntoor','gunturu','गुंतूर','गुंटुर']],
 ['hyderabad','Hyderabad','हैदराबाद','హైదరాబాద్',['hydrabad','हैद्राबाद','హైదరాబాదు']],
 ['vijayawada','Vijayawada','विजयवाड़ा','విజయవాడ',['vijaywada','विजयवाडा']],
 ['visakhapatnam','Visakhapatnam','विशाखापट्टनम','విశాఖపట్నం',['vizag','विशाखापटनम','వైజాగ్']],
 ['tirupati','Tirupati','तिरुपति','తిరుపతి',[]],
 ['bengaluru','Bengaluru','बेंगलुरु','బెంగళూరు',['bangalore','बेंगलोर']],
 ['chennai','Chennai','चेन्नई','చెన్నై',['madras']],
 ['delhi','Delhi','दिल्ली','ఢిల్లీ',['new delhi','नई दिल्ली']],
 ['mumbai','Mumbai','मुंबई','ముంబై',['bombay']],
 ['pune','Pune','पुणे','పుణె',['poona']],
 ['kolkata','Kolkata','कोलकाता','కోల్‌కతా',['calcutta']],
 ['patna','Patna','पटना','పాట్నా',[]],
 ['lucknow','Lucknow','लखनऊ','లక్నో',[]],
 ['jaipur','Jaipur','जयपुर','జైపూర్',[]],
 ['kochi','Kochi','कोच्चि','కొచ్చి',['cochin']],
 ['warangal','Warangal','वारंगल','వరంగల్',[]],
 ['nellore','Nellore','नेल्लोर','నెల్లూరు',[]],
 ['kurnool','Kurnool','कर्नूल','కర్నూలు',[]],
 ['ongole','Ongole','ओंगोल','ఒంగోలు',[]],
 ['tenali','Tenali','तेनाली','తెనాలి',[]],
 ['secunderabad','Secunderabad','सिकंदराबाद','సికింద్రాబాద్',[]],
 ['amaravati','Amaravati','अमरावती','అమరావతి',['amravati']]
].map(([id,en,hi,te,aliases])=>({id,en,hi,te,aliases:[en,hi,te,...aliases]}));
function contains(text,alias){return /^[a-z]/i.test(alias)?new RegExp('(?:^|[^a-z])'+alias+'(?=$|[^a-z])','i').test(text):text.includes(alias);}
export function knownPlace(text){const value=String(text||'').normalize('NFKC');return PLACES.find(p=>p.aliases.some(a=>contains(value,a)))||null;}
export function placeName(text,language='en'){const place=knownPlace(text);return place&&place.aliases.some(a=>a.toLowerCase()===String(text).toLowerCase())?place[language]||place.en:String(text||'');}
export function routeEntities(input){
 const text=String(input||'').normalize('NFKC').trim();
 const canonical=value=>{const p=knownPlace(value);return p&&p.aliases.some(a=>a.toLowerCase()===value.toLowerCase())?p.en:value;};
 const explicit=text.match(/\bfrom\s+(.+?)\s+to\s+(.+)/i)||text.match(/(.+?)\s+से\s+(.+?)(?:\s+(?:जाना|जाने|पहुँचना|पहुंचना)|$)/)||text.match(/(.+?)\s*(?:నుంచి|నుండి)\s*(.+?)(?:\s*(?:కి|కు)\s*(?:వెళ్ల|వెళ్ళ)|$)/);
 if(explicit){const clean=v=>v.replace(/\s+(?:by|with|today|tomorrow|please)\b.*$/i,'').replace(/^(?:I am |मैं |मुझे |నేను |నాకు )/i,'').trim();const origin=clean(explicit[1]),destination=clean(explicit[2]);return {origin:canonical(origin),destination:canonical(destination)};}
 const requested=text.match(/\b(?:go|travel|ride|reach)\s+(?:to\s+)?(.+)/i)||text.match(/\b(?:take me to|get to)\s+(.+)/i)||text.match(/\b(?:cab|taxi|bus|auto|train)\s+(?:to|for)\s+(.+)/i);
 if(requested){const value=requested[1].replace(/[.!?]+$/,'').replace(/\s+(?:by|with|today|tomorrow|tonight|please)\b.*$/i,'').trim();if(value.length>1)return {origin:null,destination:canonical(value)};}
 const candidates=PLACES.flatMap(p=>p.aliases.map(a=>({p,a,index:text.toLowerCase().lastIndexOf(a.toLowerCase())})).filter(x=>x.index>=0&&contains(text,x.a))).sort((a,b)=>b.index-a.index||b.a.length-a.a.length);
 return {origin:null,destination:candidates[0]?.p.en||null};
}
