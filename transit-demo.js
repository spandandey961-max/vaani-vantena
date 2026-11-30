// Fictional demo bus departures and train running-status records for Vijayawada & Andhra/Telangana corridors.
// Clearly labelled Demo Data in the UI — never presented as live railway/RTC ticketing inventory.

export const DEMO_BUSES=[
 {id:'bus-gnt-1',number:'APSRTC 101 · Metro Express',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Guntur',aliases:['guntur','guntoor','गुंटूर','గుంటూరు'],bay:'Bay 4',departure:'In 6 min',eta:'55 min',fare:45,ac:false,type:'Express',hi:'एपीएसआरटीसी 101 · मेट्रो एक्सप्रेस',te:'ఏపీఎస్‌ఆర్‌టీసీ 101 · మెట్రో ఎక్స్‌ప్రెస్'},
 {id:'bus-gnt-2',number:'APSRTC 114 · Palle Velugu',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Guntur',aliases:['guntur','guntoor','गुंटूर','గుంటూరు'],bay:'Bay 5',departure:'In 14 min',eta:'1 hr 10 min',fare:35,ac:false,type:'Ordinary',hi:'एपीएसआरटीसी 114 · पल्ले वेलुगु',te:'ఏపీఎస్‌ఆర్‌టీసీ 114 · పల్లె వెలుగు'},
 {id:'bus-gnt-3',number:'APSRTC 122 · Super Luxury AC',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Guntur',aliases:['guntur','guntoor','गुंटूर','గుంటూరు'],bay:'Bay 2',departure:'In 22 min',eta:'48 min',fare:75,ac:true,type:'AC Luxury',hi:'एपीएसआरटीसी 122 · सुपर लग्ज़री एसी',te:'ఏపీఎస్‌ఆర్‌టీసీ 122 · సూపర్ లగ్జరీ ఏసీ'},
 {id:'bus-hyd-1',number:'APSRTC 204 · Indra AC',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Hyderabad',aliases:['hyderabad','secunderabad','hyd','हैदराबाद','హైదరాబాద్'],bay:'Bay 12',departure:'In 15 min',eta:'4 hr 45 min',fare:490,ac:true,type:'AC Seater',hi:'एपीएसआरटीसी 204 · इंद्रा एसी',te:'ఏపీఎస్‌ఆర్‌టీసీ 204 · ఇంద్ర ఏసీ'},
 {id:'bus-hyd-2',number:'TSRTC 218 · Garuda Plus',operator:'TSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Hyderabad',aliases:['hyderabad','secunderabad','hyd','हैदराबाद','హైదరాబాద్'],bay:'Bay 14',departure:'In 30 min',eta:'4 hr 30 min',fare:560,ac:true,type:'Volvo AC',hi:'टीएसआरटीसी 218 · गरुड़ प्लस एसी',te:'టీఎస్‌ఆర్‌టీసీ 218 · గరుడ ప్లస్ ఏసీ'},
 {id:'bus-hyd-3',number:'APSRTC 225 · Super Luxury',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Hyderabad',aliases:['hyderabad','secunderabad','hyd','हैदराबाद','హైదరాబాద్'],bay:'Bay 11',departure:'In 40 min',eta:'5 hr 10 min',fare:360,ac:false,type:'Super Luxury',hi:'एपीएसआरटीसी 225 · सुपर लग्ज़री',te:'ఏపీఎస్‌ఆర్‌టీసీ 225 · సూపర్ లగ్జరీ'},
 {id:'bus-tpt-1',number:'APSRTC 308 · Amaravati AC',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Tirupati',aliases:['tirupati','तिरुपति','తిరుపతి'],bay:'Bay 18',departure:'In 25 min',eta:'7 hr 20 min',fare:640,ac:true,type:'AC Sleeper',hi:'एपीएसआरटीसी 308 · अमरावती एसी',te:'ఏపీఎస్‌ఆర్‌టీసీ 308 · అమరావతి ఏసీ'},
 {id:'bus-vskp-1',number:'APSRTC 410 · Night Rider AC',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Visakhapatnam',aliases:['visakhapatnam','vizag','विशाखापत्तनम','విశాఖపట్నం'],bay:'Bay 20',departure:'In 35 min',eta:'6 hr 30 min',fare:610,ac:true,type:'AC Seater',hi:'एपीएसआरटीसी 410 · नाइट राइडर एसी',te:'ఏపీఎస్‌ఆర్‌టీసీ 410 · నైట్ రైడర్ ఏసీ'},
 {id:'bus-chn-1',number:'APSRTC 502 · Garuda AC',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Chennai',aliases:['chennai','चेन्नई','చెన్నై'],bay:'Bay 22',departure:'In 45 min',eta:'7 hr 45 min',fare:720,ac:true,type:'Volvo AC',hi:'एपीएसआरटीसी 502 · गरुड़ एसी',te:'ఏపీఎస్‌ఆర్‌టీసీ 502 · గరుడ ఏసీ'},
 {id:'bus-blr-1',number:'APSRTC 605 · Vennela Sleeper',operator:'APSRTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'Bengaluru',aliases:['bengaluru','bangalore','बेंगलुरु','బెంగళూరు'],bay:'Bay 24',departure:'In 50 min',eta:'10 hr 30 min',fare:980,ac:true,type:'AC Sleeper',hi:'एपीएसआरटीसी 605 · वेनेला स्लीपर',te:'ఏపీఎస్‌ఆర్‌టీసీ 605 · వెన్నెల స్లీపర్'},
 {id:'bus-loc-1',number:'City Bus 24 · River Road',operator:'City RTC',from:'Pandit Nehru Bus Station, Vijayawada',to:'River Hostel',aliases:['river','hostel','रिवर','రివర్'],bay:'Bay 4',departure:'In 10 min',eta:'20 min',fare:30,ac:false,type:'City Bus',hi:'सिटी बस 24 · रिवर रोड',te:'సిటీ బస్సు 24 · రివర్ రోడ్'}
];

export const DEMO_TRAINS=[
 {
  number:'01725',
  name:'Vijayawada – Guntur Special Express',
  hi:'01725 विजयवाड़ा – गुंटूर स्पेशल एक्सप्रेस',
  te:'01725 విజయవాడ – గుంటూరు స్పెషల్ ఎక్స్‌ప్రెస్',
  from:'Vijayawada Jn (BZA)',
  to:'Guntur Jn (GNT)',
  aliases:['guntur','guntoor','vijayawada','गुंटूर','గుంటూరు','01725'],
  platform:'Platform 3',
  status:'On Time · Arriving in 12 min',
  statusHi:'समय पर · 12 मिनट में आ रही है',
  statusTe:'సమయానికి ఉంది · 12 నిమిషాల్లో వస్తుంది',
  currentLocation:'Approaching Krishna Canal Jn (KCC) — 4 km away',
  currentLocationHi:'कृष्णा कैनाल जंक्शन (KCC) के पास — 4 किमी दूर',
  currentLocationTe:'కృష్ణా కెనాల్ జంక్షన్ (KCC) వద్ద ఉంది — 4 కి.మీ దూరంలో',
  scheduledDeparture:'18:45',
  expectedDeparture:'18:45',
  fare:45,
  stops:['Vijayawada Jn (BZA)','Krishna Canal (KCC)','Mangalagiri (MAG)','Namburu (NBR)','Guntur Jn (GNT)'],
  currentStopIndex:1
 },
 {
  number:'07024',
  name:'Vijayawada – Guntur MEMU Passenger',
  hi:'07024 विजयवाड़ा – गुंटूर मेमू पैसेंजर',
  te:'07024 విజయవాడ – గుంటూరు మెమూ ప్యాసింజర్',
  from:'Vijayawada Jn (BZA)',
  to:'Guntur Jn (GNT)',
  aliases:['guntur','guntoor','गुंटूर','గుంటూరు','07024'],
  platform:'Platform 2',
  status:'Boarding now · Departs in 8 min',
  statusHi:'बोर्डिंग शुरू · 8 मिनट में रवाना होगी',
  statusTe:'బోర్డింగ్ జరుగుతోంది · 8 నిమిషాల్లో బయలుదేరుతుంది',
  currentLocation:'At Vijayawada Jn (BZA) Platform 2',
  currentLocationHi:'विजयवाड़ा जंक्शन (BZA) प्लेटफॉर्म 2 पर खड़ी है',
  currentLocationTe:'విజయవాడ జంక్షన్ (BZA) ప్లాట్‌ఫారమ్ 2 వద్ద ఉంది',
  scheduledDeparture:'19:05',
  expectedDeparture:'19:05',
  fare:30,
  stops:['Vijayawada Jn (BZA)','Krishna Canal (KCC)','Mangalagiri (MAG)','Guntur Jn (GNT)'],
  currentStopIndex:0
 },
 {
  number:'17201',
  name:'Golconda Express',
  hi:'17201 गोलकोंडा एक्सप्रेस',
  te:'17201 గోల్కొండ ఎక్స్‌ప్రెస్',
  from:'Guntur Jn (GNT)',
  to:'Secunderabad / Hyderabad (SC)',
  aliases:['guntur','hyderabad','secunderabad','गुंटूर','हैदराबाद','గుంటూరు','హైదరాబాద్','17201'],
  platform:'Platform 4',
  status:'Running 10 min late',
  statusHi:'10 मिनट की देरी से चल रही है',
  statusTe:'10 నిమిషాలు ఆలస్యంగా నడుస్తోంది',
  currentLocation:'Crossed Mangalagiri (MAG) — next Vijayawada Jn',
  currentLocationHi:'मंगलगिरि (MAG) पार कर चुकी है — अगला स्टॉप विजयवाड़ा जं.',
  currentLocationTe:'మంగళగిరి (MAG) దాటింది — తదుపరి స్టేషన్ విజయవాడ జం.',
  scheduledDeparture:'19:20',
  expectedDeparture:'19:30',
  fare:155,
  stops:['Guntur Jn (GNT)','Mangalagiri (MAG)','Vijayawada Jn (BZA)','Khammam (KMT)','Warangal (WL)','Secunderabad (SC)'],
  currentStopIndex:1
 },
 {
  number:'12795',
  name:'Vijayawada – Lingampalli Intercity Express',
  hi:'12795 विजयवाड़ा – लिंगमपल्ली इंटरसिटी एक्सप्रेस',
  te:'12795 విజయవాడ – లింగంపల్లి ఇంటర్‌సిటీ ఎక్స్‌ప్రెస్',
  from:'Vijayawada Jn (BZA)',
  to:'Hyderabad / Secunderabad (SC)',
  aliases:['hyderabad','secunderabad','lingampalli','हैदराबाद','హైదరాబాద్','12795'],
  platform:'Platform 1',
  status:'On Time · Departs in 25 min',
  statusHi:'समय पर · 25 मिनट में रवाना होगी',
  statusTe:'సమయానికి ఉంది · 25 నిమిషాల్లో బయలుదేరుతుంది',
  currentLocation:'Positioned at Vijayawada Jn (BZA) Platform 1',
  currentLocationHi:'विजयवाड़ा जंक्शन (BZA) प्लेटफॉर्म 1 पर तैयार है',
  currentLocationTe:'విజయవాడ జంక్షన్ (BZA) ప్లాట్‌ఫారమ్ 1 వద్ద సిద్ధంగా ఉంది',
  scheduledDeparture:'19:40',
  expectedDeparture:'19:40',
  fare:165,
  stops:['Vijayawada Jn (BZA)','Guntur Jn (GNT)','Nalgonda (NLDA)','Secunderabad (SC)','Lingampalli (LPI)'],
  currentStopIndex:0
 },
 {
  number:'12727',
  name:'Godavari Superfast Express',
  hi:'12727 गोदावरी सुपरफास्ट एक्सप्रेस',
  te:'12727 గోదావరి సూపర్‌ఫాస్ట్ ఎక్స్‌ప్రెస్',
  from:'Visakhapatnam (VSKP)',
  to:'Hyderabad Deccan (HYB)',
  aliases:['hyderabad','visakhapatnam','vizag','हैदराबाद','विशाखापत्तनम','హైదరాబాద్','విశాఖపట్నం','12727'],
  platform:'Platform 6',
  status:'On Time · Arriving in 18 min',
  statusHi:'समय पर · 18 मिनट में आ रही है',
  statusTe:'సమయానికి ఉంది · 18 నిమిషాల్లో వస్తుంది',
  currentLocation:'Crossed Eluru (EE) — approaching Vijayawada Jn',
  currentLocationHi:'एलुरु (EE) पार कर चुकी है — विजयवाड़ा की ओर',
  currentLocationTe:'ఏలూరు (EE) దాటింది — విజయవాడ వైపు వస్తోంది',
  scheduledDeparture:'22:15',
  expectedDeparture:'22:15',
  fare:240,
  stops:['Visakhapatnam (VSKP)','Rajahmundry (RJY)','Eluru (EE)','Vijayawada Jn (BZA)','Khammam (KMT)','Secunderabad (SC)','Hyderabad (HYB)'],
  currentStopIndex:2
 },
 {
  number:'12711',
  name:'Pinakini Superfast Express',
  hi:'12711 पिनाकिनी सुपरफास्ट एक्सप्रेस',
  te:'12711 పినాకిని సూపర్‌ఫాస్ట్ ఎక్స్‌ప్రెస్',
  from:'Vijayawada Jn (BZA)',
  to:'Chennai Central (MAS)',
  aliases:['chennai','nellore','ongole','चेन्नई','చెన్నై','12711'],
  platform:'Platform 5',
  status:'On Time · Next departure',
  statusHi:'समय पर · अगली प्रस्थान ट्रेन',
  statusTe:'సమయానికి ఉంది · తదుపరి బయలుదేరే రైలు',
  currentLocation:'At Vijayawada Jn (BZA) yard — platforming soon',
  currentLocationHi:'विजयवाड़ा जंक्शन यार्ड में — जल्द प्लेटफॉर्म 5 पर लगेगी',
  currentLocationTe:'విజయవాడ జంక్షన్ యార్డ్‌లో ఉంది — త్వరలో ప్లాట్‌ఫారమ్ 5కి వస్తుంది',
  scheduledDeparture:'06:00',
  expectedDeparture:'06:00',
  fare:190,
  stops:['Vijayawada Jn (BZA)','Tenali (TEL)','Ongole (OGL)','Nellore (NLR)','Gudur (GDR)','Chennai Central (MAS)'],
  currentStopIndex:0
 }
];

function normalizeDigits(str=''){
 return String(str||'').replace(/[\u0966-\u096f\u0c66-\u0c6f]/g,c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xc66?0xc66:0x966)));
}

export function extractTrainNumber(text=''){
 const clean=normalizeDigits(text);
 const m=clean.match(/\b(\d{4,5})\b/);
 if(!m)return '';
 const num=m[1];
 // Avoid treating prices like "200" or years like "2026" as train numbers unless train context or 5 digits
 if(num.length===5)return num;
 if(/(?:train|express|passenger|memu|number|no\.?|ट्रेन|गाड़ी|రైలు|ట్రైన్|నంబర్)/i.test(clean)&&!/^20\d{2}$/.test(num))return num;
 return '';
}

export function findDemoBuses(destination='',origin=''){
 const dest=String(destination||'').trim().toLowerCase();
 if(!dest)return DEMO_BUSES.slice(0,6);
 const matched=DEMO_BUSES.filter(b=>b.to.toLowerCase().includes(dest)||dest.includes(b.to.toLowerCase())||b.aliases.some(a=>dest.includes(a.toLowerCase())));
 if(matched.length)return matched;
 // Generate clean corridor demo buses for any other city so bus-only views stay useful
 const label=destination.trim();
 return [
  {id:'bus-dyn-1',number:'APSRTC Express · '+label,operator:'APSRTC',from:origin||'Nearest Bus Stand',to:label,aliases:[],bay:'Main Express Bay (Demo)',departure:'Every 30 min (Demo)',eta:'Check route map',fare:null,ac:false,type:'Express',hi:'एपीएसआरटीसी एक्सप्रेस · '+label,te:'ఏపీఎస్‌ఆర్‌టీసీ ఎక్స్‌ప్రెస్ · '+label},
  {id:'bus-dyn-2',number:'Super Luxury AC · '+label,operator:'RTC / Intercity',from:origin||'Nearest Bus Stand',to:label,aliases:[],bay:'AC Coach Bay (Demo)',departure:'Hourly (Demo)',eta:'Check route map',fare:null,ac:true,type:'AC Luxury',hi:'सुपर लग्ज़री एसी · '+label,te:'సూపర్ లగ్జరీ ఏసీ · '+label}
 ];
}

export function findDemoTrains(queryOrDestination=''){
 const q=normalizeDigits(String(queryOrDestination||'')).trim().toLowerCase();
 const num=extractTrainNumber(q);
 if(num){
  const exact=DEMO_TRAINS.find(t=>t.number===num);
  if(exact)return {exact,list:[exact],searchedNumber:num};
  return {exact:null,list:DEMO_TRAINS.slice(0,4),searchedNumber:num};
 }
 if(!q)return {exact:null,list:DEMO_TRAINS.slice(0,5),searchedNumber:''};
 const matched=DEMO_TRAINS.filter(t=>t.to.toLowerCase().includes(q)||t.from.toLowerCase().includes(q)||q.includes(t.to.toLowerCase())||t.aliases.some(a=>q.includes(a.toLowerCase())));
 return {exact:null,list:matched.length?matched:DEMO_TRAINS.slice(0,4),searchedNumber:''};
}
