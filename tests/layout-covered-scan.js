()=>{const out=[];const sel='button,a[href],[role=button],input[type=button],input[type=submit],select,[data-gs-onclick],[data-gs-action],[role=tab]';
const vis=b=>{const r=b.getBoundingClientRect();if(r.width<8||r.height<8)return false;const cs=getComputedStyle(b);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity===0||b.closest('[hidden],#gsBoot,[aria-hidden=true]'))return false;if(!(b.innerText||'').trim()&&!b.querySelector('svg,img')&&b.tagName!=='SELECT'&&b.tagName!=='INPUT')return false;return true};
const clipOut=(b,x,y)=>{for(let p=b.parentElement;p&&p!==document.documentElement;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll|hidden|clip)/.test(s.overflowX+s.overflowY)||s.clipPath!=='none'){const q=p.getBoundingClientRect();if(x<q.left||x>q.right||y<q.top||y>q.bottom)return true}}return false};
const hit=b=>{const r=b.getBoundingClientRect();for(const [fx,fy] of [[.5,.5],[.15,.5],[.85,.5]]){const x=r.left+r.width*fx,y=r.top+r.height*fy;if(x<0||y<0||x>=innerWidth||y>=innerHeight||clipOut(b,x,y))continue;const t=document.elementFromPoint(x,y);if(!t)continue;if(b.contains(t))continue;const lab=b.closest('label');if(lab&&lab.contains(t)&&!t.matches('button,a,input,select'))continue;return t}return null};
const name=t=>t.id?'#'+t.id:t.tagName.toLowerCase()+(typeof t.className==='string'&&t.className?'.'+t.className.trim().split(/\s+/).slice(0,2).join('.'):'');
const fixedAnc=t=>{for(let p=t;p&&p!==document.documentElement;p=p.parentElement){const s=getComputedStyle(p).position;if(s==='fixed'||s==='sticky'&&!p.matches('td,th')/* coluna presa só na horizontal */)return p}return null};
const label=b=>(b.innerText||b.getAttribute('aria-label')||b.title||b.value||'').trim().replace(/\s+/g,' ').slice(0,50);
for(const b of (window.__scope||document).querySelectorAll(sel)){if(!vis(b))continue;
  // texto cortado
  if(b.tagName==='BUTTON'||b.matches('[role=tab],a')){const cs=getComputedStyle(b);if(b.scrollWidth>b.clientWidth+2&&cs.overflowX!=='visible'&&b.clientWidth>0)out.push({kind:'texto cortado',btn:label(b),over:'',where:name(b.closest('[id]')||b)});
    }
  {const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){const re=/\S{4,}/g;let m;while(m=re.exec(n.data)){const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);const rs=[...r.getClientRects()].filter(q=>q.width>0);if(rs.length>1&&Math.abs(rs[0].top-rs[rs.length-1].top)>4){out.push({kind:'palavra partida',btn:label(b),over:m[0],where:name(b.closest('[id]')||b)});break}}}}
  let t=hit(b);if(!t)continue;const f0=fixedAnc(t);if(f0&&!fixedAnc(b)){b.scrollIntoView({block:'center',inline:'nearest'});t=hit(b);if(!t)continue}
  out.push({kind:'tapado',btn:label(b),over:name(t),box:fixedAnc(t)?name(fixedAnc(t)):'',where:name(b.closest('[id]')||b)})}
return out}
