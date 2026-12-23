{
const $=id=>document.getElementById(id), A=Astronomy, D=Math.PI/180;
const cv=$("cv"), g=cv.getContext("2d");
const esc=s=>String(s).replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const calm=matchMedia("(prefers-reduced-motion:reduce)");
const BODIES=["Moon","Venus","Jupiter","Mars","Saturn","Mercury","Uranus","Neptune"];
const TINT={Moon:"#f6f3e6",Sun:"#fff1b8",Mercury:"#d9cfc0",Venus:"#fffbe6",Mars:"#ff9a6e",Jupiter:"#ffe6bd",Saturn:"#f2dc9a",Uranus:"#a9ecec",Neptune:"#9dbcff"};
const store={get(k){try{return localStorage.getItem("cielo."+k)}catch{return null}},set(k,v){try{localStorage.setItem("cielo."+k,v)}catch{}}};

/* ---------- stato ---------- */
const S={kid:store.get("kid")==="1",lines:true,names:true,t:Date.now(),night:0,sel:null,view:"home",step:0};
const V={az:150,alt:30,fov:95};
const ME=Intl.DateTimeFormat().resolvedOptions().timeZone;
let place, obs, gps="ask", tour=[], playing=false, rows=[], showers="";
let sky={b:{},sunAlt:-30}, rot, W=1, H=1, busy=false;

/* ---------- ore locali del luogo ---------- */
const offset=t=>{const p={};for(const x of new Intl.DateTimeFormat("en-US",{timeZone:place.tz,hourCycle:"h23",year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"numeric",second:"numeric"}).formatToParts(t))p[x.type]=+x.value;
 return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second)-Math.floor(t/1000)*1000};
const noonOf=(y,m,d)=>{const u=Date.UTC(y,m,d,12);const t=u-offset(u);return u-offset(t)};
const local=t=>new Date(t+offset(t)); // da leggere con getUTC*
const hhmm=t=>new Intl.DateTimeFormat("it-IT",{timeZone:place.tz,hour:"2-digit",minute:"2-digit"}).format(t);
const day=(t,o={weekday:"long",day:"numeric",month:"long"})=>new Intl.DateTimeFormat("it-IT",{timeZone:place.tz,...o}).format(t);
const ymd=t=>local(t).toISOString().slice(0,10);
const setNight=t=>{const l=local(t-432e5);S.night=noonOf(l.getUTCFullYear(),l.getUTCMonth(),l.getUTCDate())};

/* ---------- astronomia ---------- */
const vec=(ra,dec)=>[Math.cos(dec*D)*Math.cos(ra*D),Math.cos(dec*D)*Math.sin(ra*D),Math.sin(dec*D)];
const turn=(m,v)=>[m[0][0]*v[0]+m[1][0]*v[1]+m[2][0]*v[2],m[0][1]*v[0]+m[1][1]*v[1]+m[2][1]*v[2],m[0][2]*v[0]+m[1][2]*v[1]+m[2][2]*v[2]];
const dir=(az,alt)=>[Math.cos(alt*D)*Math.cos(az*D),-Math.cos(alt*D)*Math.sin(az*D),Math.sin(alt*D)]; // nord, ovest, zenit
const azalt=v=>({az:(Math.atan2(-v[1],v[0])/D+360)%360,alt:Math.asin(Math.max(-1,Math.min(1,v[2])))/D});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const unit=a=>{const n=Math.hypot(...a);return a.map(x=>x/n)};
const matrix=t=>A.Rotation_EQJ_HOR(A.MakeTime(new Date(t)),obs).rot;
const bodyAt=(b,t)=>{const d=new Date(t),e=A.Equator(b,d,obs,true,true),h=A.Horizon(d,obs,e.ra,e.dec);return{az:h.azimuth,alt:h.altitude,v:dir(h.azimuth,h.altitude),dist:e.dist}};
const stars=STARS.map(s=>({v:vec(s[0],s[1]),m:s[2],bv:s[3],n:s[4]||"",c:s[5]||"",h:null}));
const milky=MILKY.map(s=>({v:vec(s[0],s[1]),k:s[2],h:null}));
const cons=Object.entries(CONS).map(([id,c])=>{
 const l=c.l.map(s=>s.map(p=>vec(p[0],p[1]))),all=l.flat(),mid=unit(all.reduce((a,v)=>a.map((x,i)=>x+v[i]),[0,0,0]));
 return{id,n:c.n,l,mid,size:Math.max(...all.map(v=>Math.acos(Math.min(1,dot(v,mid)))/D)),h:[],c:null}});
const conOf=Object.fromEntries(cons.map(c=>[c.id,c])), starOf={};
for(const s of stars)if(s.n&&!starOf[s.n])starOf[s.n]=s;

function compute(){
 rot=matrix(S.t);
 for(const s of stars)s.h=turn(rot,s.v);
 for(const s of milky)s.h=turn(rot,s.v);
 for(const c of cons){c.h=c.l.map(l=>l.map(v=>turn(rot,v)));c.c=turn(rot,c.mid)}
 sky.b={};for(const b of BODIES)sky.b[b]=bodyAt(b,S.t);
 sky.sun=bodyAt("Sun",S.t);sky.sunAlt=sky.sun.alt;
 sky.b.Sun=sky.sun;
 sky.phase=A.MoonPhase(new Date(S.t));
 sky.lit=A.Illumination("Moon",new Date(S.t)).phase_fraction;
}
const moonName=p=>p<8||p>352?"Luna nuova":p<82?"Luna crescente":p<98?"Primo quarto":p<172?"Luna gibbosa crescente":p<188?"Luna piena":p<262?"Luna gibbosa calante":p<278?"Ultimo quarto":"Luna calante";
const COMP=["Nord","Nord-Est","Est","Sud-Est","Sud","Sud-Ovest","Ovest","Nord-Ovest"];
const comp=az=>COMP[Math.round(az/45)%8];
const pos=o=>o.k==="b"?sky.b[o.id]:azalt(o.k==="s"?starOf[o.id].h:conOf[o.id].c);
const nameOf=o=>o.k==="b"?PIANETI[o.id][0]:o.k==="c"?conOf[o.id].n:o.id;
const altAt=(o,t)=>o.k==="b"?bodyAt(o.id,t).alt:Math.asin(turn(matrix(t),(o.k==="s"?starOf[o.id]:conOf[o.id]).v||conOf[o.id].mid)[2])/D;

