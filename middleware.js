/* Site público no seu próprio domínio (gruposaude.website). Corre só em «/» e «/robots.txt», os dois endereços onde
   existe um ficheiro do programa com o mesmo nome (index.html e robots.txt) e que, por isso, as regras do vercel.json
   não conseguem desviar. Os outros endereços do site são desviados no vercel.json. No domínio do programa não muda nada. */
const SITE_HOSTS=new Set(['gruposaude.website']);
export const config={matcher:['/','/robots.txt']};
export function siteTarget(host,url){const h=String(host||'').split(':')[0].trim().toLowerCase();if(!SITE_HOSTS.has(h))return null;
 const u=new URL(url),t=new URL('/api/v4-extensions',u);t.searchParams.set('resource','site-page');t.searchParams.set('path',u.pathname);return t}
export default function middleware(request){const t=siteTarget(request.headers.get('host'),request.url);
 return new Response(null,{headers:t?{'x-middleware-rewrite':String(t)}:{'x-middleware-next':'1'}})}
