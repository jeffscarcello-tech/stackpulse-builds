/* ---------- StackPulse storyline: the drawings ----------
   Every function gives a piece of SVG with its feet at 0,0. Uses the avatar's helpers (P, R, shade, INK) and players. All of it is original art. */
const SA = (() => {
const $c=(cx,cy,r,f,o='')=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${f}" ${o}/>`;
const ST=(w=2.4)=>`stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const p=(d,f,o=ST())=>`<path d="${d}" fill="${f}" ${o}/>`;
const G=(x,y,s,inner,o='')=>`<g transform="translate(${x},${y}) scale(${Array.isArray(s)?s.join(','):s})" ${o}>${inner}</g>`;
const T=(x,y,t,z,f='#fff',o='')=>`<text x="${x}" y="${y}" font-size="${z}" fill="${f}" font-weight="900" text-anchor="middle" ${o}>${t}</text>`;
const cup=(x,y,w,h,col,sw=2.4)=>G(x,y,1,p(`M${-w/2},0 L${-w*.34},${-h} L${w*.34},${-h} L${w/2},0 Z`,col,ST(sw))+p(`M${-w/2},0 L${-w*.47},${-h*.16} H${w*.47} L${w/2},0 Z`,shade(col,-.18),ST(sw*.8))+`<path d="M${-w*.22},${-h*.84} L${-w*.3},${-h*.32}" stroke="#fff" stroke-opacity=".6" stroke-width="${w*.07}" stroke-linecap="round"/>`);
const shadow=(x,y,rx,ry=rx*.28,o=.25)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#1b0f45" opacity="${o}"/>`;
const pyramid=(x,y,n,w,h,cols,sw=2)=>{let s='';for(let r=0;r<n;r++)for(let k=0;k<n-r;k++)s+=cup(x+(k-(n-r-1)/2)*(w+1),y-r*h,w,h,cols[(r+k)%cols.length],sw);return s};
const eyes=(x,y,g,r,mad)=>[-1,1].map(s=>$c(x+s*g,y,r,'#fff',ST(r*.28))+$c(x+s*g+r*.12,y+r*.1,r*.5,INK)+$c(x+s*g+r*.3,y-r*.15,r*.18,'#fff')+(mad?`<path d="M${x+s*(g+r*1.1)},${y-r*1.5} L${x+s*(g-r*.9)},${y-r*.75}" stroke="${INK}" stroke-width="${r*.42}" stroke-linecap="round"/>`:'')).join('');
const M={
 slosh:(c='#8fe03a')=>shadow(0,0,56)+p('M-54,-4 C-62,-30 -40,-44 -26,-46 C-22,-66 20,-68 28,-46 C48,-42 60,-26 52,-4 C44,4 30,-2 20,3 C8,8 -8,2 -18,4 C-32,8 -46,4 -54,-4 Z',c)+`<path d="M-40,-24 C-38,-34 -30,-38 -24,-38" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>`+G(4,-54,1,`<g transform="rotate(16)">${cup(0,0,54,44,'#ff3d84')}</g>`)+eyes(0,-32,15,10,1)+p('M-14,-14 Q0,-4 14,-14 Q0,-10 -14,-14 Z','#3a1030')+$c(-44,-60,5,c,ST(2))+$c(46,-66,4,c,ST(2)),
 wobblet:(c='#ff8a2b')=>shadow(0,0,34)+p('M-14,-14 V-2 H-24 M14,-14 V-2 H24','none',ST(6))+cup(0,-12,70,74,c,2.8)+eyes(0,-52,13,11,1)+p('M-12,-30 L-6,-35 L0,-30 L6,-35 L12,-30','none',ST(3)),
 jaw:(c='#8c4dff')=>shadow(0,0,46)+cup(0,0,92,52,c,2.8)+p('M-32,-52 L-26,-66 L-19,-52 L-11,-66 L-4,-52 L4,-66 L11,-52 L19,-66 L26,-52 L32,-66 L34,-52 Z','#fff',ST(2))+`<g transform="translate(0,-68) rotate(-7)">${cup(0,0,86,48,shade(c,.12),2.8)}${eyes(0,-26,15,11,1)}</g>`+`<g transform="translate(-6,-118) rotate(-12)">${cup(0,0,50,34,'#ffd23f',2.4)}</g>`
};
const tree=(x,y,s,c='#2fae62')=>G(x,y,s,shadow(0,0,24)+p('M-6,0 L-5,-26 H5 L6,0 Z','#8a5a2c')+p('M-30,-34 C-36,-56 -20,-66 -14,-66 C-10,-84 14,-84 16,-66 C32,-64 36,-46 28,-34 C20,-22 -22,-22 -30,-34 Z',c)+`<path d="M-18,-48 C-18,-58 -8,-62 -4,-62" stroke="#fff" stroke-opacity=".45" stroke-width="5" fill="none" stroke-linecap="round"/>`);
const house=(x,y,s,c,lit)=>G(x,y,s,shadow(0,0,60,13)+cup(0,0,110,92,c,3)+p('M-14,0 V-26 C-14,-42 14,-42 14,-26 V0 Z','#5b3417')+$c(8,-16,2.4,'#ffd23f')+[-1,1].map(k=>R(k*30-9,-52,18,18,5,lit||'#ffe9a0',2.4)+`<path d="M${k*30},-52 v18 M${k*30-9},-43 h18" stroke="${INK}" stroke-width="2"/>`).join('')+R(-16,-114,32,22,4,shade(c,.25),2.6));
const chest=(x,y,s,open)=>G(x,y,s,shadow(0,0,26)+(open?p('M-24,-22 C-30,-44 30,-44 24,-22 Z','#6b3a12')+p('M-20,-20 C-14,-34 14,-34 20,-20 Z','#ffd23f')+[-9,2,11].map(i=>$c(i,-26,5,'#ffd23f',ST(1.6))).join(''):p('M-24,-20 C-24,-42 24,-42 24,-20 Z','#c2702a'))+R(-24,-22,48,22,3,'#a4571c')+p('M-24,-11 H24','none',ST(2))+R(-6,-26,12,13,3,'#ffd23f',2));
const coin=(x,y,r=8)=>$c(x,y,r,'#ffd23f',ST(2))+$c(x,y,r*.55,'#ffb21c')+`<path d="M${x-r*.4},${y-r*.45} l${r*.3},${-r*.15}" stroke="#fff" stroke-width="2" stroke-linecap="round"/>`;
const tuft=(x,y,c)=>`<path d="M${x-5},${y} q1,-6 -1,-9 M${x},${y} v-11 M${x+5},${y} q-1,-6 1,-9" stroke="${c}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`;
const flower=(x,y,c)=>[0,72,144,216,288].map(a=>$c(x+4.4*Math.cos(a/57.3),y+4.4*Math.sin(a/57.3),3.1,c)).join('')+$c(x,y,2.6,'#fff3b0');
const rock=(x,y,s,c='#9aa0b4')=>G(x,y,s,shadow(0,0,22)+p('M-22,0 L-18,-18 L-4,-28 L14,-22 L22,0 Z',c)+`<path d="M-10,-18 L-3,-22" stroke="#fff" stroke-opacity=".6" stroke-width="3.4" stroke-linecap="round"/>`);
const sign=(x,y,t)=>G(x,y,1,shadow(0,0,14)+p('M-3,0 V-22 H3 V0 Z','#8a5a2c')+R(-36,-46,72,26,5,'#d99a55')+T(0,-28,t,12,'#3a1c08'));
const bubble=(x,y,t,c='#fff')=>G(x,y,1,p('M-13,-34 h26 a6,6 0 0 1 6,6 v14 a6,6 0 0 1 -6,6 h-7 l-6,8 l-6,-8 h-7 a6,6 0 0 1 -6,-6 v-14 a6,6 0 0 1 6,-6 Z',c)+T(0,-14,t,18,INK));
const cape=(c)=>p('M-24,-98 C-52,-60 -50,-26 -46,-8 C-30,-14 -14,-4 0,-10 C14,-4 30,-14 46,-8 C50,-26 52,-60 24,-98 Z',c);
const spikes=(x,y,r1,r2,n,f,o=ST(3))=>{let d='';for(let i=0;i<n*2;i++){const a=i*Math.PI/n-1.57,r=i%2?r1:r2;d+=(i?'L':'M')+(x+r*Math.cos(a)).toFixed(1)+','+(y+r*Math.sin(a)).toFixed(1)}return p(d+'Z',f,o)};
const plat=(x,y,rx,c)=>`<ellipse cx="${x}" cy="${y+7}" rx="${rx}" ry="${rx*.26}" fill="${shade(c,-.3)}" ${ST(3)}/><ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${rx*.26}" fill="${c}" ${ST(3)}/>`;
const cloud=(x,y,s)=>G(x,y,s,'<path d="M-40,10 C-50,-12 -24,-22 -14,-14 C-6,-34 26,-30 26,-10 C44,-14 50,10 34,10 Z" fill="#fff" opacity=".85"/>');
/* a person: the app's own avatars, 215 tall before scaling. cp: cape colour */
const who=(look,h,view,cp)=>`<g transform="scale(${h/215})">`+(cp&&view!=='back'?cape(cp):'')+charMarkup(fixedLook(look),view||'front',{})+(cp&&view==='back'?cape(cp)+p('M-20,-99 Q0,-88 20,-99','none',ST(3)):'')+'</g>';
const fountain=()=>shadow(0,2,62,16)+`<ellipse cx="0" cy="-6" rx="58" ry="20" fill="#7d84a0" ${ST(3)}/><ellipse cx="0" cy="-14" rx="58" ry="20" fill="#b9c0d8" ${ST(3)}/><ellipse cx="0" cy="-14" rx="46" ry="14" fill="#3aa7f0" ${ST(2.4)}/>`+cup(0,-14,30,40,'#d8dbe8',2.6)+cup(0,-54,20,20,'#39e6ff',2.2)+`<path d="M-6,-74 C-10,-96 -34,-86 -36,-24 M6,-74 C10,-96 34,-86 36,-24 M0,-76 V-94" stroke="#bff0ff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".95"/>`;
/* gear and item pictures, 48 x 48 */
const ICON={
 band:p('M4,18 Q24,8 44,18 V30 Q24,20 4,30 Z','#ffd23f',ST(2.6))+p('M41,28 l5,11 l-10,-7 Z','#ffb21c',ST(2.2)),
 grips:p('M12,42 V22 C10,14 16,14 17,20 V10 C17,5 23,5 23,10 V8 C23,3 29,3 29,8 V11 C30,7 35,8 35,12 V26 C40,20 44,24 40,30 L34,42 Z','#2ee87a',ST(2.4))+p('M12,36 H36 V44 H12 Z','#1b8f4c',ST(2.2)),
 swift:p('M12,42 V22 C10,14 16,14 17,20 V10 C17,5 23,5 23,10 V8 C23,3 29,3 29,8 V11 C30,7 35,8 35,12 V26 C40,20 44,24 40,30 L34,42 Z','#39a0ff',ST(2.4))+p('M27,14 L18,28 H25 L21,38 L33,23 H26 Z','#ffd23f',ST(1.8)),
 sneaks:p('M6,34 V20 L18,18 L28,28 C38,29 43,32 43,38 H6 Z','#ff3d84',ST(2.6))+R(4,36,41,6,3,'#fff',2.2)+p('M18,22 l6,-3 M22,26 l6,-3','none',ST(2)),
 cloud:p('M6,30 V16 L18,14 L28,24 C38,25 43,28 43,34 H6 Z','#bfe3ff',ST(2.6))+p('M4,40 C2,34 10,32 13,35 C16,30 25,31 26,35 C30,31 38,32 38,36 C45,35 46,43 40,43 H8 C5,43 4,42 4,40 Z','#fff',ST(2.2)),
 sturdy:cup(24,42,36,34,'#8a93b8',2.6), sunny:$c(24,24,20,'#ffd23f','opacity=".35"')+cup(24,42,36,34,'#ffb21c',2.6), wescup:cup(24,44,38,36,'#e5242f',2.6)+T(24,36,'W',15),
 cape:G(24,48,.42,cape('#ff3d84')), cap:p('M8,28 C8,10 38,10 38,28 Z','#2f7bff',ST(2.6))+p('M30,28 H46 C46,34 38,34 30,32 Z','#1f55c0',ST(2.4))+p('M21,14 l-5,9 h6 l-3,7','none',ST(2.4)),
 bell:p('M10,34 C15,30 12,12 24,12 C36,12 33,30 38,34 Z','#ffd23f',ST(2.6))+$c(24,38,4,'#c98500',ST(2.2))+$c(24,9,3.4,'#ffb21c',ST(2.2)),
 tooth:p('M14,10 C20,14 28,14 34,10 C38,22 30,30 24,42 C18,30 10,22 14,10 Z','#fff',ST(2.6))+p('M8,8 C16,0 32,0 40,8','none',ST(2.4)),
 juice:R(13,14,22,30,4,'#ff6fb1',2.6)+R(13,24,22,12,0,'#fff',2)+$c(24,30,4,'#b2246c',0)+p('M26,14 V5 H33','none',ST(2.6)),
 syrup:p('M15,20 C10,26 10,44 14,44 H34 C38,44 38,26 33,20 Z','#ffb21c',ST(2.6))+R(17,8,14,12,3,'#8a5a2c',2.4)+p('M12,30 H36','none',ST(2))
};
const icon=(id,px)=>`<svg viewBox="0 0 48 48" width="${px||44}" height="${px||44}" aria-hidden="true">${ICON[id]||''}</svg>`;
return { $c, ST, p, G, T, cup, shadow, pyramid, M, tree, house, chest, coin, tuft, flower, rock, sign, bubble, cape, spikes, plat, cloud, who, fountain, icon };
})();
