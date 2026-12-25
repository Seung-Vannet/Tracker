const W=[
{n:'Sunday',t:'Long run',time:'Anytime, full free day',run:'6 km at the same easy pace as an easy run, just longer. Builds endurance and stamina over time rather than speed.',tag:'Easy pace, longest run of the week.'},
{n:'Monday',t:'Upper Body',time:'3:00-5:00 PM',f:'Upper chest, shoulders, back, rear delts, biceps',ex:[['Incline Dumbbell Press','Upper chest','3 x 10-12'],['Dumbbell Lateral Raise','Shoulders','3 x 12-15'],['Cable Row or Dumbbell Row','Back thickness','3 x 10-12'],['Face Pull','Rear delts','3 x 15'],['Barbell or Dumbbell Curl','Biceps','3 x 10-12']]},
{n:'Tuesday',t:'Easy run',time:'3:00-4:00 PM',run:'4 km, slow, conversational pace. You should be able to talk in full sentences. Builds aerobic base and aids recovery.',tag:'Conversational pace.'},
{n:'Wednesday',t:'Push',time:'3:00-5:00 PM',f:'Chest, shoulders, triceps',ex:[['Barbell or Dumbbell Bench Press','Mid/overall chest','4 x 8-10'],['Incline Dumbbell Press','Upper chest','3 x 10-12'],['Seated Dumbbell Shoulder Press','Front/side shoulders','3 x 8-10'],['Dumbbell Lateral Raise','Side shoulders','3 x 12-15'],['Cable Chest Fly','Inner/mid chest','3 x 12-15'],['Triceps Rope Pushdown','Triceps','3 x 12-15'],['Overhead Dumbbell Triceps Extension','Triceps','2 x 12-15']]},
{n:'Thursday',t:'Pull',time:'3:00-5:00 PM',f:'Back, rear delts, biceps',ex:[['Lat Pulldown or Pull-ups','Back width','4 x 8-10'],['Barbell or Dumbbell Row','Back thickness','4 x 8-10'],['Seated Cable Row','Mid-back','3 x 10-12'],['Face Pull','Rear delts','3 x 12-15'],['Barbell Curl','Biceps','3 x 10-12'],['Hammer Curl','Biceps + forearm','2 x 12-15']]},
{n:'Friday',t:'Lower Body',time:'3:00-5:00 PM',f:'Glutes, quads, hamstrings',ex:[['Barbell Hip Thrust','Glutes (primary)','4 x 10-12'],['Bulgarian Split Squat','Glutes, quads','3 x 10-12 each leg'],['Romanian Deadlift','Hamstrings, glutes','3 x 8-10'],['Cable Kickback','Glutes isolated','3 x 12-15']]},
{n:'Saturday',t:'Tempo / Interval run',time:'Morning, before 12:15 (e.g. 8-9 AM)',run:'5 km. Tempo: comfortably hard, a sustained pace you can hold for 20-40 min. Interval: 6 x 400 m hard with a 90 s easy jog.',tag:'Tempo or interval training.'}
];
const done=W.map(d=>d.ex?d.ex.map(()=>false):[]);
let sel=5;
const $=id=>document.getElementById(id);
const L=['S','M','T','W','T','F','S'];
function ring(p){const r=36,c=2*Math.PI*r;return `<svg width="84" height="84"><circle cx="42" cy="42" r="${r}" fill="none" stroke="#2a2f35" stroke-width="7"/><circle cx="42" cy="42" r="${r}" fill="none" stroke="#ee7b6b" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c*(1-p)}"/></svg>`}
function render(){
  $('days').innerHTML=W.map((d,i)=>`<button class="day${i===sel?' on':''}${i===5?' today':''}" role="tab" aria-selected="${i===sel}" aria-label="${d.n}" data-i="${i}">${L[i]}</button>`).join('');
  const d=W[sel],p=$('panel');
  if(d.ex){
    const n=done[sel].filter(Boolean).length,t=d.ex.length;
    p.innerHTML=`<div><div class="head"><div class="ring">${ring(n/t)}<span>${n}/${t}</span></div><div><h4>${d.n}: ${d.t}</h4><p>${d.time}</p></div></div>
    <div class="stats"><div class="stat"><small>Completed</small><div>${n}/${t}</div></div><div class="stat"><small>Exercises</small><div>${t}</div></div></div><p class="focus">${d.f}</p></div>
    <div class="list">${d.ex.map((e,i)=>`<button class="ex stagger-${i}${done[sel][i]?' done':''}" data-e="${i}" aria-pressed="${done[sel][i]}"><span class="box">✓</span><span class="name">${e[0]}<small>${e[1]}</small></span><span class="sets">${e[2]}</span></button>`).join('')}</div>`;
  } else {
    p.innerHTML=`<div><div class="head"><div><h4>${d.n}: ${d.t}</h4><p>${d.time}</p></div></div><span class="pill">${d.tag}</span></div><div class="run"><h5>Run plan</h5><p>${d.run}</p></div>`;
  }
  $('week').innerHTML=W.map((d,i)=>`<button class="stagger-${i}${i===sel?' selected':''}" data-i="${i}"><small>${d.n}</small><div class="t">${d.t}</div></button>`).join('');
}
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-i]');if(b){const next=+b.dataset.i;if(next===sel){if(b.closest('#week'))$('schedule').scrollIntoView({behavior:RM?'auto':'smooth'});return}const fromWeek=Boolean(b.closest('#week'));if(RM){sel=next;render()}else{const panel=$('panel');panel.classList.add('switching');window.setTimeout(()=>{sel=next;render();panel.classList.remove('switching')},160)}if(fromWeek)$('schedule').scrollIntoView({behavior:RM?'auto':'smooth'});return}
  const x=e.target.closest('[data-e]');if(x){const ix=+x.dataset.e;done[sel][ix]=!done[sel][ix];render()}
});
let s=0,iv=null;
const fmt=n=>[n/3600|0,(n%3600)/60|0,n%60].map(v=>String(v).padStart(2,'0')).join(':');
$('start').onclick=()=>{
  if(iv){clearInterval(iv);iv=null;$('start').textContent='Resume';$('state').textContent='Paused';return}
  iv=setInterval(()=>{s++;$('clock').textContent=fmt(s)},1000);$('start').textContent='Pause';$('state').textContent='Session running';
};
$('reset').onclick=()=>{clearInterval(iv);iv=null;s=0;$('clock').textContent=fmt(0);$('start').textContent='Start';$('state').textContent='Ready'};
render();

