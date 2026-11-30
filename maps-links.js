export function isMapPoint(point){return !!point&&typeof point.latitude==='number'&&Number.isFinite(point.latitude)&&point.latitude>=-90&&point.latitude<=90&&typeof point.longitude==='number'&&Number.isFinite(point.longitude)&&point.longitude>=-180&&point.longitude<=180;}
export function buildMapLinks({point=null,origin='',query='supermarkets',destination='',destinationPoint=null}={}){
 const start=isMapPoint(point)?point.latitude+','+point.longitude:origin;
 const end=isMapPoint(destinationPoint)?destinationPoint.latitude+','+destinationPoint.longitude:destination;
 const search=new URL('https://www.google.com/maps/search/');search.searchParams.set('api','1');search.searchParams.set('query',query+(start?' near '+start:''));
 const route=mode=>{const url=new URL('https://www.google.com/maps/dir/');url.searchParams.set('api','1');if(start)url.searchParams.set('origin',start);if(end)url.searchParams.set('destination',end);url.searchParams.set('travelmode',mode);return url.href;};
 return {search:search.href,walking:route('walking'),driving:route('driving')};
}
