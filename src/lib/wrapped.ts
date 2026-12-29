// @ts-nocheck
import { cleanName } from './clean';
export const SQL_Q=`select m.title name,m.duration dur,m.play_count plays,m.last_played_date last,m.release_date rel,
ar.name artist,al.title album,al.nb_tracks total,g.name genre,f.mrl uri,fo.path folder
from Media m left join Artist ar on ar.id_artist=m.artist_id left join Album al on al.id_album=m.album_id
left join Genre g on g.id_genre=m.genre_id left join File f on f.media_id=m.id_media and f.type=1
left join Folder fo on fo.id_folder=m.folder_id where m.play_count>0 and m.subtype!=1 and m.type!=1 group by m.id_media`;
const clean = s => cleanName(s || '').trim();
const sum=(a,k)=>a.reduce((t,x)=>t+x[k],0), r1=n=>Math.round(n*10)/10;
function group(rows,key){const m=new Map();rows.forEach(r=>[].concat(key(r)||[]).forEach(k=>{if(!m.has(k))m.set(k,[]);m.get(k).push(r)}));
 return [...m].map(([name,t])=>({name,t,plays:sum(t,'plays'),minutes:r1(sum(t,'min'))})).sort((a,b)=>b.plays-a.plays)}
export function build(raw){
 const yr=r=>r.last?new Date(r.last*1000).getFullYear():0;
 const year=Math.max(0,...raw.map(yr));
 const rows=raw.filter(r=>yr(r)===year).map(r=>({...r,name:clean(r.name)||'Untitled',artist:clean(r.artist),album:clean(r.album),genre:clean(r.genre),min:r.plays*Math.max(0,r.dur)/60000}));
 if(!rows.length)throw Error('No played audio found. Play some tracks in VLC, then export the database again.');
 const pod=r=>/podcast/i.test(r.genre+' '+r.folder);
 const music=rows.filter(r=>!pod(r)).sort((a,b)=>b.plays-a.plays);
 const month=t=>new Date(t*1000).toLocaleString('en',{month:'short'}).toUpperCase();
 const artists=split=>{const g=group(music,r=>split?r.artist.split(/\s*(?:,|&|;|\bfeat\.?|\bft\.)\s*/i).filter(Boolean):(/[,&;]|feat|ft\./i.test(r.artist)?null:r.artist||null));
  const all=sum(music,'plays')||1;
  return g.slice(0,25).map((a,i)=>({name:a.name,plays:a.plays,minutes:a.minutes,distinctTracks:a.t.length,
   distinctDays:new Set(a.t.map(x=>new Date(x.last*1000).toDateString())).size,
   firstStream:new Date(Math.min(...a.t.map(x=>x.last))*1000).toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'}),
   topTrack:a.t[0].name,percentile:r1(a.plays/all*100)+'% of plays',globalRank:'#'+(i+1)+' for you',
   listeningPower:Math.round(1000*Math.sqrt(a.plays/g[0].plays)),imageUrl:'',thankYouClip:`${a.plays} plays, led by ${a.t[0].name}.`}))};
 const albums=group(music,r=>r.album&&!/unknown/i.test(r.album)?r.album:null).slice(0,25).map(a=>({name:a.name,plays:a.plays,minutes:a.minutes,tracksPlayed:a.t.length,totalTracks:Math.max(a.t.length,a.t[0].total||0),releaseType:a.t.length>1?'Album':'Single',posterUrl:''}));
 const tagged=music.filter(r=>r.genre&&!/masstamilan|unknown/i.test(r.genre));
 const genres=group(tagged,r=>r.genre).slice(0,25).map(g=>({name:g.name,minutes:g.minutes,share:Math.round(g.plays/sum(tagged,'plays')*100),subBreakdown:group(g.t,r=>r.artist||null).slice(0,3).map(a=>a.name).join(' · ')}));
 const journey=[0,1,2,3].map(q=>{const t=music.find(r=>Math.floor(new Date(r.last*1000).getMonth()/3)===q);return{quarter:'Q'+(q+1),song:t?t.name:'—',note:t?t.plays+' plays':'Nothing last played here'}});
 const all=artists(true);
 return{year:String(year),artwork:{},totals:{minutes:r1(sum(music,'min')),plays:sum(music,'plays'),tracks:music.length,artists:group(music,r=>r.artist.split(/\s*[,&;]\s*/).filter(Boolean)).length,albums:group(music,r=>r.album||null).length,genres:group(tagged,r=>r.genre).length},
  artistsCollab:all,artistsSolo:artists(false),albums,genres,songJourney:journey,
  songs:music.slice(0,25).map(r=>({name:r.name,artist:r.artist||'Unknown artist',plays:r.plays,peakMonth:month(r.last),uri:r.uri}))};
}