/* hero text + scroll reveal */
const RM=matchMedia('(prefers-reduced-motion:reduce)').matches;
const h1=$('h1');h1.innerHTML=h1.textContent.split(' ').map((w,i)=>`<span class="w stagger-${i}">${w}</span>`).join(' ');
if('IntersectionObserver' in window){const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{threshold:.12});
 document.querySelectorAll('#schedule,#timers,#about').forEach(el=>{el.classList.add('rv');io.observe(el)})}

/* 3D hero: barbell, orbit rings, particles */
(function(){
 if(!window.THREE)return;
 const cv=$('gl'),box=cv.parentElement;let r;
 try{r=new THREE.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch(e){return}
 r.setPixelRatio(Math.min(devicePixelRatio,2));
 const sc=new THREE.Scene(),cam=new THREE.PerspectiveCamera(40,1,.1,100);cam.position.set(0,1,10.5);
 sc.add(new THREE.AmbientLight(0xffffff,.5));
 const l1=new THREE.PointLight(0xee7b6b,2.4,50);l1.position.set(5,4,6);sc.add(l1);
 const l2=new THREE.PointLight(0x6fa8ff,1.8,50);l2.position.set(-6,-2,4);sc.add(l2);
 const mM=(c,m,ro)=>new THREE.MeshStandardMaterial({color:c,metalness:m,roughness:ro});
 const metal=mM(0xb4bdc8,.9,.25),coral=mM(0xee7b6b,.35,.4),dark=mM(0x2a2f35,.6,.5);
 const g=new THREE.Group();sc.add(g);
 const bar=new THREE.Mesh(new THREE.CylinderGeometry(.08,.08,7.2,24),metal);bar.rotation.z=Math.PI/2;g.add(bar);
 [[1.9,1.5,.3,coral],[2.28,1.2,.24,dark],[2.6,.9,.2,coral]].forEach(([x,rad,th,m])=>[-1,1].forEach(s=>{
  const p=new THREE.Mesh(new THREE.CylinderGeometry(rad,rad,th,56),m);p.rotation.z=Math.PI/2;p.position.x=s*x;g.add(p);
  const rim=new THREE.Mesh(new THREE.TorusGeometry(rad*.97,.035,12,72),metal);rim.rotation.y=Math.PI/2;rim.position.set(s*(x+th/2),0,0);g.add(rim);
 }));
 [-1,1].forEach(s=>{const c=new THREE.Mesh(new THREE.CylinderGeometry(.2,.2,.18,24),dark);c.rotation.z=Math.PI/2;c.position.x=s*3.0;g.add(c)});
 const halo=new THREE.Mesh(new THREE.IcosahedronGeometry(4.4,1),new THREE.MeshBasicMaterial({color:0xee7b6b,wireframe:true,transparent:true,opacity:.12}));sc.add(halo);
 const rings=[[3.9,0xee7b6b,1.1,.2],[4.5,0x6fa8ff,-.8,1.2],[3.3,0xf2c14e,.6,2.1]].map(([rad,col,sp,tilt])=>{
  const m=new THREE.Mesh(new THREE.TorusGeometry(rad,.014,8,160),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.7}));
  const orb=new THREE.Mesh(new THREE.SphereGeometry(.09,16,16),new THREE.MeshBasicMaterial({color:col}));orb.position.x=rad;m.add(orb);
  m.rotation.x=tilt;m.userData={sp};sc.add(m);return m});
 const N=500,pos=new Float32Array(N*3);
 for(let i=0;i<N;i++){const a=Math.random()*6.283,b=Math.acos(2*Math.random()-1),d=3.5+Math.random()*4;pos[i*3]=d*Math.sin(b)*Math.cos(a);pos[i*3+1]=d*Math.cos(b)*.7;pos[i*3+2]=d*Math.sin(b)*Math.sin(a)}
 const pg=new THREE.BufferGeometry();pg.setAttribute('position',new THREE.BufferAttribute(pos,3));
 const pts=new THREE.Points(pg,new THREE.PointsMaterial({color:0xf8b4a8,size:.05,transparent:true,opacity:.8}));sc.add(pts);
 const floor=new THREE.Mesh(new THREE.RingGeometry(1.6,1.75,64),new THREE.MeshBasicMaterial({color:0xee7b6b,transparent:true,opacity:.5,side:THREE.DoubleSide}));
 floor.rotation.x=Math.PI/2;floor.position.y=-2.5;sc.add(floor);
 let mx=0,my=0,vis=true;
 addEventListener('pointermove',e=>{mx=e.clientX/innerWidth*2-1;my=e.clientY/innerHeight*2-1});
 function size(){const w=box.clientWidth,h=box.clientHeight;r.setSize(w,h,false);cam.aspect=w/h;cam.position.z=w/h<1.2?13:10.5;cam.updateProjectionMatrix()}
 new ResizeObserver(size).observe(box);size();
 if('IntersectionObserver' in window)new IntersectionObserver(e=>{vis=e[0].isIntersecting}).observe(box);
 const clk=new THREE.Clock();
 function frame(){
  const t=RM?0:clk.getElapsedTime();
  g.rotation.y=t*.4+mx*.6;g.rotation.x=.28+my*.25;g.rotation.z=Math.sin(t*.8)*.06;
  g.position.y=Math.sin(t*1.6)*.28;
  halo.rotation.y=t*.15;halo.rotation.x=t*.1;
  rings.forEach(m=>{m.rotation.z=t*m.userData.sp});
  pts.rotation.y=t*.05;
  const s=1+Math.sin(t*1.6)*.12;floor.scale.set(s,s,1);floor.material.opacity=.35+Math.sin(t*1.6)*.15;
  l1.position.x=Math.cos(t*.7)*6;l2.position.y=Math.sin(t*.5)*4;
  if(vis)r.render(sc,cam);
  if(!RM && motionOn)motionFrame=requestAnimationFrame(frame);else motionFrame=0;
 }
 frame();
 document.addEventListener('tracker-motion-change',event=>{
  if(event.detail.enabled){if(!motionFrame&&!RM)frame();}
  else{cancelAnimationFrame(motionFrame);motionFrame=0;frame();}
 });
})();
