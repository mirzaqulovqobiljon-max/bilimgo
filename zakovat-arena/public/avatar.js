// Mahalliy SVG qahramonlar; foydalanuvchi yuborgan URL ishlatilmaydi.
export const characters=Object.freeze({titan:'Titan',phoenix:'Phoenix',shadow:'Shadow',cyber:'Cyber',nova:'Nova',storm:'Storm'});
export function characterId(value){return Object.hasOwn(characters,value)?value:'titan';}
export function avatar(value,cls='character-art'){const id=characterId(value);const img=document.createElement('img');img.src='/avatars/'+id+'.svg';img.alt=characters[id];img.className=cls;img.width=160;img.height=184;img.decoding='async';return img;}
export function displayName(value){const s=typeof value==='string'?value:'';return /^Arena_[a-f0-9]{32}$/.test(s)?'Arena-'+s.slice(6,14).toUpperCase():s.replaceAll('_',' ');}
