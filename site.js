const nav=document.getElementById('nav');
const onScroll=()=>nav.classList.toggle('on',scrollY>60);
addEventListener('scroll',onScroll,{passive:true});onScroll();

const menu=document.getElementById('menu');
menu.addEventListener('click',e=>{if(e.target.closest('a'))menu.open=false;});
menu.addEventListener('toggle',()=>nav.classList.toggle('on',menu.open||scrollY>60));

addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){menu.open=false;menu.querySelector('summary').focus();}});
document.addEventListener('click',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});

const stage=document.getElementById('stage');
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
let started=false;
new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)&&!started){started=true;o.disconnect();start().catch(()=>{});}},{rootMargin:'500px'}).observe(stage);

async function start(){
  await new Promise((ok,no)=>{const s=document.createElement('script');s.src='assets/three.min.js';s.onload=ok;s.onerror=no;document.head.append(s);});
  const d=await (await fetch('assets/hole.json')).json();
  const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
  const g=bytes(d.g),h=bytes(d.h),{nx,ny,cell:c}=d,EX=2.2;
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
    pts.push(x,y,z);cols.push(k.r,k.g,k.b);
    const t=h[n]*d.hs;if(t>2.5)for(let q=0;q<4;q++){tp.push(x+(rnd()-.5)*2.4,y+t*1.25*(.35+.65*Math.sqrt(rnd())),z+(rnd()-.5)*2.4);const b=.4+rnd()*.42;tc.push(b*.5,b*.95,b*.55);}
  }
  const cloud=(p,co,size,o)=>{const ge=new THREE.BufferGeometry();ge.setAttribute('position',new THREE.Float32BufferAttribute(p,3));ge.setAttribute('color',new THREE.Float32BufferAttribute(co,3));const m=new THREE.Points(ge,new THREE.PointsMaterial({size,vertexColors:true,transparent:o<1,opacity:o,sizeAttenuation:true}));scene.add(m);};
  cloud(pts,cols,1.75,1);cloud(tp,tc,1.25,.9);
  const V=(p,l=1)=>new THREE.Vector3(p[0],at(p[0],p[1])+l,-p[1]);
  const [tee,land,pin]=d.line.map(p=>V(p));
  const arc=(a,b,f)=>{const m=a.clone().lerp(b,.5);m.y=Math.max(a.y,b.y)+a.distanceTo(b)*f;return new THREE.QuadraticBezierCurve3(a,m,b);};
  const shots=[arc(tee,land,.36),arc(land,pin,.32)].map(cv=>{const m=new THREE.Mesh(new THREE.TubeGeometry(cv,120,.75,8),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));scene.add(m);return m;});
  const ring=(p,R)=>{const m=new THREE.Mesh(new THREE.RingGeometry(R-1.1,R,64),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide,fog:false}));m.rotation.x=-Math.PI/2;m.position.copy(p);m.position.y+=2;scene.add(m);};
  ring(land,14);ring(pin,9);
  const pole=new THREE.Mesh(new THREE.CylinderGeometry(.45,.45,20,8),new THREE.MeshBasicMaterial({color:0xffffff,fog:false}));pole.position.copy(pin);pole.position.y+=10;scene.add(pole);
  const flag=new THREE.Mesh(new THREE.PlaneGeometry(11,6.5),new THREE.MeshBasicMaterial({color:0xF2C14E,side:THREE.DoubleSide,fog:false}));flag.position.copy(pin);flag.position.add(new THREE.Vector3(5.5,17,0));scene.add(flag);
  const mid=tee.clone().lerp(pin,.5);
  let W=0,H=0,t0=null;
  // The shots play once, when the hole is properly in view, and then the scene rests.
  const END=6,draw=now=>{
    if(stage.clientWidth!==W||stage.clientHeight!==H){W=stage.clientWidth;H=stage.clientHeight;r.setSize(W,H,false);cam.aspect=W/H;cam.updateProjectionMatrix();}
    const s=calm?END:t0===null?0:Math.min(END,(now-t0)/1000),wide=innerWidth>1100;
    const turn=1-Math.pow(1-s/END,3),a=.4+turn*.24,R=wide?500*Math.max(1,1.5/cam.aspect):860/Math.max(1,Math.min(1.5,cam.aspect));
    cam.position.set(mid.x+Math.sin(a)*R,mid.y+R*(wide?.43:.44),mid.z+Math.cos(a)*R);
    cam.lookAt(mid.x-(wide?95:0),mid.y-(wide?25:cam.aspect<1?70:20),mid.z+(wide?40:20));
    shots.forEach((m,i)=>{const p=Math.max(0,Math.min(1,(s-.5-i*1.5)/1.4));m.geometry.setDrawRange(0,Math.floor((1-Math.pow(1-p,3))*120)*48);});
    r.render(scene,cam);stage.classList.add('live');
    if(t0!==null&&s<END)requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
  addEventListener('resize',()=>requestAnimationFrame(draw));
  if(!calm)new IntersectionObserver((e,o)=>{if(e.some(x=>x.isIntersecting)){o.disconnect();t0=performance.now();requestAnimationFrame(draw);}},{threshold:.35}).observe(stage);
}

// Google's photorealistic 3D view of the same hole. It loads only on request, so page views
// that never ask for it do not count against the daily cap set in Google Cloud.
const gbox=document.getElementById('gbox'),gbtn=document.getElementById('gbtn'),gmsg=document.getElementById('gmsg');
const GKEY='AIzaSyDWjTVL8UYdwtB5bgMjRuCVL2aUMnIcpQg';
const HOLE=[[39.2508575,-94.4796427],[39.2485156,-94.4783652],[39.2463498,-94.4776001]];
const gfail=e=>{const dbg=location.search.includes('debug')?' ['+(e&&(e.message||e.type||e))+']':'';setTimeout(()=>{if(dbg)gmsg.textContent+=dbg;});gbox.classList.remove('on');gbox.querySelector('gmp-map-3d')?.remove();gbtn.style.display='none';gmsg.textContent='The Google 3D view could not start here. It needs a browser with graphics acceleration on, and it runs on a free daily allowance.';};
gbtn.addEventListener('click',async()=>{
  gbtn.disabled=true;gbtn.textContent='Loading';
  try{
    window.gm_authFailure=()=>gfail(new Error('auth'));
    await new Promise((ok,no)=>{window.__gm=ok;const s=document.createElement('script');s.src='https://maps.googleapis.com/maps/api/js?key='+GKEY+'&v=beta&loading=async&callback=__gm';s.onerror=()=>no(new Error('script blocked'));document.head.append(s);setTimeout(()=>no(new Error('timeout')),15000);});
    const {Map3DElement,Polyline3DElement}=await google.maps.importLibrary('maps3d');
    const map=new Map3DElement({center:{lat:39.2484,lng:-94.4786,altitude:270},heading:161,tilt:66,range:820,mode:'SATELLITE'});
    map.addEventListener('gmp-error',gfail);
    gbox.append(map);gbox.classList.add('on');
    try{
      const pts=HOLE.map(([lat,lng])=>({lat,lng,altitude:0}));
      const line=new Polyline3DElement({strokeColor:'#ffffff',strokeWidth:7,altitudeMode:'CLAMP_TO_GROUND',drawsOccludedSegments:true});
      if('path' in line)line.path=pts;else line.coordinates=pts;
      map.append(line);
    }catch(e){}
  }catch(e){gfail();}
});