/* sera: buio pieno, altrimenti mezzanotte alle alte latitudini */
function evening(){
 const d=A.SearchAltitude("Sun",obs,-1,new Date(S.night),1,-12);
 return d?Math.max(d.date.getTime()+36e5,S.night+9*36e5):S.night+432e5; // non prima delle 21
}
function best(o){ // momento buio in cui l'oggetto è più alto
 let r=null;
 for(let m=0;m<1440;m+=10){const t=S.night+m*6e4;if(bodyAt("Sun",t).alt>-9)continue;const a=altAt(o,t);if(a>6&&(!r||a>r.a))r={t,a}}
 return r;
}
function plan(){ // riassunto della notte: cambia solo con luogo e data
 const dark=[];for(let m=0;m<1440;m+=15){const t=S.night+m*6e4;if(bodyAt("Sun",t).alt<-6)dark.push(t)}
 rows=BODIES.slice(0,6).map(b=>{
  const up=dark.filter(t=>bodyAt(b,t).alt>4);
  if(!up.length)return[b,"non visibile"];
  const a=up[0],z=up[up.length-1],first=a===dark[0],last=z===dark[dark.length-1];
  return[b,first&&last?"tutta la notte":first?"fino alle "+hhmm(z)+" circa":last?"dalle "+hhmm(a)+" circa":hhmm(a)+"–"+hhmm(z)+" circa"];
 });
 const k=ymd(S.night).slice(5),s=SCIAMI.filter(([,a,b])=>a<=b?k>=a&&k<=b:k>=a||k<=b);
 const p=A.MoonPhase(new Date(S.night+432e5));
 showers=s.map(x=>`${x[0]}: stelle cadenti che sembrano partire dalla costellazione ${conOf[x[4]].n}. Il massimo è intorno al ${x[3]}.`).join(" ")+(s.length&&p>110&&p<250?" Con la Luna così luminosa, però, se ne vedono poche.":"");
}

/* ---------- proiezione stereografica ---------- */
let F,Rt,U,K;
function camera(){
 const a=V.az*D,b=V.alt*D;
 F=dir(V.az,V.alt);Rt=[-Math.sin(a),-Math.cos(a),0];U=[-Math.sin(b)*Math.cos(a),Math.sin(b)*Math.sin(a),Math.cos(b)];
 K=Math.max(W,H*.9)/2/(2*Math.tan(V.fov*D/4));
}
const cy=()=>H*(H<520?.37:.46); // su schermi bassi il centro sta sopra la barra del tempo
function P(v,force){const c=dot(v,F);if(c<-.6&&!force)return null;const k=2/(1+Math.max(c,-.9995))*K;return[W/2+k*dot(v,Rt),cy()-k*dot(v,U)]}

