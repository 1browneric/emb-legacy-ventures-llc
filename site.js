const nav=document.getElementById('nav');
const onScroll=()=>nav.classList.toggle('on',scrollY>60||document.body.classList.contains('lg'));
addEventListener('scroll',onScroll,{passive:true});onScroll();

const menu=document.getElementById('menu');
menu.addEventListener('click',e=>{if(e.target.closest('a'))menu.open=false;});
menu.addEventListener('toggle',()=>nav.classList.toggle('on',menu.open||scrollY>60));

addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
document.addEventListener('click',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});

const stage=document.getElementById('stage');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let started=false;
if(stage&&innerWidth>700&&!(navigator.connection&&navigator.connection.saveData))new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)&&!started){started=true;o.disconnect();start().catch(()=>{});}},{rootMargin:'500px'}).observe(stage);

async function start(){
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src='assets/three.min.js';s.onload=ok;s.onerror=no;document.head.append(s);});
  const d=await (await fetch('assets/hole.json?v=60')).json();
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const g=bytes(d.g),h=bytes(d.h),wm=d.w?bytes(d.w):null,{nx,ny,cell:c}=d,EX=2.2;
  const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));stage.append(r.domElement);
  const scene=new THREE.Scene();scene.background=new THREE.Color(0x071A28);scene.fog=new THREE.Fog(0x071A28,560,1300);
  const cam=new THREE.PerspectiveCamera(34,1,1,3000);
  const at=(x,y)=>{const i=Math.max(0,Math.min(nx-1,Math.round((x-d.x0)/c))),j=Math.max(0,Math.min(ny-1,Math.round((d.y1-y)/c)));return g[j*nx+i]*d.gs*EX;};
  let lo=255,hi=0;for(const v of g){if(v<lo)lo=v;if(v>hi)hi=v;}
  const pts=[],cols=[],tp=[],tc=[],A=new THREE.Color(0x1F6B3C),B=new THREE.Color(0x63B866),C=new THREE.Color(0xEAF4BE),k=new THREE.Color();
  let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
    const n=j*nx+i,x=d.x0+i*c,z=-(d.y1-j*c),u=(g[n]-lo)/(hi-lo),y=g[n]*d.gs*EX;
    // light the slope so the ground reads as a surface
    const l=g[n]-g[j*nx+Math.max(0,i-1)]+(g[n]-g[Math.max(0,j-1)*nx+i]);
    k.copy(u<.5?A:B).lerp(u<.5?B:C,u<.5?u*2:(u-.5)*1.5).multiplyScalar(Math.max(.55,Math.min(1.9,1.2+l*.2)));
    if(wm&&wm[n])k.setRGB(.30,.56,.78);pts.push(x,y,z);cols.push(k.r,k.g,k.b);
    const t=h[n]*d.hs;if(t>2.5)for(let q=0;q<(c<2?2:4);q++){tp.push(x+(rnd()-.5)*2.4*c/2,y+t*1.25*(.35+.65*Math.sqrt(rnd())),z+(rnd()-.5)*2.4*c/2);const b=.4+rnd()*.42;tc.push(b*.5,b*.95,b*.55);}
  }
  const cloud=(p,co,size,o)=>{const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(p,3));ge.setAttribute('color',new THREE.Float32BufferAttribute(co,3));const m=new THREE.Points(ge,new THREE.PointsMaterial({size,vertexColors:true,transparent:o<1,opacity:o,sizeAttenuation:true}));scene.add(m);};
  cloud(pts,cols,c<2?1.25:1.75,1);cloud(tp,tc,c<2?.95:1.25,.9);
  const V=(p,l=1)=>new THREE.Vector3(p[0],at(p[0],p[1])+l,-p[1]);
  const LP=d.line.map(p=>V(p)),tee=LP[0],pin=LP[LP.length-1],SC=Math.max(.5,Math.min(1,d.len/440));
  const arc=(a,b,f)=>{const m=a.clone().lerp(b,.5);m.y=Math.max(a.y,b.y)+a.distanceTo(b)*f;return new THREE.QuadraticBezierCurve3(a,m,b);};
  const shots=LP.slice(1).map((p,i)=>arc(LP[i],p,LP.length>2?(i?.3:.36):.42)).map(cv=>{const m=new THREE.Mesh(new THREE.TubeGeometry(cv,120,.75,8),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));scene.add(m);return m;});
  const ring=(p,R)=>{const m=new THREE.Mesh(new THREE.RingGeometry(R-1.1,R,64),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,fog:false}));m.rotation.x=-Math.PI/2;m.position.copy(p);m.position.y+=2;scene.add(m);};
  LP.slice(1,-1).forEach(p=>ring(p,14));ring(pin,9);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,20,8),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));pole.position.copy(pin);pole.position.y+=10;scene.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(11,6.5),new THREE.MeshBasicMaterial({color:0xD9A441,side:THREE.DoubleSide,fog:false}));flag.position.copy(pin);flag.position.add(new THREE.Vector3(5.5,17,0));scene.add(flag);
  const mid=tee.clone().lerp(pin,.5);
  let W=0,H=0,t0=null;
  // The shots play once, when the hole is properly in view, and then the scene rests.
  const END=6,draw=now=>{
    if(stage.clientWidth!==W||stage.clientHeight!==H){W=stage.clientWidth;H=stage.clientHeight;r.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();}
    const s=calm?END:t0===null?0:Math.min(END,(now-t0)/1000),wide=innerWidth>1100;
    const turn=1-Math.pow(1-s/END,3),a=.4+turn*.24,R=(wide?500*Math.max(1,1.5/cam.aspect):860/Math.max(1,Math.min(1.5,cam.aspect)))*SC;
    cam.position.set(mid.x+Math.sin(a)*R,mid.y+R*(wide?.43:.44),mid.z+Math.cos(a)*R);
    cam.lookAt(mid.x-(wide?95:0)*SC,mid.y-(wide?25:cam.aspect<1?70:20)*SC,mid.z+(wide?40:20)*SC);
    shots.forEach((m,i)=>{const p=Math.max(0,Math.min(1,(s-.5-i*1.5)/1.4));m.geometry.setDrawRange(0,Math.floor((1-Math.pow(1-p,3))*120)*48);});
    r.render(scene,cam);stage.classList.add('live');
    if(t0!==null&&s<END)requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  addEventListener('resize',()=>requestAnimationFrame(draw));
  if(!calm)new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)){o.disconnect();t0=performance.now();requestAnimationFrame(draw);}},{threshold:.35}).observe(stage);
}


