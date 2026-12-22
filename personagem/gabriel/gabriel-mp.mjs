// Gabriel MP • v2.1 — units in local space; facial origin between the eyes.
// Returns SVG strings. No DOM, network or dependencies required.
const Gabriel = (() => {
const ink='#241a2c',skin='#ffbb89',shade='#df7659',light='#ffd5a2',hair='#39232a',shine='#72413a',milk='#fff9e9',teal='#126267',orange='#ff892d',gold='#ffcf54';
const p=(d,f='none',w=0,c=ink)=>'<path d="'+d+'" fill="'+f+'" stroke="'+(w?c:'none')+'" stroke-width="'+w+'"/>',
e=(x,y,a,b,f,w=0,c=ink)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+a+'" ry="'+b+'" fill="'+f+'" stroke="'+(w?c:'none')+'" stroke-width="'+w+'"/>',
g=(a,b,label='')=>'<g '+(label?'data-part="'+label+'" ':'')+'transform="'+a+'">'+b+'</g>',
tr=(x,y,r=0,s=1,h=s)=>'translate('+x+' '+y+') rotate('+r+') scale('+s+' '+h+')',
both=fn=>[-1,1].map(s=>g('scale('+s+' 1)',fn(s))).join(''),
clamp=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t;
const keys=['open','brow','asym','slope','smile','jaw','width','lift','tilt','gx','gy','squash'];
const poses={
 cool: [.52,1,7,-1, .82,8,26, 3,-6,-.16,.06,0],
 smile:[.88,5,2,-2, 1,12,30, 6,4,0,0,0],
 sleepy:[.29,-4,2,1,-.12,2,20, -5,5,0,.2,0],
 doubt:[.48,1,10,2,-.5,0,19,-3,-7,.73,0,0],
 panic:[1.19,15,1,3,-.34,22,12,10,1,0,-.05,0],
 laugh:[0,5,1,-2,1,26,33,8,9,0,0,1],
 mad:[.6,-3,0,-10,-.83,0,25,-5,0,0,0,0],
 prep:[.19,11,1,9,-.66,18,14,-7,-8,0,-.5,0],
 sneeze:[0,-6,1,-9,-.8,32,28,11,10,0,0,-1],
 sad:[.85,5,0,9,-.6,3,21,-7,0,0,-.24,0],
 blank:[.8,0,0,0,0,0,19,0,0,0,0,0]
};
function expression(a='cool',b=a,t=0){
 const A=poses[a]||poses.cool,B=poses[b]||A;
 return Object.fromEntries(keys.map((k,i)=>[k,mix(A[i],B[i],clamp(t))]))
}
function eyes(o,id){
 const y=o.yaw||0;
 return [-1,1].map(s=>{
 const far=s>0, k=far?1-.56*y:1-.1*y;
 if(far&&y>=.93)return '';

 const h=Math.max(0,o.open*(1-clamp(o.blink||0))),u=21-35*h, r=14-6*clamp((h-.88)*3.4);
 const edge='M-29 '+(u+2)+' C-28 '+(u-13*h*h*h)+' 26 '+(u-13*h*h*h)+' 28 '+' '+u;
 const shape=edge+' C29 '+(u+5)+' 25 23 0 23 C-18 23 -29 10 -29 '+(u+2)+'Z';
 const clip=id+(s>0?'r':'l');
 let eye=p('M-23 22 Q-8 33 10 26 Q-1 37 -19 28Z','#ea8d67');
 if(h>.095){
 eye+=p(shape,'#fffdf5')+'<clipPath id="'+clip+'">'+p(shape,'white')+'</clipPath><g clip-path="url(#'+clip+')">'+
 g(tr(-4+s*o.gx*10,2+o.gy*10),e(0,0,r,r+1,'#74bea1',3.2)+e(0,-2,r*.69,r*.83,ink)+e(-s*r*.37,-r*.37,r*.26,r*.26,'white')+e(s*r*.35,r*.44,1.65,1.65,milk))+
 p(edge+' l0 6 C26 '+(u+6-13*h*h*h)+' -28 '+(u+6-13*h*h*h)+' -29 '+(u+8)+'Z','#36203829')+'</g>'+p(shape,'none',3.5)+p(edge,'none',5.2);
 }else{
 eye+=p(o.squash<-.4?'M-21 -6 L17 6 L-19 13 M-22 3 L5 6':o.squash>.4?'M-23 10 Q-2 -16 22 9':'M-24 2 Q-6 14 22 2','none',5)
 }
 const by=-30-o.brow-s*o.asym-3;
 eye+=g(tr(-1,by,o.slope*1.5),p('M-29 2 C-27 -10 4 -13 20 -7 Q28 -4 32 4 C18 -1 6 0 -18 6 Q-30 9 -29 2Z',hair,2.6)+p('M-22 0 Q-15 -4 -9 -4','none',1.7,shine));
 return g(tr(far?40+52*y:-40+89*y,-9,-2*s,k*s,1),'<g opacity="'+(far?clamp((.96-y)*4):1)+'">'+eye+'</g>','eye')
 }).join('')
}
function locks(o){
 return g(tr(0,-50,o.hair||0,1,1+(o.bounce||0)),
 p('M-78 -55 L66 -53 L77 8 L-77 4Z',hair)+p('M-96 54 C-102 51 -106 36 -107 22 C-125 23 -138 7 -133 -9 Q-131 2 -117 0 C-137 -29 -121 -50 -104 -56 C-126 -58 -124 -80 -119 -83 Q-111 -67 -93 -80 C-79 -92 -91 -104 -65 -111 C-49 -129 -16 -124 0 -108 C15 -121 52 -130 72 -103 Q88 -88 101 -100 Q105 -87 91 -81 C123 -81 134 -52 121 -34 Q136 -44 136 -51 C143 -33 130 -17 123 -15 Q141 13 113 26 Q102 29 99 50 L88 42 L85 6 Q68 -4 66 -19 C36 -18 33 -51 7 -53 C-12 -61 -39 -53 -47 -33 Q-54 -9 -81 -5 Q-76 10 -90 18 L-91 48Z',hair,5),
 'waves')
}
function gloss(o){
 return g(tr(0,-50,o.hair||0,1,1+(o.bounce||0)),
 p('M-88 -22 L-77 -75 L64 -78 L86 -17 Q60 -33 37 -45 Q16 -53 -5 -49 L-45 -38Z',hair)+p('M-112 -46 C-75 -42 -84 -99 -46 -101 Q-15 -108 -1 -72 Q-29 -104 -55 -73 C-75 -47 -70 -23 -112 -20 Q-102 -24 -94 -37Z','#55302f')+
 p('M7 -94 Q35 -121 65 -100 Q74 -89 90 -93 C66 -66 43 -114 7 -94 M42 -67 Q60 -52 85 -64 Q117 -77 118 -41 Q109 -61 86 -47 Q61 -37 42 -67',shine)+
 p('M42 -53 Q51 -25 83 -28 L89 -8 Q102 -34 89 -44Z',hair)+p('M-97 -30 C-54 -35 -70 -104 -24 -92 M-80 -76 Q-75 -105 -51 -108 M70 -38 Q110 -18 121 -41 M92 3 Q84 -23 113 -16 Q128 -9 117 4 M8 -85 Q31 -97 54 -79','none',3.4,ink)+
 p('M-83 -49 Q-73 -67 -69 -76 M-58 -89 Q-49 -97 -37 -96 M19 -103 Q37 -112 51 -105 M96 -60 Q105 -62 109 -58','none',4,'#925244')+
 p('M-71 -14 C-51 -13 -39 -26 -43 -45 C-56 -84 -22 -95 6 -69 Q25 -58 44 -78 Q46 -48 21 -45 C-12 -41 -29 -73 -29 -49 C-23 -17 -36 1 -71 -14Z',hair,3.8)+
 p('M-57 -14 C-32 -14 -45 -54 -37 -61 Q-32 -63 -28 -63 Q-37 -57 -33 -38 Q-28 -13 -57 -14 M-26 -76 Q-10 -79 4 -64 Q18 -55 32 -64 Q20 -49 -2 -62Z',shine)+
 p('M-89 -11 Q-114 -18 -113 5 M-10 -108 C-37 -142 -58 -114 -48 -113 M-4 -107 Q11 -142 37 -130 Q50 -123 42 -119','none',3.4,ink),'curl')
}
function mouth(o){
 const W=o.width,H=o.jaw,Y=59-3*o.smile;
 const arch='M'+(-W)+' 0 Q0 '+(o.smile*6)+' '+W+' 0';
 let lips=H<4?p(arch,'none',4):
 p(arch+' C'+W+' '+(H*.75)+' '+(W*.48)+' '+H+' 0 '+H+' S'+(-W)+' '+(H*.75)+' '+(-W)+' 0Z','#551d33',3.7)+
 (H>10? p('M'+(-W*.61)+' '+(H*.78)+' Q0 '+(H*.54)+' '+(W*.62)+' '+(H*.78)+' Q0 '+(H*1.08-1)+' '+(-W*.61)+' '+(H*.78),'#ff746d'):'')+
 (o.smile>.3&&H>9?p('M'+(-W+3)+' 1 Q0 5 '+(W-3)+' 1 L'+(W-5)+' 6 Q0 11 '+(-W+5)+' 6Z',milk):'');
 const l=o.lift+(o.whisk||0),m=50-l;
 return g(tr(0,Y),lips,'mouth')+
 g(tr(0,0),both(s=>p('M-1 31 C10 20 30 23 43 35 Q57 '+m+' 63 '+(m-8)+' C60 '+(m+12)+' 33 '+(m+14)+' 10 50 L0 46Z',hair,3.7)+
 p('M4 34 Q18 22 36 37 Q49 '+(m+1)+' 55 '+(m-2)+' Q44 '+(m+6)+' 23 36 Q16 32 4 34',shine)+
 p('M12 42 Q19 39 26 46 M36 '+(m+3)+' l6 1','none',2.4,'#27192a'))+p('M-7 31 Q0 27 7 31 L4 45 L-4 45Z',hair),'mustache')
}
// Local yaw 0..1. Negative headings are reflected at the root.
const {sin,cos,PI,hypot}=Math,rad=PI/180,round=x=>Math.round(x*1000)/1000
const sm=t=>clamp(t)**2*(3-2*clamp(t))
const line=(d,w,c)=>p(d,'none',w,c)
function glasses(y,type){
 if(!type)return ''
 const lens=type==='clear'?'#d8ffff40':'#14324b'
 const temple=-97+51*y,a=-40+89*y,b=40+52*y
 const frame=p('M-37 -24 Q-39 -29 -30 -30 Q-6 -34 25 -28 L36 -24 L32 3 Q30 24 10 25 L-9 24 Q-27 23 -31 5Z',lens,6)+
 p('M-24 -23 L-11 -24 L-24 1 L-27 -11Z M-2 -25 L4 -24 L-16 16 L-21 12Z','#b9f7fc80')+line('M-35 -22 Q0 -28 30 -21',2,'#695269')+e(-31,-19,2,2,milk)
 return line('M'+temple+' 7 Q'+(temple+7)+' -14 '+(a-26)+' -25',9,ink)+
 (y<.94?g(tr(b,-7,0,-1+.62*y,1),frame)+line('M'+(a+27*(1-.2*y))+' -21 L'+(b-27*(1-.62*y))+' -21',7,ink):'')+
 g(tr(a,-7,0,1-.2*y,1),frame)
}
// V2.1: a third view of the head. The near ear travels across the contour;
// waves occlude the jaw and the visible cheek narrows as he turns away.
function rearHead(o,ear,face){
 const r=o.rearHead, sweep=r, edge=mix(-40,97,sweep)+18*sin(PI*r)
 const hairBack=rearWaves()
 const featureSize=1-sm(r/.76)
 const jawScale=1-.57*sm(r/.95)
 const jaw=g(tr(91*(1-jawScale),-9*sm(r/.87),0,jawScale,1-.28*sm(r/.83)),
 p('M-94 -25 C-95 -103 99 -109 94 -28 L95 37 C100 74 90 110 44 110 C-20 110 -82 78 -88 43Z',skin,5)+
 p('M-82 29 Q-53 66 -23 82 Q31 119 81 76 Q76 111 44 106 Q-64 95 -82 29','#e98964'))
 const z0=locks(o)
 const col=o.id+'nape'
 const nearEar=g(tr(edge,5*sin(r*PI),0,1.15-.15*r,1),
 p('M8 7 C-17 -20 -32 14 -12 34 Q2 49 13 37',skin,4.5)+line('M2 27 Q-10 23 -8 14 Q-5 9 2 17',4,shade))
 const oldLocks=g(tr(-35+120*sweep,-35,0,1.1,.86),p('M-23 -67 Q-63 8 -17 87 Q2 97 21 46 L23 -3 Q53 -9 49 -58Z',hair)+line('M-28 39 Q-45 -1 -14 -14',4,ink))
 const hairline='M-130 -170 H'+(edge+78)+' L'+(edge+54)+' -77 Q'+(edge+13)+' -55 '+(edge+11)+' -14 Q'+(edge+9)+' 55 '+(edge-14)+' 75 L'+(edge-19)+' 121 H-130Z'
 const mask='<defs><clipPath id="'+col+'">'+p(hairline,'white')+'</clipPath></defs>'
 const covered='<g clip-path="url(#'+col+')">'+hairBack+'</g>'
 const k=featureSize,compressed=g(tr(90*(1-k),o.pitch||0,0,Math.max(.001,k),1),face+glasses(1,o.glasses),'features')
 const visible=(a,z)=>a<=0?'':a>=1?z:'<g opacity="'+a+'">'+z+'</g>'
 return z0+mask+visible(sm((r-.47)/.12),g(tr(42*(1-sm((r-.48)/.49)),0,0,-1,1),ear))+visible(sm((r-.92)/.08),ear)+
 visible(1-sm((r-.66)/.15),jaw)+visible(1-sm((r-.12)/.23),oldLocks)+
 visible(sm(r/.3),p('M-80 -122 L84 -112 L90 -59 Q36 -69 -61 -45Z',hair))+
 visible(sm(r/.19),covered)+visible(sm((r-.13)/.16)*(1-sm((r-.72)/.21)),
 line('M'+(edge+44)+' -70 Q'+(edge+17)+' -50 '+(edge+13)+' -13',4,ink))+visible(1-sm((r-.32)/.12),compressed)+
 visible(sm((r-.28)/.14)*(1-sm((r-.52)/.14)),
 g(tr(edge+12,-5,0,1-sm((r-.51)/.16)*.9,1),p('M-3 -22 Q7 -49 35 -53 Q13 -47 18 -20 L9 18 L-2 13Z',hair,3)+line('M7 -22 L10 -31',3,shine)))+
 visible(sm((r-.29)/.16)*(1-sm((r-.53)/.12)),
 g(tr(95,25,0,1-sm((r-.5)/.16)*.94,1),p('M-5 -22 Q7 -11 10 -6 Q10 1 -4 3',skin,3.4)+p('M-11 6 Q-5 1 2 9 Q7 16 16 14 Q11 29 -5 24 Q-10 20 -11 6Z',hair,3.7)+line('M-5 10 l7 7',2,shine)))+
 visible(sm((r-.78)/.18),hairBack)+visible(1-sm((r-.90)/.10),nearEar)+
 g(tr(14*(1-r),-3*(1-r),0,.925+.075*r,1),gloss(o))
}
// Shared grip origin (0,0). Direction of the tapered head is +X.
function hammer(){
 return g('',
 p('M-11 38 L-11 -91 L11 -91 L11 38 Q2 47 -11 38Z','#ef4434',4)+
 p('M-12 -40 H12 L14 21 H-14Z','#324154',4)+
 line('M-7 -30 H8 M-7 -24 H8 M-7 27 H7',3,'#9fb7c4')+
 p('M-23 -98 L-45 -93 V-75 L-23 -72Z','#9bb5c4',4)+
 p('M24 -96 L56 -85 L24 -74Z','#daeced',4)+
 p('M-31 -104 H31 L36 -97 V-74 L31 -66 H-31 Q-37 -66 -37 -73 V-97 Q-37 -104 -31 -104Z','#fa4536',5)+
 line('M-27 -96 H23',5,'#ff9e69')+line('M-29 -74 H28',5,'#bd2d36')+
 e(0,-85,7,7,'#ffcc62',3)+p('M-11 35 L-16 47 L12 43 L12 31 L2 35 L-2 39Z','#f44d38',3),'hammer')
}
function palm(){
 return g('',p('M-15 -12 Q-24 -7 -24 10 L-28 31 Q-29 39 -23 40 Q-18 41 -16 34 L-13 22 L-12 43 Q-11 50 -5 49 Q1 49 1 42 L2 23 L7 46 Q9 53 15 51 Q21 50 19 41 L14 20 L23 35 Q27 41 32 37 Q37 34 32 26 L20 4 L29 8 Q38 10 39 4 Q40 -1 32 -5 L18 -13 Q13 -16 8 -15Z',skin,4.3)+
 p('M-19 5 Q-7 15 4 7 Q10 4 19 7 L14 0 Q12 -9 27 -4 L16 -11 Q8 -16 -12 -10Z','#e88c66')+
 line('M21 5 Q10 5 10 13 M-9 16 Q-4 12 2 13',2.5,'#b35b47'),'open')
}
// Defaults only. Callers can override any field, including pose and time.
function gesture(name,t=0){
 const wave=sin(t*PI*3.4)
 switch(name){
 case 'wave':return {pose:'smile',right:[44+3*wave,112+17*wave,'open'],tilt:-6+wave*2}
 case 'shrug':return {pose:'doubt',left:[37,86,'open'],right:[35,84,'open'],bob:-6}
 case 'startle':return {pose:'panic',left:[79,59,'open'],right:[75,61,'open'],bob:4}
 case 'hammer':return {pose:'cool',target:[-189,108],hold:'hammer',propAngle:-14}
 case 'peace':return {pose:'cool',right:[32,117,'peace']}
 default:return {}
 }
}

function head(o){
 const y=o.yaw,id=o.id+'Eye',c=109+o.jaw*.17,back=o.back
 const ear=p('M84 9 C99 -15 126 4 113 31 Q104 48 84 41Z',skin,4.5)+line('M96 29 Q109 25 104 15 Q100 10 95 18',4,shade)
 let z=locks(o);
 if(o.rearHead===1){
 z+=both(()=>ear)+rearWaves()+gloss(o)
 }else{
 const d='M-94 -25 C-95 -103 99 -109 94 -28 L'+(89+6*y)+' 37 C'+(88+12*y)+' 74 '+(48+42*y)+' '+c+' '+(5+39*y)+' '+c+' C'+(-38+18*y)+' '+c+' -82 78 -88 43Z'
 z+=(y<.53?g(tr(-y*45,0,0,1-y,1),ear):'')+
 p(d,skin,5)+p('M-89 -14 Q-94 -51 -53 -68 Q2 -91 90 -48 L91 -15 Q87 -49 47 -48 Q-28 -45 -57 20 L-66 54 Q-91 20 -89 -14Z','#ed8c64')+
 p('M-82 29 Q-53 66 -23 82 Q31 119 '+(54+27*y)+' 76 Q'+(31+45*y)+' 111 '+(1+43*y)+' 106 Q-64 95 -82 29','#e98964')+
 g(tr(-90+55*y,-35,0,.1+y,.86),p('M-23 -67 Q-63 8 -17 87 Q2 97 21 46 L23 -3 Q53 -9 49 -58Z',hair)+line('M-28 39 Q-45 -1 -14 -14',4,ink))+
 g(tr(-97+57*y,0,0,1+.15*y,1),p('M8 7 C-17 -20 -32 14 -12 34 Q2 49 13 37',skin,4.5)+line('M2 27 Q-10 23 -8 14 Q-5 9 2 17',4,shade))
 const face=both(s=>s>0&&y>.25?'':g(tr(60-(s<0?72*y:44*y),17),e(0,3,17,7,'#f48b68')+line('M-5 3 l2 -3 M2 4 l2 -3',2.4,'#d45c52')+
 line('M-6 56 l3 -4 M3 48 l3 -5 M-18 65 l1 -3 M-30 74 l2 -4 M-41 78 l1 -4',2.4,'#97534a')))+eyes(o,id)+
 g(tr(y*83,0,0,1-.32*y,1),mouth(o))+
 g(tr(y*83,0),p('M-6 -3 Q'+(7+13*y)+' 5 '+(14+19*y)+' 14 Q'+(23+17*y)+' 29 5 28 Q-21 29 -14 16', '#ff996d')+
 line('M-13 15 Q-21 28 5 28 Q'+(22+20*y)+' 28 '+(14+19*y)+' 14 L'+(10-8*y)+' '+(10-21*y),3.5,y>.5?ink:'#b95343')+e(3+19*y,17,6,3,light))
 if(o.rearHead>0)z=rearHead(o,ear,face)
 else z+=g(tr(0,o.pitch||0),face+glasses(y,o.glasses),'features')+
 g(tr(14*y,-3*y,0,1-.075*y,1),gloss(o))
 }
 return g(tr(o.dx||0,o.dy||0,o.tilt,1-(o.stretch||0)*.45,1+(o.stretch||0)),z,'head')
}
function rearWaves(){return p('M-92 -39 Q-100 58 -63 69 L-53 65 Q-30 95 0 80 Q37 96 56 64 Q81 71 92 28 L98 -55Z',hair,5)+
 p('M-98 -62 H96 L83 -18 Q78 48 50 43 Q16 78 -18 59 Q-67 71 -83 29Z','#42272d')+
 line('M-68 -50 Q-71 -19 -54 -12 Q-30 1 -37 26 M-9 -65 Q-20 -35 9 -13 Q30 9 19 33 M71 -51 C32 -41 78 -10 50 12 Q26 27 42 49',4,ink)+p('M-8 -25 Q35 -18 27 16 Q17 -6 -8 -25 M-62 -12 Q-28 -8 -33 16 Q-44 -3 -62 -12',shine)}
const outfits={
 jacket:{top:orange,shadow:'#d75324',cuff:teal,trim:'#ffbc51',pants:'#39496c',dark:'#262b49',hem:'#7081a3'},
 pajamas:{top:'#9856b7',shadow:'#65378b',cuff:'#f3c169',trim:'#e6acf4',pants:'#74419a',dark:'#492a69',hem:'#f2bb69'},
 tee:{top:'#177c80',shadow:'#114b59',cuff:teal,trim:'#56b5ad',pants:'#384365',dark:'#242744',hem:'#697696'}
}
function spark(x,y,s=1){return g(tr(x,y,0,s),p('M0 -15 Q2 -2 13 0 Q2 2 0 16 Q-2 2 -13 0 Q-2 -2 0 -15Z',gold,2))}
function torso(o){
 const y=o.side,f=o.f,back=o.back,j=o.outfit==='jacket',pj=o.outfit==='pajamas'
 const front=p('M-73 110 L-26 96 L28 96 L73 109 Q85 128 83 163 L85 245 Q92 257 80 269 Q-1 283 -80 269 Q-90 265 -84 245 L-82 159 Q-87 128 -73 110Z',f.top,5)+
 p('M-81 140 L-65 206 L-45 211 L-63 223 L-41 240 L60 243 L66 215 L75 232 L82 243 L80 260 L-80 259 L-80 245Z',f.shadow)+
 p('M-83 248 Q0 257 83 248 L80 269 Q0 280 -80 269Z',pj?f.cuff:f.top,4);
 let detail=back?line('M-74 147 Q0 159 74 147 M0 156 V247',3,f.shadow)+p('M-41 98 Q-50 131 -42 134 Q2 145 41 134 Q48 130 40 98Z',f.trim,4):
 j?p('M-37 99 L39 99 L30 272 Q0 277 -30 272Z',teal,4)+p('M-34 117 Q0 145 34 117 L33 129 Q0 159 -33 129Z','#0a404b')+
 both(()=>p('M26 91 L50 92 L66 117 L44 112 L31 146Z',f.trim,4)+line('M44 228 L64 204',6)+line('M44 228 L64 204',2.5,'#ffbd63'))+spark(54,154):
 pj?line('M0 135 V252',4,ink)+both(()=>p('M25 96 L56 107 L30 156 L0 124Z','#be7dd5',4)+spark(42,188,.72)+spark(61,139,.44)+spark(29,229,.44))+[161,197,232].map(Y=>e(0,Y,5,5,milk,2)).join(''):
 p('M-39 98 Q0 178 39 98 L24 95 Q0 137 -24 95Z',f.trim,4)+spark(44,163,1.3)
 const shift=y*53,scale=1-.68*y
 if(o.rear>0&&o.rear<1){
  const r=o.rear, seam=-73*(1-r)**2
  const backDetail=line('M-74 147 Q0 159 74 147 M'+seam+' 155 V247',3,f.shadow)+
    g(tr(seam*.7,0,0,.44+.56*r,1),p('M-41 98 Q-50 131 -42 134 Q2 145 41 134 Q48 130 40 98Z',f.trim,4))
  const sliver=sm(1-r*3.15)
  const fade=(a,z)=>a===0?'':'<g opacity="'+a+'">'+z+'</g>'
  const sideDesign=pj?spark(50,204,.66)+spark(39,153,.46)+spark(65,177,.37)+spark(50,230,.44)+line('M74 131 V242',3,ink):
   g(tr(53,0,0,.32,1),detail)+spark(16,155,.8)
  return g(tr(0,0,0,1-.26*y,1),front+
    fade(sliver,g(tr(82*(1-sliver),0,0,sliver,1),sideDesign))+
    fade(sm(r*3),backDetail)+p('M-24 67 L25 67 L26 110 Q0 136 -24 110Z',shade,4),'torso')
 }
 return g(tr(0,0,0,1-.26*y,1),front+g(tr(shift,0,0,scale,1),(pj&&y>.67?'':detail))+
 (pj&&y>.67? (spark(50,204,.66)+spark(39,153,.46)+spark(65,177,.37)+spark(50,230,.44)+line('M74 131 V242',3,ink)):'')+
 p('M-24 67 L25 67 L26 110 Q0 136 -24 110Z',shade,4)+
 (y>.66&&!pj?spark(16,155,.8):''),'torso')
}
// A two-link chain from the shoulder/hip to the wrist/ankle.
// Keep the endpoint fixed on planted frames. The knee bends to the right.
const at=(P,angle,d)=>[P[0]+sin(angle*rad)*d,P[1]+cos(angle*rad)*d]
function ik(A,B,L,M,bend=1){
 const x=B[0]-A[0],y=B[1]-A[1],r=Math.max(.001,hypot(x,y)),k=Math.min(L,Math.max(0,(r*r+L*L-M*M)/(2*r)))
 const h=Math.sqrt(Math.max(0,L*L-k*k))*bend
 return [A[0]+(x*k+y*h)/r,A[1]+(y*k-x*h)/r]
}
function bone(A,B,z){
 return g(tr(A[0],A[1],Math.atan2(A[0]-B[0],B[1]-A[1])/rad),z)
}
function length(A,B){return hypot(A[0]-B[0],A[1]-B[1])}
function limb(A,K,B,w,v,u,c,edge,far){
 const d='M'+A+' L'+K+' L'+B
 const layers=(add,fill)=>line('M'+A+' L'+K,w+add,fill)+line('M'+K+' L'+B,u+add,fill)
 return layers(9,ink)+layers(0,c)+bone(A,K,line('M'+(-w*.33)+' 0 v'+length(A,K),w*.22,edge))+
 bone(K,B,line('M'+(-u*.33)+' 0 v'+length(K,B),u*.22,edge)+p('M'+(-u*.4)+' 0 l'+u*.56+' 5 l'+(-u*.55)+' 6Z',edge))+
 (far?line(d,u-2,'#25172e24'):'')
}
function shoe(o,x,y,deg,far,rear=0){
 const pj=o.outfit==='pajamas',f=o.f
 if(rear>0&&rear<1){
   const u=sm(rear),a=-32-32*u,b=64-32*u,c=1-2*u
   const detail=pj?spark(31*c,13,.55):line('M'+(22*c)+' 3 l-6 7 M'+(34*c)+' 7 l-6 7',3)
   const heel=p('M-28 1 Q-17 13 6 10 L-2 24 L-31 24Z',pj?'#ed8b40':'#9955aa')
   return g(tr(x,y,deg,1-.23*sin(PI*u),1),
   p('M-25 -7 H25 Q'+(b-19)+' 6 '+(b-10)+' 9 Q'+(b+2)+' 12 '+b+' 34 H'+a+' Q'+(a-3)+' 11 -25 -7Z',pj?'#ffc76c':milk,5)+
   g(tr(0,0,0,c||.001,1),heel)+
   p('M'+a+' 25 H'+b+' V36 Q0 39 '+a+' 36Z',pj?'#bf6446':gold,4)+detail,'foot')
 }
 return g(tr(x,y,deg),p('M-28 -7 L19 -7 Q34 7 49 7 Q68 10 64 34 L-32 34 Q-38 13 -28 -7Z',pj?'#ffc76c':milk,5)+
 p('M-28 1 Q-17 13 6 10 L-2 24 L-31 24Z',pj?'#ed8b40':'#9955aa')+
 p('M-32 25 L64 25 L64 36 Q24 39 -32 36Z',pj?'#bf6446':gold,4)+
 (pj?spark(31,13,.55):line('M22 3 l-6 7 M34 7 l-6 7',3)),'foot')
}
function leg(o,A,B,K,footAngle=0,far=false,rear=0){
 const f=o.f,c=far?f.dark:f.pants
 return g('',limb(A,K,B,54,50,43,c,far?'#211f3b':f.dark,far)+
 shoe(o,...B,footAngle,far,rear)+bone(K,B,g(tr(0,length(K,B)-12),p('M-25 -11 H25 V8 Q0 13 -25 8Z',f.hem,4)+(o.outfit==='pajamas'?spark(7,-46,.52):''))),'leg')
}
function mug(t=0,hot=true){
 let steam=''
 for(let i=0;i<3&&hot;i++){
 const x=32+i*14,y=-45+sin(t*4+i)*6,dx=8*sin(t*4+i)
 steam+=line('M'+x+' -31 q'+dx+' -8 0 -17 t'+(dx*.4)+' '+(y+31),4,'#fffdf7a0')
 }
 return g('',steam+line('M32 -9 C-10 -37 -12 28 35 11',19,ink)+line('M32 -9 C-10 -37 -12 28 35 11',11,milk)+
 p('M17 -23 L92 -23 L87 22 Q86 32 77 32 L33 32 Q21 32 21 19Z',milk,4)+p('M21 -17 Q27 24 45 22 H85 Q86 30 75 30 H34 Q23 30 23 17Z','#dbc9c0')+
 e(54.5,-23,37.5,8,milk,4)+e(54.5,-21,31,5,'#562d28')+spark(56,4,.9),'cup')
}
function phone(){
 return g('',p('M-16 -56 Q-16 -64 -8 -64 H27 Q33 -64 33 -56 V20 Q33 27 26 27 H-9 Q-16 27 -16 19Z','#43577a',4)+
 p('M-12 -58 H8 V-38 H-12Z',ink)+e(-5,-52,4,4,'#85bfc4')+e(3,-44,4,4,'#a2dcd1')+spark(9,-14,.56),'phone')
}
function hand(type,o){
 if(type==='open')return palm()
 const fist=p('M-19 -13 Q-30 -1 -20 15 Q-14 24 2 23 Q22 23 21 4 L17 -13Z',skin,4)+line('M-18 17 L-13 6 Q-8 3 -8 13 L-8 18 M3 21 L3 14 M12 20 L12 13',2.8)
 if(type==='point')return p('M-16 -9 Q-30 14 -14 20 L-11 47 Q-4 54 2 47 L3 24 Q29 21 23 1 Q18 -9 13 -10Z',skin,4)+line('M1 23 L1 11 M11 19 L11 11 M-13 17 Q-4 20 -7 6',3)
 if(type==='peace')return p('M-17 -10 Q-30 8 -18 19 L-25 41 Q-27 51 -20 52 Q-15 53 -13 47 L-2 25 L5 48 Q7 55 14 53 Q19 51 17 44 L13 22 Q29 18 22 1 Q20 -8 14 -9Z',skin,4)+line('M-14 17 Q-10 23 2 13 Q6 8 -3 8 L-10 10 M6 21 L5 13 M14 19 L13 12',3)
 if(type==='hammer')return hammer()+p('M-19 -12 Q-18 -21 -3 -19 L10 -17 Q22 -16 19 -6 Q25 0 19 6 Q22 15 9 18 L-10 18 Q-24 15 -21 3Z',skin,4)+line('M18 -6 L1 -7 M18 5 H4 M-18 -9 Q-12 -13 0 -3 Q4 4 -5 6 L-12 5',3)
 if(type==='mug'||type==='phone')return (type==='mug'?mug(o.time):phone())+
 p('M-19 -11 Q-13 -26 6 -21 Q16 -19 10 -10 L5 -8 Q25 -9 19 5 Q24 17 10 20 Q-11 27 -23 14Z',skin,4)+line('M5 -8 L-3 -6 M19 4 L6 6 M16 14 L5 15',3)
 return fist
}
function arm(o,A,W,K,gesture='fist',far=false,rotation=0){
 const f=o.f,tee=o.outfit==='tee',ang=Math.atan2(K[0]-W[0],W[1]-K[1])/rad
 return g('',limb(A,K,W,41,40,34,tee?skin:f.top,tee?shade:f.shadow,far)+
 (tee?bone(A,K,p('M-24 55 L-24 3 Q-23 -24 1 -24 Q24 -21 25 3 L26 55Z',f.top,4)+line('M-21 47 H23',5,f.trim)):
 bone(K,W,g(tr(0,length(K,W)-16),p('M-20 -12 H20 V8 Q0 12 -20 8Z',f.cuff,4))))+
 g(gesture==='open'?tr(...W,ang,o.handSide,1):tr(...W,gesture==='mug'||gesture==='phone'||gesture==='hammer'?rotation:ang),hand(gesture,o)),'arm')
}
function stride(phase,amount=1){
 const t=(phase%1+1)%1,u=(t-.5)*2,air=t>.5?sin(PI*u)**2:0
 const x=t<.5?65-260*t:-65-130*u+260*sm(u)
 return [amount*x,430-amount*air*(33+9*cos(u*PI)),air*amount*28]
}
function skeleton(o){
 const lie=clamp(o.lie||0),sit=Math.max(lie,clamp(o.sit||0)),walk=o.walk||0,a=o.phase||0
 const h=248+81*sit+walk*(5*cos(4*PI*a)-2)
 const hip=[-98*sit,h],swing=cos(PI*a*2)*walk
 const angle=-71*lie+(o.lean||0)-4*walk-(-25)*sin(PI*sit)
 const pt=(x,y)=>[hip[0]+x*cos(angle*rad)-(y-248)*sin(angle*rad),hip[1]+x*sin(angle*rad)+(y-248)*cos(angle*rad)]
 const headPos=pt(0,0)
 return {hip,angle,pt,headPos,swing,walk,lie,sit}
}
function rig(o){
 const {hip,angle,pt,swing,walk,lie,sit}=skeleton(o),y=o.side
 const face=g(tr(0,0,angle*0),head({...o,tilt:o.tilt+(-18*lie)-angle*.45*(1-lie)}))
 function lower(s){
 const far=s===1&&y>.1
 const A=[hip[0]+s*(37-31*y),hip[1]]
 const [x,Y,r]=stride(o.phase+(s>0?.5:0),walk)
 const B=[mix(s*(54-39*y)+x,97+s*5,lie),mix(Y,326+8*s,lie)]
 const L=91.6+8.4*Math.max(walk,sit);const K=ik(A,B,L,L,y*Math.max(.34,walk,sit))
 const legZ=leg(o,A,B,K,r-82*lie,far,s===-1?o.rear:0)
 if(s<0&&y<.2)return g('translate('+B[0]+' 0) scale(-1 1) translate('+(-B[0])+' 0)',leg(o,[2*B[0]-A[0],A[1]],B,[2*B[0]-K[0],K[1]],r,far))
 return legZ
 }
 function upper(s){
 const near=s===-1,shoulder=pt(s*(69-y*49),137)
 const setting=near?o.left:o.right
 const [ang,bend,grip]=setting||[8,0,'fist']
 const aa=angle+(1-y)*(-s*ang)+y*(-s*26*swing+6-23*sit+39*lie)
 const elbow=at(shoulder,-aa,77)
 const target=near?o.target:o.farTarget
 const wrist=target||at(elbow,-aa+s*bend*(1-y)+y*(7+51*sit-36*lie),79)
 return arm({...o,handSide:s},shoulder,wrist,target?ik(shoulder,wrist,82,82,near&&o.hold==='hammer'&&wrist[0]<shoulder[0]?1:-1):elbow,near&&o.hold?o.hold:grip,s===1&&y>.3,o.propAngle||0)
 }
 const core=g(tr(...hip,angle)+' scale(1 '+(1+(o.breath||0))+') translate(0 -248)',torso(o)+g(tr(0,-o.bob),face))
 let limbs=o.crop==='bust'?'':lower(1)+lower(-1)
 if(o.rear>0&&o.rear<1&&y<.35&&!o.hold&&!o.target){
    const fore=upper(-1), alpha=sm(y/.35)
    return limbs+upper(1)+fore+core+'<g opacity="'+alpha+'">'+fore+'</g>'
 }
 return limbs+upper(1)+(y<.22&&!o.target&&!o.hold?upper(-1)+core:core+upper(-1))
}
function setup(incoming){
 const t=incoming.time||0, action=incoming.action||'stand'
 if(incoming.gesture)incoming={...gesture(incoming.gesture,t),...incoming}
 const opts={...expression(incoming.pose),bob:0,phase:t*1.26,time:t,walk:action==='walk'?1:0,lie:action==='lie'?1:0,sit:action==='sit'?1:0,
 outfit:'jacket',id:'gabriel',...incoming}
 const yaw=opts.view??(opts.sit||opts.lie||opts.walk?90:0)
 const theta=Math.abs(yaw),phi=Math.abs(opts.headView??yaw)
 opts.mirror=yaw<0
 opts.rear=opts.legacyView?(theta>136?1:0):clamp((theta-90)/90)
 opts.rearHead=opts.legacyView||theta>=180?opts.rear:clamp((phi-90)/90)
 opts.back=opts.rear===1
 opts.side=clamp(theta/90)*(1-opts.rear)
 opts.yaw=opts.rearHead===1?0:clamp(phi/90)
 if(opts.hold==='hammer'&&!opts.target){
   opts.target=opts.side>.25?[104,137]:[-189,108]
   opts.propAngle??=opts.side>.25?24:-14
 }
 opts.f=outfits[opts.outfit]||outfits.jacket
 if(opts.lie>0&&!opts.target){
   const l=opts.lie
   opts.target=[mix(3,-127,l),mix(274,261,l)]
   opts.farTarget=[mix(32,-127,l),mix(273,261,l)]
 }
 opts.id=String(opts.id).replace(/[^a-zA-Z0-9_-]/g,'')
 const speed=PI*opts.phase*4
 opts.bounce=(opts.bounce||0)+.017*sin(t*5)+.044*opts.walk*sin(speed-1)
 opts.hair=(opts.hair||0)+opts.walk*2.3*cos(speed-.3)
 opts.whisk=(opts.whisk||0)+1.45*sin(t*6)+4*opts.walk*sin(speed-.8)
 opts.breath=(opts.breath||0)+.012*cos(t*3)
 return opts
}
function draw(opts={}){
 const o=setup(opts)
 return '<g stroke-linecap="round" stroke-linejoin="round" transform="scale('+(o.mirror?-1:1)+' 1)">'+(o.crop==='head'?head(o):rig(o))+'</g>'
}
function svg(opts={}){
 let x=opts.crop==='head'?'-165 -210 330 350':opts.lie||opts.action==='lie'?'-520 60 1040 430':'-330 -230 660 735'
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+x+'">'+draw(opts)+'</svg>'
}
return {version:"2.1.0",gesture,hammer,draw,svg,expression,poses,keys,outfits,mug,phone,stride,palette:{ink,skin,shade,light,hair,shine,milk,teal,orange,gold}}
})();
export default Gabriel;