/* ---------- disegno ---------- */
const sprite=(c,n=64)=>{const s=document.createElement("canvas");s.width=s.height=n;const x=s.getContext("2d"),q=x.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);q.addColorStop(0,c+"ff");q.addColorStop(.25,c+"66");q.addColorStop(1,c+"00");x.fillStyle=q;x.fillRect(0,0,n,n);return s};
const fog=sprite("#a8d8d2"),glow=sprite("#ffffff"),moonGlow=sprite("#f6f3e6",256);
const starTint=b=>b<0?"#b9d4ff":b<.4?"#e8f1ff":b<.8?"#fffdf2":b<1.2?"#ffe7bf":"#ffc391";
const mix=(a,b,t)=>"rgb("+[1,3,5].map(i=>Math.round(parseInt(a.substr(i,2),16)*(1-t)+parseInt(b.substr(i,2),16)*t))+")";
const hill=az=>1.6+.9*Math.sin(az*3*D+1)+.6*Math.sin(az*7*D)+.35*Math.sin(az*17*D+2);
const near=az=>.3+.35*Math.sin(az*5*D+4)+.2*Math.sin(az*11*D);
const TREES=[8,11,13,52,97,100,131,134,136,141,188,203,206,240,243,247,291,322,325,349].map((a,i)=>[a,3.2+(i*7%5)*.5]);
function land(f,color){
 g.beginPath();g.rect(0,0,W,H);
 for(let i=0;i<=360;i+=1){const p=P(dir(i,f(i)),true);i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])}
 g.closePath();g.fillStyle=color;g.fill("evenodd");
}
let taken=[];
function text(s,x,y,o){
 g.font=o.f;const w=g.measureText(s).width,h=o.s||16,bx=[x-(o.c?w/2:0)-3,y-h,w+6,h+5];
 if(bx[0]>W||bx[0]+bx[2]<0||y<0||y-h>H)return;
 if(!o.force&&taken.some(t=>bx[0]<t[0]+t[2]&&t[0]<bx[0]+bx[2]&&bx[1]<t[1]+t[3]&&t[1]<bx[1]+bx[3]))return;
 taken.push(bx);g.textAlign=o.c?"center":"left";g.lineWidth=3.5;g.lineJoin="round";g.strokeStyle="#06232acc";g.strokeText(s,x,y);g.fillStyle=o.col;g.fillText(s,x,y);
}
function draw(){
 busy=false;if(!F&&!rot)return;
 camera();taken=[];
 const d=Math.max(0,Math.min(1,(sky.sunAlt+14)/18)),top=mix("#041a20","#2f86a8",d),low=mix("#1c5a5f","#c4e6e2",d);
 const hz=P(dir(V.az,0),true)[1],zn=P(dir(V.az,Math.min(89,V.alt+60)),true)[1];
 const q=g.createLinearGradient(0,Math.min(zn,hz-10),0,hz);q.addColorStop(0,top);q.addColorStop(.55,mix("#07282f","#5aa9c0",d));q.addColorStop(1,low);
 g.fillStyle=q;g.fillRect(0,0,W,H);
 const zoom=Math.sqrt(80/V.fov);
 if(d<.7){
  const r=K*.16;
  for(const s of milky){if(s.h[2]<-.05)continue;const p=P(s.h);if(!p||p[0]<-r||p[0]>W+r||p[1]<-r||p[1]>H+r)continue;g.globalAlpha=.028*s.k*(1-d);g.drawImage(fog,p[0]-r,p[1]-r,r*2,r*2)}
  g.globalAlpha=1;
 }
 const sel=S.sel;
 const trace=c=>{g.beginPath();for(const l of c.h){let on=false;for(const v of l){const p=P(v);if(!p){on=false;continue}on?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]);on=true}}g.stroke()};
 g.lineCap=g.lineJoin="round";
 if(S.lines){g.strokeStyle="rgba(169,201,199,.42)";g.lineWidth=1.1;for(const c of cons)if(c.c[2]>-.5)trace(c)}
 if(sel&&sel.k==="c"){const c=conOf[sel.id];g.strokeStyle="rgba(255,138,115,.25)";g.lineWidth=9;trace(c);g.strokeStyle="#ff8a73";g.lineWidth=2.4;trace(c)}
 const lim=5.6-d*3.6;
 for(const s of stars){
  if(s.m>lim)break;if(s.h[2]<-.03)continue;const p=P(s.h);
  if(!p||p[0]<-9||p[0]>W+9||p[1]<-9||p[1]>H+9)continue;
  const r=Math.max(.7,(6.1-s.m)*.6*Math.min(1.7,zoom));
  if(s.m<1.8){g.globalAlpha=.45;g.drawImage(glow,p[0]-r*4,p[1]-r*4,r*8,r*8)}
  g.globalAlpha=Math.min(1,.55+(5.6-s.m)*.2);g.fillStyle=starTint(s.bv);g.beginPath();g.arc(p[0],p[1],r,0,7);g.fill();
 }
 g.globalAlpha=1;
 for(const b of ["Neptune","Uranus","Mercury","Saturn","Mars","Jupiter","Venus","Sun","Moon"]){
  const o=sky.b[b],p=P(o.v);if(!p||o.alt<-3)continue;
  if(b==="Moon"){moon(p,o);continue}
  const r=b==="Sun"?15:({Venus:5.5,Jupiter:5,Mars:4.2,Saturn:4,Mercury:3.4}[b]||2)*Math.min(1.5,zoom);
  if(r>3){g.globalAlpha=.6;g.drawImage(glow,p[0]-r*4,p[1]-r*4,r*8,r*8);g.globalAlpha=1}
  if(b==="Saturn"){g.strokeStyle=TINT[b];g.lineWidth=1.3;g.beginPath();g.ellipse(p[0],p[1],r*2,r*.6,-.35,0,7);g.stroke()}
  g.fillStyle=TINT[b];g.beginPath();g.arc(p[0],p[1],r,0,7);g.fill();
 }
 // colline e cipressi
 land(hill,mix("#0a2f33","#3e7a70",d));
 const front=mix("#031417","#1b4a45",d);
 g.fillStyle=front;
 for(const[a,h]of TREES){
  const b=P(dir(a,-1)),t=P(dir(a,h));if(!b||!t)continue;
  const w=Math.hypot(t[0]-b[0],t[1]-b[1])*.14,nx=(b[1]-t[1])/Math.hypot(t[0]-b[0],t[1]-b[1]),ny=(t[0]-b[0])/Math.hypot(t[0]-b[0],t[1]-b[1]);
  g.beginPath();g.moveTo(b[0],b[1]);
  for(const e of[-1,1]){const x=(b[0]*.65+t[0]*.35)+e*w*2*nx,y=(b[1]*.65+t[1]*.35)+e*w*2*ny;e<0?g.quadraticCurveTo(x,y,t[0],t[1]):g.quadraticCurveTo(x,y,b[0],b[1])}
  g.fill();
 }
 land(near,front);
 // scritte
 const big=S.kid?3:0,body='"Alegreya Sans",system-ui,sans-serif';
 for(let i=0;i<8;i++){const p=P(dir(i*45,-3.2));if(p)text(COMP[i],p[0],p[1]+6,{f:`700 ${i%2?15:19}px ${body}`,s:18,c:1,col:i%2?"#a9c9c7":"#eef6f1",force:1})}
 const label=(v,s,dy,o)=>{if(v[2]<.02)return;const p=P(v);if(p)text(s,p[0],p[1]+dy,o)};
 if(sel){
  const o=pos(sel),v=sel.k==="b"?o.v:sel.k==="s"?starOf[sel.id].h:conOf[sel.id].c;
  if(sel.k!=="c"){const p=P(v);if(p&&o.alt>-1){g.strokeStyle="#ff8a73";g.lineWidth=2.2;g.beginPath();g.arc(p[0],p[1],sel.id==="Moon"?30:17,0,7);g.stroke()}}
  label(v,nameOf(sel),sel.k==="c"?0:sel.id==="Moon"?50:36,{f:`22px Marcellus,Georgia,serif`,s:22,c:1,col:"#ffb3a3",force:1});
 }
 for(const b of BODIES)if((b!=="Uranus"&&b!=="Neptune"||V.fov<45)&&!(sel&&sel.id===b))label(sky.b[b].v,PIANETI[b][0],b==="Moon"?34:23,{f:`700 ${16+big}px ${body}`,c:1,col:TINT[b]});
 if(sky.sunAlt>-1)label(sky.sun.v,"Sole",34,{f:`700 16px ${body}`,c:1,col:"#fff1b8"});
 if(S.names){
  const major=S.kid&&V.fov>60;
  for(const c of cons)if(!(sel&&sel.id===c.id)&&(MITI[c.id]||V.fov<60)&&!(major&&!(FAME[c.id]>4)))label(c.c,c.n,0,{f:`${17+big}px Marcellus,Georgia,serif`,c:1,col:"#b9d9d4"});
  for(const s of stars){if(s.m>3.3)break;if(s.n&&(s.m<(V.fov<50?3.3:V.fov<75?1.7:1.2)||s.n==="Stella Polare")&&!(sel&&sel.id===s.n)&&s.h[2]>.03){const p=P(s.h);if(p)text(s.n,p[0]+9,p[1]+5,{f:`${14+big}px ${body}`,col:"#fff4dd"})}}
 }
 arrow();
}
function arrow(){ // verso l'oggetto scelto, se è fuori dallo schermo
 if(!follow||!S.sel||pos(S.sel).alt<-2)return;
 const o=pos(S.sel),p=P(dir(o.az,o.alt),true),m=30;
 if(p[0]>m&&p[0]<W-m&&p[1]>Math.min(110,H*.25)&&p[1]<cy()*1.6)return;
 const a=Math.atan2(p[1]-cy(),p[0]-W/2),r=Math.min(W*.36,cy()*.6);
 g.save();g.translate(W/2+Math.cos(a)*r,Math.max(Math.min(150,H*.35),cy()+Math.sin(a)*r));g.rotate(a);
 g.fillStyle="#ff8a73";g.strokeStyle="#06232a";g.lineWidth=3;
 g.beginPath();g.moveTo(26,0);g.lineTo(-14,-18);g.lineTo(-5,0);g.lineTo(-14,18);g.closePath();g.stroke();g.fill();g.restore();
}
function moon(p,o){
 const r=Math.max(13,K*.0045);
 g.globalAlpha=.55*sky.lit;g.drawImage(moonGlow,p[0]-r*6,p[1]-r*6,r*12,r*12);g.globalAlpha=1;
 // lembo illuminato rivolto al Sole
 const c=dot(o.v,sky.sun.v),s=unit(o.v.map((x,i)=>x+(sky.sun.v[i]-c*x)*.02)),z=P(s)||[p[0]+1,p[1]];
 g.save();g.translate(p[0],p[1]);g.rotate(Math.atan2(z[1]-p[1],z[0]-p[0]));
 g.fillStyle="#2b4a50";g.beginPath();g.arc(0,0,r,0,7);g.fill();
 g.fillStyle="#f6f3e6";g.beginPath();g.arc(0,0,r,-Math.PI/2,Math.PI/2);
 const e=1-2*sky.lit;g.ellipse(0,0,Math.abs(e)*r,r,0,Math.PI/2,-Math.PI/2,e>0);g.fill();
 g.restore();
 g.save();g.beginPath();g.arc(p[0],p[1],r,0,7);g.clip();g.fillStyle="rgba(120,130,125,.28)";
 for(const[x,y,k]of[[-.35,-.3,.34],[.15,-.4,.26],[.4,-.05,.24],[-.45,.2,.3],[.05,.55,.14]]){g.beginPath();g.arc(p[0]+x*r,p[1]+y*r,k*r,0,7);g.fill()}
 g.restore();
}
const paint=()=>{if(!busy){busy=true;requestAnimationFrame(draw)}};