// The yardage book's left page. It opens on the drawn contour map; when the page scrolls into
// view it swaps to Google's 3D satellite view of the same hole. If Google cannot start (no
// graphics acceleration, or the free daily cap set in Google Cloud is used up) the drawn map stays.
const frame=document.getElementById('frame');
if(frame){
  const vsat=document.getElementById('vsat'),vmap=document.getElementById('vmap'),pgf=document.getElementById('pgf');
  const GKEY='AIzaSyDWjTVL8UYdwtB5bgMjRuCVL2aUMnIcpQg';
  const HOLE=[[33.493737,-82.023519],[33.496299,-82.023573],[33.497083,-82.025555]];
  const NOTE={map:'Arcs: yards to the green. Contours: every 5 feet.',sat:'Google satellite view with the line of play. Drag to look around.'};
  let gmap=null,gstate='idle';
  const show=v=>{const sat=v==='sat'&&gmap;frame.classList.toggle('sat',!!sat);if(gmap)gmap.style.display=sat?'':'none';vsat.setAttribute('aria-pressed',sat?'true':'false');vmap.setAttribute('aria-pressed',sat?'false':'true');if(pgf)pgf.textContent=NOTE[sat?'sat':'map'];};
  const fail=()=>{gstate='failed';gmap?.remove();gmap=null;vsat.disabled=true;vsat.title='Satellite view is not available on this device right now';show('map');const n=document.getElementById('pgf');if(n&&!n.dataset.f){n.dataset.f=1;n.textContent='Satellite view is unavailable right now. '+n.textContent;}};
  const load=async()=>{
    if(gstate!=='idle')return;gstate='loading';
    try{
      window.gm_authFailure=fail;
      await new Promise((ok,no)=>{window.__gm=ok;const s=document.createElement('script');s.src='https://maps.googleapis.com/maps/api/js?key='+GKEY+'&v=beta&loading=async&callback=__gm';s.onerror=no;document.head.append(s);setTimeout(no,15000);});
      if(gstate==='failed')return;
      const {Map3DElement,Polyline3DElement}=await google.maps.importLibrary('maps3d');
      if(gstate==='failed')return;
      gmap=new Map3DElement({center:{lat:33.49555,lng:-82.02445,altitude:58},heading:333,tilt:28,range:860,mode:'SATELLITE',defaultUIHidden:true});
      gmap.addEventListener('gmp-error',fail);
      frame.append(gmap);gstate='ready';show('sat');
      try{
        const pts=HOLE.map(([lat,lng])=>({lat,lng,altitude:0}));
        const line=new Polyline3DElement({strokeColor:'#ffffff',strokeWidth:6,altitudeMode:'CLAMP_TO_GROUND',drawsOccludedSegments:true});
        if('path' in line)line.path=pts;else line.coordinates=pts;
        gmap.append(line);
      }catch(e){}
    }catch(e){fail();}
  };
  vsat.addEventListener('click',()=>{if(gstate==='idle')load();else if(gstate!=='failed')show('sat');});
  vmap.addEventListener('click',()=>show('map'));
  new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)){o.disconnect();load();}},{threshold:.4}).observe(frame);
}

