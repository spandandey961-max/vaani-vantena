export const VENUES=[
 {id:'railway',type:'railway',name:'Railway station',place:'Vijayawada Railway Station',city:'Vijayawada',localLanguage:'te',hint:'Trains, platforms, station facilities and onward travel'},
 {id:'bus-terminal',type:'bus-terminal',name:'Bus terminal',place:'Pandit Nehru Bus Station, Vijayawada',city:'Vijayawada',localLanguage:'te',hint:'Bus services, boarding and onward travel'},
 {id:'bus-stop',type:'bus-stop',name:'Bus stop',place:'Benz Circle bus stop, Vijayawada',city:'Vijayawada',localLanguage:'te',hint:'Nearby bus services, directions and pickup points'},
 {id:'supermarket',type:'supermarket',name:'Supermarket',place:'Green Basket, Vijayawada · Demo store',city:'Vijayawada',localLanguage:'te',hint:'Product search, aisle directions and staff conversation'}
];
export function localLanguageForPlace(place){
 const groups=[['te',/vijayawada|hyderabad|guntur|visakhapatnam|tirupati/i],['hi',/delhi|lucknow|jaipur|patna|varanasi|bhopal/i],['kn',/bengaluru|bangalore|mysuru|mysore/i],['ta',/chennai|madurai|coimbatore/i],['mr',/mumbai|pune|nagpur/i],['ml',/kochi|thiruvananthapuram|trivandrum/i],['bn',/kolkata/i],['gu',/ahmedabad|surat/i]];
 return groups.find(([,pattern])=>pattern.test(place))?.[0]||'en';
}
export function inferVenue(text){
 const match=text.match(/(?:i am|i'm|we are|currently|starting)\s+(?:at|in|from)\s+(.+)/i);
 if(!match)return null;
 const place=match[1].replace(/[.!?]+$/,'').trim();
 if(place.length<2||place.length>180)return null;
 const type=/rail|train|station/i.test(place)&&!/bus/i.test(place)?'railway':/bus.*(?:stand|terminal|station)/i.test(place)?'bus-terminal':/bus.*stop/i.test(place)?'bus-stop':/supermarket|store/i.test(place)?'supermarket':'public-place';
 return {id:'custom',type,name:VENUES.find(v=>v.type===type)?.name||'Public place',place,city:place.match(/vijayawada|hyderabad|guntur|bengaluru|chennai|delhi|mumbai/i)?.[0]||'',localLanguage:localLanguageForPlace(place),hint:'Your selected starting place'};
}