/* ---------- movimento della vista ---------- */
const clampV=()=>{V.az=(V.az%360+360)%360;V.alt=Math.max(4,Math.min(88,V.alt));V.fov=Math.max(16,Math.min(130,V.fov))};
let fly=0,follow=false,trim=0; // follow: la vista segue il telefono; trim: correzione a mano della bussola
function goTo(az,alt,fov){
 if(follow){paint();return} // decide il telefono: una freccia indica dove puntarlo
 const id=++fly,a={...V},da=((az-V.az)%360+540)%360-180,t0=performance.now(),ms=calm.matches?0:1500;
 const step=n=>{if(id!==fly)return;const x=ms?Math.min(1,(n-t0)/ms):1,e=x<.5?4*x*x*x:1-Math.pow(-2*x+2,3)/2;
  V.az=a.az+da*e;V.alt=a.alt+(alt-a.alt)*e;V.fov=a.fov+(fov-a.fov)*e+Math.sin(x*Math.PI)*Math.min(18,Math.abs(da)/6);clampV();paint();if(x<1)requestAnimationFrame(step)};
 ms?requestAnimationFrame(step):step(t0);
}
function aim(o){const p=pos(o);if(p.alt>-2)goTo(p.az,Math.max(p.alt,16),o.k==="c"?Math.max(48,Math.min(95,conOf[o.id].size*3.6)):62)}