// Content arrives as it scrolls into view. The classes are added here, so without scripts everything is simply visible.
if(!calm&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{threshold:.12,rootMargin:'0px 0px -6% 0px'});
  const groups=['main section:not(.hero) h2','main section:not(.hero) .eyebrow','.lead','.tile','.closer>*','.rows>div','.hub .phone','.duo h3','.duo p','.duo .btn','.d1 .phone','.d2 img','.report>div>*','.report img','.company p','.paper .cap','.ventures .btn','.contact .acts,.contact .btn'];
  document.querySelectorAll(groups.join(',')).forEach(el=>{if(el.closest('.book')||el.classList.contains('rv'))return;const sib=[...el.parentElement.children].filter(x=>x.tagName===el.tagName);el.style.setProperty('--d',Math.min(sib.indexOf(el),4)*.09+'s');el.classList.add('rv');io.observe(el);});
  const bk=document.querySelector('.book');if(bk)io.observe(bk);
}else{document.querySelector('.book')?.classList.add('in');}

// The route through the services section draws itself as the page scrolls, like a line of play, and each stop appears as the line reaches it.
const route=document.getElementById('route');
if(route&&!calm&&matchMedia('(min-width:1101px)').matches){
  const stops=[...route.querySelectorAll('.stop')],mks=[...route.querySelectorAll('.mk')],at=[.02,.3,.5],rp=document.getElementById('rpath');stops.forEach(s=>s.classList.add('wait'));mks.forEach(s=>s.classList.add('wait'));
  let tick=false;const upd=()=>{tick=false;const r=route.getBoundingClientRect(),vh=innerHeight;const p=Math.max(0,Math.min(1,(vh*.85-r.top)/(r.height*.75)));rp.style.strokeDashoffset=1-p;stops.forEach((s,i)=>{if(p>=at[i]){s.classList.remove('wait');mks[i]&&mks[i].classList.remove('wait');}});};
  addEventListener('scroll',()=>{if(!tick){tick=true;requestAnimationFrame(upd);}},{passive:true});addEventListener('resize',upd);upd();
}

// Count-up (web kit: anime.js): the hole's yardage counts up once when the terrain comes into view.
if(window.anime&&!calm){document.querySelectorAll('.facts dd').forEach(el=>{const n=+el.textContent;if(!(n>99))return;const o={v:0};new IntersectionObserver((e,ob)=>{if(e.some(x=>x.isIntersecting)){ob.disconnect();anime.animate(o,{v:n,duration:1400,ease:'outExpo',onUpdate:()=>{el.textContent=Math.round(o.v);},onComplete:()=>{el.textContent=n;}});}},{threshold:.6}).observe(el);});}

// Inquiry form: buttons across the page pick the topic, and the form posts to our response sheet.
document.addEventListener('click',e=>{const a=e.target.closest('a[data-t]'),f=document.getElementById('ask');if(!a||!f)return;f.t.value=a.dataset.t;setTimeout(()=>f.n.focus({preventScroll:true}),600);});
{const f=document.getElementById('ask');if(f){const ok=f.querySelector('.ok');f.addEventListener('submit',async e=>{e.preventDefault();if(f.w.value)return;
  const n=f.n.value.trim(),em=f.e.value.trim(),m=f.m.value.trim();
  if(!n||!m||!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){ok.textContent='Add your name, a working email and a short message.';return;}
  const b=new URLSearchParams({'entry.2034738348':n,'entry.322222026':em,'entry.2009003544':f.t.value,'entry.618394898':m}),btn=f.querySelector('button');btn.disabled=true;ok.textContent='Sending.';
  try{await fetch('https://docs.google.com/forms/d/e/1FAIpQLSeEwhAOwsZ45aPIjoEzpEpJca7LZG2989fWSdQ-b0H7S3xR8Q/formResponse',{method:'POST',mode:'no-cors',body:b});f.reset();ok.textContent='Sent. We will reply by email.';}
  catch(x){ok.textContent='That did not send. Try again in a moment.';}
  btn.disabled=false;});}}
