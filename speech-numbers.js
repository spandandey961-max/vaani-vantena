const HI=['शून्य','एक','दो','तीन','चार','पाँच','छह','सात','आठ','नौ','दस','ग्यारह','बारह','तेरह','चौदह','पंद्रह','सोलह','सत्रह','अठारह','उन्नीस','बीस','इक्कीस','बाईस','तेईस','चौबीस','पच्चीस','छब्बीस','सत्ताईस','अट्ठाईस','उनतीस','तीस','इकतीस','बत्तीस','तैंतीस','चौंतीस','पैंतीस','छत्तीस','सैंतीस','अड़तीस','उनतालीस','चालीस','इकतालीस','बयालीस','तैंतालीस','चवालीस','पैंतालीस','छियालीस','सैंतालीस','अड़तालीस','उनचास','पचास','इक्यावन','बावन','तिरपन','चौवन','पचपन','छप्पन','सत्तावन','अट्ठावन','उनसठ','साठ','इकसठ','बासठ','तिरसठ','चौंसठ','पैंसठ','छियासठ','सड़सठ','अड़सठ','उनहत्तर','सत्तर','इकहत्तर','बहत्तर','तिहत्तर','चौहत्तर','पचहत्तर','छिहत्तर','सतहत्तर','अठहत्तर','उनासी','अस्सी','इक्यासी','बयासी','तिरासी','चौरासी','पचासी','छियासी','सत्तासी','अट्ठासी','नवासी','नब्बे','इक्यानवे','बानवे','तिरानवे','चौरानवे','पंचानवे','छियानवे','सत्तानवे','अट्ठानवे','निन्यानवे'];
const TE=['సున్నా','ఒకటి','రెండు','మూడు','నాలుగు','ఐదు','ఆరు','ఏడు','ఎనిమిది','తొమ్మిది','పది','పదకొండు','పన్నెండు','పదమూడు','పద్నాలుగు','పదిహేను','పదహారు','పదిహేడు','పద్దెనిమిది','పంతొమ్మిది'];
const TENS=['','','ఇరవై','ముప్పై','నలభై','యాభై','అరవై','డెబ్బై','ఎనభై','తొంభై'];
export function numberWords(value,lang){
 const n=Math.floor(value);if(!Number.isFinite(n)||n<0)return String(value);
 const words=x=>numberWords(x,lang),join=(a,b)=>a+(b?' '+words(b):'');
 if(lang==='hi'){if(n<100)return HI[n];if(n<1000)return join(words(Math.floor(n/100))+' सौ',n%100);if(n<100000)return join(words(Math.floor(n/1000))+' हज़ार',n%1000);if(n<10000000)return join(words(Math.floor(n/100000))+' लाख',n%100000);}
 if(lang==='te'){if(n<20)return TE[n];if(n<100)return join(TENS[Math.floor(n/10)],n%10);if(n<200)return n===100?'వంద':join('నూట',n-100);if(n<1000)return join(words(Math.floor(n/100))+' వందల',n%100);if(n<100000)return join(words(Math.floor(n/1000))+' వేల',n%1000);if(n<10000000)return join(words(Math.floor(n/100000))+' లక్షల',n%100000);}
 return String(n).split('').map(d=>lang==='hi'?HI[Number(d)]:TE[Number(d)]).join(' ');
}
export function normalizeSpeechText(text,lang){
 if(!['hi','te'].includes(lang))return text;
 const digit=c=>String(c.charCodeAt(0)-(c.charCodeAt(0)>=0xc66?0xc66:0x966));
 const value=text.replace(/[\u0966-\u096f\u0c66-\u0c6f]/g,digit);
 const say=n=>n.includes('.')?numberWords(Number(n.split('.')[0]),lang)+(lang==='hi'?' दशमलव ':' దశాంశం ')+n.split('.')[1].split('').map(d=>numberWords(Number(d),lang)).join(' '):numberWords(Number(n),lang);
 return value.replace(/₹\s*(\d+(?:\.\d+)?)/g,(_,n)=>say(n)+(lang==='hi'?' रुपये':' రూపాయలు')).replace(/\d+(?:\.\d+)?/g,say);
}