/* ---------- testi del pannello ---------- */
const age=a=>a[S.kid?1:0];
function howTo(o){
 const p=pos(o);
 if(p.alt<0)return"";
 const f=Math.max(1,Math.round(p.alt/5)),whole=Math.floor(f/2); // un pugno a braccio teso vale circa 10°
 const n=f===1?"mezzo pugno":(whole===1?"un pugno":whole+" pugni")+(f%2?" e mezzo":"");
 const how=p.alt>75?"Guarda quasi sopra la tua testa.":`Guarda verso ${comp(p.az)}. Allunga il braccio e chiudi la mano: devi salire di circa ${n} sopra l'orizzonte${S.kid?".":` (${Math.round(p.alt)}°).`}`;
 return `<div class="find"><b>Dove guardare</b><br>${how}</div>`;
}
function story(o){
 if(o.k==="c"){
  const m=MITI[o.id];
  if(m)return `<p>${age(m)}</p>`;
  return `<p>${S.kid?"Questa costellazione è “giovane”: gli antichi non le avevano dato una storia. Perché non ne inventi una tu?":"È una costellazione moderna, senza un mito antico."} Fu introdotta ${MODERNE[o.id]}.</p>`;
 }
 if(o.k==="s"){const n=STELLE[o.id],s=starOf[o.id];
  return `<p>${n?age(n):"È una stella della costellazione "+conOf[s.c].n+"."}</p>`+(S.kid?"":`<p class="small">Magnitudine ${s.m.toLocaleString("it-IT")}: più il numero è basso, più la stella è brillante.</p>`)}
 if(o.id==="Moon"){
  const pc=Math.round(sky.lit*100),km=Math.round(sky.b.Moon.dist*149597.8707)*1000;
  return S.kid?`<p>Stasera è: ${moonName(sky.phase).toLowerCase()}. Le macchie grigie sono antiche distese di lava: gli astronomi le chiamano “mari”, ma non c'è acqua! Ci vedi un viso, o un coniglio?</p>`
  :`<p>${moonName(sky.phase)}, illuminata al ${pc}%, a circa ${km.toLocaleString("it-IT")} km. Le macchie scure sono i “mari”, antiche colate di lava. Per i Greci era Selene, che attraversava il cielo su un carro d'argento${sky.lit>.6?". La sua luce stasera nasconde le stelle più deboli":""}.</p>`;
 }
 const p=PIANETI[o.id],mag=A.Illumination(o.id,new Date(S.t)).mag;
 return `<p>${S.kid?p[2]:p[1]}</p>`+(S.kid||o.id==="Sun"?"":`<p class="small">Magnitudine ${mag.toLocaleString("it-IT",{maximumFractionDigits:1})}, distanza ${Math.round(sky.b[o.id].dist*149.5978707).toLocaleString("it-IT")} milioni di km.</p>`);
}
const kind=o=>o.k==="c"?"Costellazione":o.k==="s"?`Stella della costellazione ${conOf[starOf[o.id].c].n}`:o.id==="Moon"?"Satellite della Terra":o.id==="Sun"?"Stella":"Pianeta";
const objHTML=o=>`<h2>${esc(nameOf(o))}</h2><p class="small">${kind(o)}</p>${story(o)}${howTo(o)}`;

const FAME={Ori:10,UMa:9,Sco:9,Cru:9,Cas:8,Tau:8,Leo:8,Cyg:8,Lyr:8,CMa:8,Peg:7,Gem:7,Sgr:7,Cen:7,And:6,Per:6,Aur:6,Boo:6,Aql:6,Car:6,UMi:6,Vir:5,Her:5,CrB:5,Del:5,Dra:5,Cep:4,Ari:4,Psc:3,Aqr:3,Cap:3,PsA:3,Cnc:3,Lib:3,Hya:3,Eri:2,Cet:3,Lep:2,Oph:3,Crv:2};
function makeTour(){
 const r=[];
 if(starOf["Stella Polare"].h[2]>.17)r.push({k:"s",id:"Stella Polare"});
 const mid=[];
 for(const b of["Moon","Venus","Jupiter","Saturn","Mars"])if(sky.b[b].alt>7)mid.push({k:"b",id:b});
 const c=Object.keys(FAME).map(id=>({k:"c",id,a:azalt(conOf[id].c).alt})).filter(c=>c.a>20&&c.id!=="UMi").sort((a,b)=>FAME[b.id]+b.a/45-FAME[a.id]-a.a/45);
 mid.push(...c.slice(0,Math.max(4,8-r.length-mid.length)));
 mid.sort((a,b)=>pos(a).az-pos(b).az);
 tour=[...r,...mid,{end:1}];
}
const whereHTML=()=>{
 const n=`<b>${esc(place.name)}</b>`;
 return gps==="ok"?`Cielo visto da ${n}, posizione rilevata con il GPS.`:gps==="ask"?"Cerco la tua posizione… autorizza il GPS se il browser lo chiede.":place.pick?`Cielo visto da ${n}.`:
 `Cielo visto da ${n}, stimato dal fuso orario: ${gps==="frame"?"in questa pagina il GPS è bloccato":"il GPS non è disponibile o non è autorizzato"}.`;
};
function render(keep){
 const p=$("panel"),side=p.parentElement;document.body.classList.toggle("kids",S.kid);
 $("adult").setAttribute("aria-pressed",!S.kid);$("kid").setAttribute("aria-pressed",S.kid);
 if(S.view==="tour"){
  const o=tour[S.step];
  p.innerHTML=`<div class="dots" role="img" aria-label="Tappa ${S.step+1} di ${tour.length}">${tour.map((_,i)=>`<i class="${i<=S.step?"on":""}"></i>`).join("")}</div>`+
  (o.end?`<h2>${S.kid?"Visita completata, che viaggio!":"Il resto del cielo è tuo"}</h2><p>${S.kid?"Adesso tocca le stelle che ti incuriosiscono: ognuna ha una storia. Poi esci con un adulto e prova a trovarne tre dal vero!":"Trascina il cielo, tocca una costellazione per leggerne il mito, oppure fai scorrere la notte per vedere che cosa sorgerà. All'aperto, lascia agli occhi una ventina di minuti per abituarsi al buio e spegni il telefono."}</p>${later()}`:objHTML(o))+
  `<div class="row nav">${S.step?'<button id="prev">Indietro</button>':""}${o.end?'<button class="go" id="home">Esplora il cielo</button>':'<button class="go" id="next">Avanti</button><button id="home">Esci</button>'}</div>`;
 }else if(S.view==="obj"){
  const o=S.sel,b=pos(o).alt<5?best(o):0;
  p.innerHTML=objHTML(o)+(b===0?"":b?`<div class="find">Adesso ${pos(o).alt<0?"è sotto l'orizzonte":"è quasi sull'orizzonte"}. Il momento migliore della notte è alle ${hhmm(b.t)}.</div>`:`<div class="find">Da qui, in questa notte, non si vede bene: resta sotto l'orizzonte o troppo vicino al Sole.</div>`)+
  `<div class="row nav">${b?`<button class="go" id="jump" data-t="${b.t}">Vai alle ${hhmm(b.t)}</button>`:""}${o.k==="s"?`<button id="con">${esc(conOf[starOf[o.id].c].n)}</button>`:""}<button id="home">Torna all'inizio</button></div>`;
 }else{
  const vis=cons.filter(c=>MITI[c.id]&&c.c[2]>.2).sort((a,b)=>(FAME[b.id]||1)-(FAME[a.id]||1));
  p.innerHTML=`<h1>Il cielo di stasera</h1><p id="where">${whereHTML()}</p>
  <div class="row"><button class="go" id="start">Inizia la visita guidata</button></div>
  <p>${S.kid?"Trascina il cielo con il dito e tocca le stelle: ti racconteranno la loro storia!":"Trascina per guardarti intorno, tocca una stella o una costellazione per conoscerla."}</p>
  <h3>${esc(day(S.night).replace(/^./,c=>c.toUpperCase()))}</h3>
  <ul class="list">${rows.map(([b,s])=>`<li><button data-b="${b}">${PIANETI[b][0]}<span>${b==="Moon"?moonName(sky.phase)+", ":""}${s}</span></button></li>`).join("")}</ul>
  ${showers?`<p>${showers}</p>`:""}
  <h3>Miti nel cielo di quest'ora</h3><div class="chips">${vis.map(c=>`<button data-c="${c.id}">${c.n}</button>`).join("")}</div>
  <h3>Cerca e cambia</h3>
  <label for="find">Stella, pianeta o costellazione</label><input id="find" list="all" placeholder="Per esempio Orione" autocomplete="off">
  <datalist id="all">${names().map(n=>`<option value="${esc(n)}">`).join("")}</datalist><p class="small" id="miss" role="status"></p>
  <label for="date">Notte del</label><input id="date" type="date" min="1900-01-01" max="2099-12-31" value="${ymd(S.night)}">
  <label for="city">Luogo di osservazione</label><select id="city">${place.pick?"":`<option value="">${esc(place.name)}</option>`}${CITTA.map((c,i)=>[c,i]).sort((a,b)=>a[0][0].localeCompare(b[0][0],"it")).map(([c,i])=>`<option value="${i}"${place.pick&&place.i===i?" selected":""}>${esc(c[0])}</option>`).join("")}</select>
  ${gps!=="ok"&&gps!=="frame"&&gps!=="ask"?'<div class="row"><button id="gps">Usa la mia posizione GPS</button></div>':""}
  <p class="small">La posizione resta su questo dispositivo. Il cielo è simulato: non tiene conto di nuvole, edifici e luci. Stelle da d3-celestial, calcoli con Astronomy Engine.</p>`;
 }
 if(!keep)side.scrollTop=0;
}
function later(){ // pianeti che sorgeranno più tardi
 const l=rows.filter(([b,s])=>b!=="Moon"&&sky.b[b].alt<4&&/^(dalle|\d)/.test(s));
 return l.length?`<div class="find"><b>Più tardi, questa notte</b><br>${l.map(([b,s])=>PIANETI[b][0]+" "+s).join("; ")}.</div>`:"";
}
const index={};
for(const[b,p]of Object.entries(PIANETI))index[p[0]]={k:"b",id:b};
for(const n in starOf)index[n]={k:"s",id:n};
for(const c of cons)index[index[c.n]?c.n+" (costellazione)":c.n]={k:"c",id:c.id};
const names=()=>Object.keys(index).sort((a,b)=>a.localeCompare(b,"it"));

