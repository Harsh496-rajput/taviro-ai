import { useEffect, useRef, useState } from "react";
const PALETTES = {
  ocean:["#081b33","#236dc4","#8cefff"], sunset:["#321b39","#c45b55","#ffd2a5"], forest:["#0e2828","#27725a","#a9ead4"], graphite:["#121721","#536273","#e3edf9"]
};
function wrap(ctx,text,width,maxLines){
 const words=text.trim().split(/\s+/).filter(Boolean), lines=[]; let line="";
 for(const word of words){const next=line?line+" "+word:word;if(ctx.measureText(next).width>width&&line){lines.push(line);line=word}else line=next;if(lines.length>=maxLines)break}
 if(line&&lines.length<maxLines)lines.push(line);
 return lines;
}
export default function DesignStudio(){
 const [title,setTitle]=useState("Think beyond.");
 const [description,setDescription]=useState("Turn an idea into something extraordinary.");
 const [palette,setPalette]=useState("ocean");
 const [format,setFormat]=useState("square");
 const canvas=useRef(null);
 useEffect(()=>{
  const c=canvas.current;if(!c)return;c.width=1080;c.height=format==="portrait"?1350:1080;
  const g=c.getContext("2d"),w=c.width,h=c.height,[base,mid,accent]=PALETTES[palette];
  const bg=g.createLinearGradient(0,0,w,h);bg.addColorStop(0,base);bg.addColorStop(1,mid);g.fillStyle=bg;g.fillRect(0,0,w,h);
  const glow=g.createRadialGradient(w*.72,h*.22,20,w*.72,h*.22,w*.62);glow.addColorStop(0,accent+"8c");glow.addColorStop(1,base+"00");g.fillStyle=glow;g.fillRect(0,0,w,h);
  g.strokeStyle=accent+"50";g.lineWidth=2;for(let i=0;i<9;i++){g.beginPath();g.ellipse(w*.78,h*.28,130+i*38,55+i*18,-.58,0,Math.PI*2);g.stroke()}
  g.fillStyle=accent;g.font="600 22px system-ui";g.fillText("TAVIRO / DESIGN STUDIO",75,90);
  g.fillStyle="#ffffff";g.font="bold 92px system-ui";const lines=wrap(g,title,w-150,4);let y=h*.59-lines.length*43;for(const line of lines){g.fillText(line,75,y,w-150);y+=98}
  g.font="32px system-ui";g.fillStyle=accent;for(const line of wrap(g,description,w-150,4)){g.fillText(line,75,y+24,w-150);y+=44}
  g.strokeStyle=accent+"95";g.beginPath();g.moveTo(75,h-105);g.lineTo(w-75,h-105);g.stroke();g.font="20px system-ui";g.fillText("CREATE WITHOUT LIMITS",75,h-60);
 },[title,description,palette,format]);
 function download(){canvas.current?.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="taviro-design.png";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)},"image/png")}
 return <section className="screen active"><div className="section-head"><div className="eyebrow"><i/> FREE · OFFLINE · NO API</div><h1>Design <em>studio.</em></h1><p>Make a custom poster with beautiful color and 3D-inspired patterns. This local tool is not a generative AI image model.</p></div><div className="studio-grid"><div className="studio-fields glass"><label>Poster headline<input maxLength={100} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Subtitle<textarea maxLength={150} rows={3} value={description} onChange={e=>setDescription(e.target.value)}/></label><label>Color palette<select value={palette} onChange={e=>setPalette(e.target.value)}>{Object.keys(PALETTES).map(p=><option key={p} value={p}>{p[0].toUpperCase()+p.slice(1)}</option>)}</select></label><label>Format<select value={format} onChange={e=>setFormat(e.target.value)}><option value="square">Square · 1080 × 1080</option><option value="portrait">Portrait · 1080 × 1350</option></select></label><button className="primary" onClick={download}>↓ Download PNG</button><p>No network requests or AI credits required.</p></div><canvas ref={canvas} className="poster" aria-label="Your live poster preview"/></div></section>
}
