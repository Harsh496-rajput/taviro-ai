import { useEffect, useRef } from "react";

const points=Array.from({length:360},(_,i)=>{const y=1-2*(i+.5)/360;const a=i*2.39996323;const r=Math.sqrt(1-y*y);return [r*Math.cos(a),y,r*Math.sin(a)]});
function orb(c,t,logo,dark){const w=c.clientWidth,h=c.clientHeight;if(!w||!h)return;const dpr=Math.min(devicePixelRatio,1.5);if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)}const g=c.getContext("2d");g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);const cx=w*.52,cy=h*.48,R=Math.min(w*.28,h*.34),ang=t*.38;const glow=g.createRadialGradient(cx,cy,R*.1,cx,cy,R*2.1);glow.addColorStop(0,dark?"rgba(54,157,214,.33)":"rgba(42,154,215,.22)");glow.addColorStop(.5,dark?"rgba(35,117,181,.1)":"rgba(87,171,219,.13)");glow.addColorStop(1,"transparent");g.fillStyle=glow;g.fillRect(0,0,w,h);
const sphere=g.createRadialGradient(cx-R*.38,cy-R*.45,R*.04,cx,cy,R*1.12);
sphere.addColorStop(0,dark?"#276985":"#c7eafa");sphere.addColorStop(.45,dark?"#153b54":"#a8d4ec");sphere.addColorStop(.85,dark?"#0b2037":"#70b3d4");sphere.addColorStop(1,dark?"#10334b":"#4b9dc7");g.save();g.globalAlpha=.72;g.fillStyle=sphere;g.beginPath();g.arc(cx,cy,R,0,Math.PI*2);g.fill();g.lineWidth=1.4;g.strokeStyle=dark?"#65d6ff55":"#348fba77";g.stroke();g.restore();
function project(p){let [x,y,z]=p;let a=x*Math.cos(ang)-z*Math.sin(ang),b=x*Math.sin(ang)+z*Math.cos(ang),yy=y*.94-b*.34,zz=y*.34+b*.94,f=3/(3-zz);return [cx+a*R*f,cy+yy*R*f,zz,f]}
let p=points.map(project).sort((a,b)=>a[2]-b[2]);g.lineWidth=.65;for(let i=0;i<p.length;i++){let q=p[i];if(q[2]<-.15)continue;for(let j=i+1;j<Math.min(i+14,p.length);j++){let v=p[j];if(Math.hypot(q[0]-v[0],q[1]-v[1])<R*.23){g.strokeStyle=dark?"rgba(104,218,255,.10)":"rgba(26,131,183,.17)";g.beginPath();g.moveTo(q[0],q[1]);g.lineTo(v[0],v[1]);g.stroke()}}}
for(let q of p){const alpha=.2+(.5*(q[2]+1)/2);g.fillStyle=dark?"rgba(124,220,255,"+alpha+")":"rgba(22,123,176,"+alpha+")";g.beginPath();g.arc(q[0],q[1],Math.max(.7,q[3]*1.05),0,Math.PI*2);g.fill()}
for(let k=0;k<3;k++){const slope=[-.50,.62,.04][k],rot=[.15,-.45,1.12][k];g.beginPath();for(let i=0;i<=150;i++){let a=i*Math.PI*2/150;let x=Math.cos(a)*R*(1.48+k*.105),y=Math.sin(a)*R*(.39+k*.10);let xx=x*Math.cos(slope)-y*Math.sin(slope),yy=x*Math.sin(slope)+y*Math.cos(slope);if(i===0)g.moveTo(cx+xx,cy+yy);else g.lineTo(cx+xx,cy+yy)}g.strokeStyle=dark?["#73d9ff88","#50a8ef77","#a1ddff33"][k]:["#3b95c888","#166da777","#4084ab55"][k];g.lineWidth=1.1;g.stroke();const a=t*(.55+k*.12)+rot*3;let x=Math.cos(a)*R*(1.48+k*.105),y=Math.sin(a)*R*(.39+k*.10),xx=x*Math.cos(slope)-y*Math.sin(slope),yy=x*Math.sin(slope)+y*Math.cos(slope);g.shadowColor=dark?"#7eeaff":"#2484bd";g.shadowBlur=12;g.fillStyle=dark?"#c7f9ff":"#1d82bb";g.beginPath();g.arc(cx+xx,cy+yy,3,0,Math.PI*2);g.fill();g.shadowBlur=0}
if(logo.complete&&logo.naturalWidth){const s=R*.96;g.save();g.shadowColor=dark?"#00cdff99":"#128cbd55";g.shadowBlur=17;g.drawImage(logo,cx-s/2,cy-s/2,s,s);g.restore()}
const floor=g.createRadialGradient(cx,cy+R*1.7,0,cx,cy+R*1.7,R*1.16);floor.addColorStop(0,dark?"#56cfff22":"#1d83bb20");floor.addColorStop(1,"transparent");g.save();g.translate(cx,cy+R*1.7);g.scale(1,.15);g.translate(-cx,-(cy+R*1.7));g.fillStyle=floor;g.fillRect(cx-R*1.3,cy+R*.4,R*2.6,R*2.6);g.restore()}

export default function TaviroOrb({className=""}) {
 const ref=useRef(null);
 useEffect(()=>{
  const c=ref.current, logo=new Image();logo.src="/taviro-logo.png";
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let raf=0, last=0, start=performance.now();
  const draw=(now)=>{if(now-last>33 && !document.hidden){orb(c,reduced?1:(now-start)/1000,logo,!c.closest(".light"));last=now;}raf=requestAnimationFrame(draw);};
  raf=requestAnimationFrame(draw);
  return ()=>cancelAnimationFrame(raf);
 },[]);
 return <canvas ref={ref} className={`orb ${className}`} aria-hidden="true" />;
}