/* ---------- azioni ---------- */
function clock(){
 $("clock").textContent=hhmm(S.t);
 $("phase").textContent=(sky.sunAlt>-.8?"È giorno: le stelle ci sono, ma non si vedono":sky.sunAlt>-6?"Crepuscolo":sky.sunAlt>-14?"Quasi buio":"Notte")+", "+day(S.t,{day:"numeric",month:"short"});
 $("slide").value=Math.round((S.t-S.night)/6e4);$("slide").setAttribute("aria-valuetext",hhmm(S.t));
}
function setT(t,panel=true){S.t=t;compute();clock();paint();if(panel)render(true)}
function select(o,move=true){stop();S.sel=o;S.view="obj";render();if(move)aim(o);paint()}
function home(){S.sel=null;S.view="home";render();paint()}
function showStep(i){S.step=i;const o=tour[i];S.sel=o.end?null:o;render();o.end?goTo(180,40,110):aim(o);paint()}
function stop(){if(playing){playing=false;$("play").textContent="Scorri"}}
function tonight(){ // di giorno si parte dalla sera che viene
 const n=Date.now();setNight(n);S.t=n;compute();
 if(sky.sunAlt>-9){const l=local(n);S.night=noonOf(l.getUTCFullYear(),l.getUTCMonth(),l.getUTCDate());if(n>S.night-432e5)S.t=evening()}
}
function setPlace(p,keepTime){
 place=p;obs=new A.Observer(p.lat,p.lon,0);
 if(!keepTime)tonight();else setNight(S.t);
 compute();plan();if(S.view==="tour"){S.view="home";S.sel=null}clock();render();paint();
}
const cityPlace=i=>{const c=CITTA[i];return{name:c[0],lat:c[1],lon:c[2],tz:c[3],i}};
function guess(){
 const s=store.get("city");if(s!==null&&CITTA[+s])return{...cityPlace(+s),pick:1};
 const i=CITTA.findIndex(c=>c[3]===ME);return cityPlace(i<0?0:i);
}
function locate(){
 const lost=()=>{gps=window!==window.top?"frame":"no";if(S.view==="home")render(true)};
 if(!navigator.geolocation)return lost();
 gps="ask";if(S.view==="home")render(true);
 navigator.geolocation.getCurrentPosition(r=>{
  const{latitude:lat,longitude:lon}=r.coords,v=vec(lon,lat);
  const[c,km]=CITTA.map(c=>[c,Math.acos(Math.min(1,dot(v,vec(c[2],c[1]))))*6371]).sort((a,b)=>a[1]-b[1])[0];
  const f=(x,p,n)=>Math.abs(x).toLocaleString("it-IT",{maximumFractionDigits:1})+"° "+(x<0?n:p);
  gps="ok";setPlace({name:km<12?c[0]:km<70?"vicino a "+c[0]:f(lat,"N","S")+", "+f(lon,"E","O"),lat,lon,tz:ME});
 },lost,{timeout:15000,maximumAge:6e5});
}

$("panel").addEventListener("click",e=>{
 const b=e.target.closest("button");if(!b)return;
 if(b.dataset.b)return select({k:"b",id:b.dataset.b});
 if(b.dataset.c)return select({k:"c",id:b.dataset.c});
 ({start(){stop();if(sky.sunAlt>-9)setT(evening(),false);makeTour();S.view="tour";showStep(0)},
  next(){showStep(S.step+1)},prev(){showStep(S.step-1)},home,
  con(){select({k:"c",id:starOf[S.sel.id].c})},
  jump(){setT(+b.dataset.t);aim(S.sel)},gps:locate})[b.id]?.();
});
$("panel").addEventListener("change",e=>{
 const v=e.target.value;
 if(e.target.id==="find"){const k=names().find(n=>n.toLowerCase()===v.trim().toLowerCase())||(v.trim().length>1&&names().find(n=>n.toLowerCase().startsWith(v.trim().toLowerCase())));k?select(index[k]):$("miss").textContent=v?"Non trovo questo nome: prova a sceglierlo dall'elenco.":""}
 if(e.target.id==="date"&&v){const[y,m,d]=v.split("-").map(Number);if(y<1900||y>2099)return;stop();S.night=noonOf(y,m-1,d);S.t=evening();compute();plan();clock();render(true);paint()}
 if(e.target.id==="city"&&v!==""){stop();gps=gps==="ok"?"no":gps;store.set("city",v);setPlace({...cityPlace(+v),pick:1},true)}
});
for(const[id,k]of[["adult",false],["kid",true]])$(id).onclick=()=>{S.kid=k;store.set("kid",k?"1":"0");render(true);paint()};
for(const k of["lines","names"])$(k).onclick=()=>{S[k]=!S[k];$(k).setAttribute("aria-pressed",S[k]);paint()};
$("now").onclick=()=>{stop();setNight(Date.now());S.t=Date.now();compute();plan();clock();render(true);paint()};
$("slide").oninput=e=>{stop();setT(S.night+e.target.value*6e4,false)};
$("slide").onchange=()=>render(true);
$("play").onclick=()=>{
 if(playing){stop();render(true);return}
 playing=true;$("play").textContent="Ferma";let last=performance.now();
 const tick=n=>{if(!playing)return;const m=S.t+Math.min(100,n-last)*900;last=n;
  if(m>S.night+1439*6e4){stop();render(true);return}setT(m,false);requestAnimationFrame(tick)};requestAnimationFrame(tick);
};
const zoomBy=k=>{fly++;V.fov*=k;clampV();paint()};
$("zin").onclick=()=>zoomBy(.75);$("zout").onclick=()=>zoomBy(1.33);
cv.addEventListener("wheel",e=>{e.preventDefault();zoomBy(Math.exp(Math.max(-60,Math.min(60,e.deltaY))*.003))},{passive:false});
cv.addEventListener("keydown",e=>{const s=V.fov/10,m={ArrowLeft:[-s,0],ArrowRight:[s,0],ArrowUp:[0,s],ArrowDown:[0,-s]}[e.key];
 if(m){fly++;V.az+=m[0];if(follow)trim+=m[0];else V.alt+=m[1];clampV();paint();e.preventDefault()}else if(e.key==="+"||e.key==="=")zoomBy(.8);else if(e.key==="-")zoomBy(1.25)});

/* trascinamento, pizzico e tocco */
const pt=new Map();let moved=0,pinch=0;
const spread=()=>{const[a,b]=[...pt.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
cv.addEventListener("pointerdown",e=>{cv.setPointerCapture(e.pointerId);pt.set(e.pointerId,{x:e.clientX,y:e.clientY});fly++;if(pt.size===1)moved=0;if(pt.size===2){pinch=spread();moved=99}});
cv.addEventListener("pointermove",e=>{
 const p=pt.get(e.pointerId);if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;p.x=e.clientX;p.y=e.clientY;
 if(pt.size===2){const s=spread();if(s>0&&pinch>0)zoomBy(pinch/s);pinch=s;return}
 moved+=Math.abs(dx)+Math.abs(dy);if(moved<5)return;
 const k=1/(K*D);const da=dx*k/Math.max(.25,Math.cos(V.alt*D));V.az-=da;if(follow)trim-=da;else V.alt+=dy*k;clampV();paint();
});
const up=e=>{const had=pt.delete(e.pointerId);if(had&&e.type==="pointerup"&&moved<5&&!pt.size){const r=cv.getBoundingClientRect();tap(e.clientX-r.left,e.clientY-r.top)}};
cv.addEventListener("pointerup",up);cv.addEventListener("pointercancel",up);
function tap(x,y){
 let hit=null,near=24;
 const test=(v,o,bonus=0)=>{if(v[2]<0)return;const p=P(v);if(!p)return;const d=Math.hypot(p[0]-x,p[1]-y)-bonus;if(d<near){near=d;hit=o}};
 for(const b in sky.b)test(sky.b[b].v,{k:"b",id:b},8);
 if(!hit)near=14;
 for(const n in starOf)if(starOf[n].m<(V.fov<50?3.3:1.8)||n==="Stella Polare")test(starOf[n].h,{k:"s",id:n});
 if(!hit){near=34;for(const c of cons){
  test(c.c,{k:"c",id:c.id},c.size<4?0:6);
  for(const l of c.h)for(let i=1;i<l.length;i++){if(l[i][2]<0||l[i-1][2]<0)continue;const a=P(l[i-1]),b=P(l[i]);if(!a||!b)continue;
   const ux=b[0]-a[0],uy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*ux+(y-a[1])*uy)/(ux*ux+uy*uy||1))),d=Math.hypot(a[0]+t*ux-x,a[1]+t*uy-y);if(d<near){near=d;hit={k:"c",id:c.id}}}}}
 if(hit)select(hit,false);
}

/* ---------- la vista segue il telefono ---------- */
// Direzione guardata dal retro del telefono, dagli angoli W3C (alpha, beta, gamma)
function pointing(al,be,ga,screen){
 const[sa,ca,sb,cb,sg,cg]=[al,be,ga].flatMap(x=>[Math.sin(x*D),Math.cos(x*D)]);
 const x=[ca*cg-sa*sb*sg,cg*sa+ca*sb*sg,-cb*sg],y=[-cb*sa,ca*cb,sb],f=[-(cg*sa*sb+ca*sg),-(sa*sg-ca*cg*sb),-cb*cg]; // est, nord, alto
 const c=Math.cos(screen*D),s=Math.sin(screen*D),up=y.map((v,i)=>v*c+x[i]*s);
 // a telefono piatto o puntato allo zenit l'azimut viene dal bordo alto dello schermo
 const e=f[0]-f[2]*up[0],n=f[1]-f[2]*up[1];
 return{az:(Math.atan2(e,n)/D+360)%360,alt:Math.asin(Math.max(-1,Math.min(1,f[2])))/D};
}
const arc=(a,b)=>((a-b)%360+540)%360-180; // differenza tra due angoli, da -180 a 180
let compass=null,absolute=false,first=true,alive=0,said="";
const hint=s=>{if(s===said)return;said=s;$("hint").textContent=s;$("hint").hidden=!s};
function sensor(e){
 if(!follow||e.alpha===null||e.beta===null)return;
 const ios=typeof e.webkitCompassHeading==="number",abs=e.type==="deviceorientationabsolute"||e.absolute===true;
 if(abs)absolute=true;else if(absolute&&!ios)return;
 const p=pointing(e.alpha,e.beta,e.gamma||0,window.screen.orientation?.angle??window.orientation??0);
 if(ios){ // su iPhone alpha parte da zero: la bussola arriva a parte ed è affidabile se il telefono non è verticale
  if(e.webkitCompassAccuracy>=0&&(compass===null||p.alt<-25)){
   const q=pointing(e.alpha,e.beta,e.gamma||0,0),o=arc(e.webkitCompassHeading,q.az);
   compass=compass===null?o:compass+arc(o,compass)*.05;
  }
  p.az+=compass||0;
 }
 alive=performance.now();
 const da=arc(p.az+trim,V.az),dh=Math.max(4,Math.min(88,p.alt))-V.alt,k=first?1:Math.min(.6,.12+Math.hypot(da*Math.cos(V.alt*D),dh)/50);
 first=false;V.az+=da*k;V.alt+=dh*k;clampV();paint();
 hint(ios&&compass===null||!ios&&!absolute?"Bussola non disponibile: trascina il cielo di lato per allinearlo.":`${comp(V.az)}, ${Math.round(V.alt/5)*5}° di altezza. Se non coincide con il cielo vero, trascina di lato.`);
}
const KINDS=["deviceorientationabsolute","deviceorientation"];
function unfollow(msg=""){follow=false;for(const k of KINDS)removeEventListener(k,sensor);$("follow").setAttribute("aria-pressed",false);hint(msg);paint()}
async function startFollow(){
 try{ // iPhone chiede il permesso, e solo dopo un tocco
  if(DeviceOrientationEvent.requestPermission&&await DeviceOrientationEvent.requestPermission()!=="granted")return unfollow("Permesso negato. Per riprovare, chiudi e riapri la pagina, poi consenti l'accesso a movimento e orientamento.");
 }catch{return unfollow("Non riesco a leggere i sensori del telefono.")}
 stop();fly++;follow=true;first=true;compass=null;absolute=false;trim=0;alive=0;V.fov=Math.min(V.fov,75);
 $("follow").setAttribute("aria-pressed",true);hint("Punta il retro del telefono verso il cielo.");
 const n=Date.now();if(bodyAt("Sun",n).alt<-6&&Math.abs(n-S.t)>6e4){setNight(n);S.t=n;compute();plan();clock();render(true)} // se è buio, il cielo di adesso
 for(const k of KINDS)addEventListener(k,sensor);
 setTimeout(()=>{if(follow&&!alive)unfollow("Questo dispositivo non fornisce la bussola alla pagina.")},3000);
 paint();
}
$("follow").hidden=!(window.DeviceOrientationEvent&&matchMedia("(any-pointer:coarse)").matches&&window===window.top);
$("follow").onclick=()=>follow?unfollow():startFollow();

const ro=new ResizeObserver(()=>{const r=cv.getBoundingClientRect(),k=Math.min(2,devicePixelRatio||1);W=r.width;H=r.height;cv.width=W*k;cv.height=H*k;g.setTransform(k,0,0,k,0,0);draw()});

function start(d){
 setPlace(guess());
 if(d&&d.t){Object.assign(S,{t:d.t,night:d.night,lines:d.lines,names:d.names});Object.assign(V,d.V);if(d.place){place=d.place;obs=new A.Observer(place.lat,place.lon,0)}
  compute();plan();clock();S.sel=d.sel;S.view=d.view;S.step=d.step;tour=d.tour||[];for(const k of["lines","names"])$(k).setAttribute("aria-pressed",S[k]);render()}
 else{const m=sky.b.Moon;V.az=m.alt>8?m.az:180;V.alt=32}
 ro.observe(cv);document.fonts?.ready.then(paint);
 if(!(d&&d.t))locate();else gps=d.gps;
}
const hot=window.claude?.hot;
hot?.snapshot?.(()=>({t:S.t,night:S.night,lines:S.lines,names:S.names,sel:S.sel,view:S.view,step:S.step,tour,V:{...V},place,gps}));
if(hot?.ready)hot.ready(start);else start(hot?.data);
window.cielo={S,V,sky,conOf,starOf,bodyAt,azalt,select,pointing}; // per le verifiche
}
