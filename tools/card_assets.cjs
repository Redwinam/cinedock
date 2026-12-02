// Rebuild all 152 cards from the original marks and wordmarks in artwork/.
// No font substitution: every in-card wordmark comes from source artwork.
const fs = require('node:fs/promises');
const path = require('node:path');
const sharp = require('sharp');
const root = path.resolve(__dirname, '..');
const sources = path.join(root, 'artwork/color-sources');
const hdmiSources = path.join(root, 'artwork/hdmi-sources');
const out = path.join(root, 'app/src/main/res/drawable-nodpi');
const svgOut = path.join(root, 'artwork/brand-layouts');
const version = require(path.join(root, 'package.json')).version;
const ink = '#252A34', white = '#FFFFFF';
const svg = (body, w, h, view = `0 0 ${w} ${h}`) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${view}">${body}</svg>`;
const fit = (a, w, h) => { const s = Math.min(w/a.width,h/a.height); return [a.width*s,a.height*s]; };
const image = (a,[x,y,w,h]) => `<image x="${x}" y="${y}" width="${w}" height="${h}" href="data:image/png;base64,${a.data}"/>`;
// Layouts are drawn in 640×360 / 512×512 units; PNGs are exported at 400×225 / 320×320, close to
// Projectivy's M and S cards. Shrinking a card by 2× or more makes the launcher sample every other
// pixel, which turns long shallow edges (the PlayStation symbol most of all) into stair steps.
const size = style => style==='d' ? [512,512] : [640,360];
const output = style => style==='d' ? [320,320] : [400,225];

// a = mark left / wordmark right, each fitted to its box on the card's midline.
//     Compact wordmarks (two characters or a short Latin word) get a taller box.
// b = mark above / wordmark below in two fixed-height rows, so every card stacks alike.
// c, d = the mark alone, centred.
// e, f = a, b over a soft glow (see backdrop()); g, h add the mark itself as a faint watermark. They keep
//     the layout, balance and hand tweaks of their plain twin, so only the background changes.
// scale.<style>.icon / .word resize an entry's element against these boxes. In b it also evens out
//     scripts: lowercase Latin with ascenders and descenders reads small, bold capitals read large
//     next to Chinese glyphs of the same height.
// Text cards are also nudged toward visual balance (see balance()).
// tweak: hand adjustments in px per style, applied after balancing — icon / word move one element
//     down, wordX moves the wordmark right, group moves both down, x moves both right (negative
//     values go up / left).
const forms = {e:'a', f:'b', g:'a', h:'b'};
const form = style => forms[style] ?? style;
const layout = {
  a: {icon:[140,140], word:[340,84], compact:[240,104], gap:30},
  b: {icon:140, iconMaxWidth:176, word:58, wordMaxWidth:420, gap:30},
};

// Resource names carry the version that last changed the image (a_iqiyi_tv_v1_2_0), so launchers
// that cache artwork by resource name show the new picture once it is picked again.
const revision = 'v' + version.replaceAll('.', '_');
const references = ['app/src/main/res/xml/catalog.xml','app/src/main/res/xml/drawable.xml','app/src/main/res/xml/appfilter.xml',
  'app/src/main/assets/drawable.xml','app/src/main/assets/appfilter.xml','app/src/main/res/values/icon_pack.xml','artwork/catalog.json'];

// Ink bounds plus the vertical centroid (cy, 0–1 within the bounds) used for optical centring.
function measure(data, info, threshold) {
  let x0=info.width,y0=info.height,x1=-1,y1=-1,mass=0,sum=0;
  for(let y=0;y<info.height;y++) for(let x=0;x<info.width;x++) {
    const a=data[(y*info.width+x)*4+3];
    if(a>threshold) { x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y); }
    mass+=a; sum+=a*y;
  }
  if(x1<0) throw Error('Empty source asset');
  return {x0,y0,width:x1-x0+1,height:y1-y0+1,cy:(sum/mass-y0+0.5)/(y1-y0+1)};
}
// Optical centring: pixels to lift an element so its ink centroid, not its box, sits on the slot's centre.
const lift = (a, h) => Math.round((a.cy-0.5)*h);

const hsl = ([r,g,b]) => { const max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/510;
  if(!d) return [0,0,l];
  const h=max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4;
  return [h*60,d/255/(1-Math.abs(2*l-1)),l]; };
// The main colours of a mark, heaviest first: saturated, mid-light pixels binned by 15° of hue; a bin
// counts with at least 6% of them, 40° or more away from a heavier one.
async function palette(a) {
  const {data,info}=await sharp(Buffer.from(a.data,'base64')).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const bins=Array.from({length:24},()=>({n:0,sum:[0,0,0]}));
  for(let i=0;i<info.width*info.height*4;i+=4) {
    const c=[data[i],data[i+1],data[i+2]],[h,s,l]=hsl(c);
    if(data[i+3]<200||s<0.35||l<0.2||l>0.85) continue;
    const bin=bins[Math.floor(h/15)%24]; bin.n++; c.forEach((v,k)=>bin.sum[k]+=v);
  }
  const total=bins.reduce((t,b)=>t+b.n,0),picked=[];
  for(const bin of bins.sort((x,y)=>y.n-x.n)) {
    if(!bin.n||bin.n<total*0.06) break;
    const c=bin.sum.map(v=>v/bin.n),h=hsl(c)[0];
    if(picked.every(p=>Math.min(Math.abs(p.h-h),360-Math.abs(p.h-h))>40))
      picked.push({h,color:'#'+c.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('').toUpperCase()});
  }
  if(!picked.length) throw Error('Mark has no colour to glow with');
  return picked.map(p=>p.color);
}

async function asset(file, {crop, color, crisp} = {}) {
  let input = typeof file === 'string' ? path.join(sources,file) : file;
  let p = sharp(input);
  if (crop) p = p.extract({left:crop[0],top:crop[1],width:crop[2],height:crop[3]});
  const {data,info} = await p.ensureAlpha().raw().toBuffer({resolveWithObject:true});
  if (color) {
    const rgb = [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    for(let i=0;i<data.length;i+=4) data.set(rgb,i);
  }
  const {x0,y0,width,height,cy} = measure(data,info,3);
  const png=await sharp(data,{raw:info}).extract({left:x0,top:y0,width,height}).png().toBuffer();
  return crisp ? sharpen(png,crisp,color) : {width,height,cy,data:png.toString('base64')};
}
// Small single-colour wordmarks: upsample the coverage mask and tighten its soft edge,
// so the enlarged glyphs stay crisp without redrawing them.
async function sharpen(png, scale, color) {
  const {width,height}=await sharp(png).metadata();
  const {data,info}=await sharp(png).extractChannel(3).resize(width*scale,height*scale,{kernel:'lanczos3'}).raw().toBuffer({resolveWithObject:true});
  const pixels=Buffer.alloc(info.width*info.height*4);
  for(let i=0;i<info.width*info.height;i++) {
    const t=Math.max(0,Math.min(1,(data[i]/255-0.3)/0.4));
    pixels[i*4+3]=Math.round(t*t*(3-2*t)*255);
  }
  return asset(await sharp(pixels,{raw:{width:info.width,height:info.height,channels:4}}).png().toBuffer(),{color});
}
async function vector(body, view) {
  const png=await sharp(Buffer.from(svg(body,view[2],view[3],view.join(' ')))).resize({width:1200}).png().toBuffer();
  return asset(png);
}

// HDMI artwork stays vector: white geometry placed into tight viewBoxes.
const white_g = body => `<g fill="${white}">${body}</g>`;
async function tight(component) {
  const v=component.view;
  const {data,info}=await sharp(Buffer.from(svg(white_g(component.body),v[2],v[3],v.join(' '))),{density:288}).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  const ink=measure(data,info,0),{x0,y0,width,height,cy}=ink;
  const sx=v[2]/info.width,sy=v[3]/info.height,view=[v[0]+x0*sx,v[1]+y0*sy,width*sx,height*sy];
  return {...component,view,width:view[2],height:view[3],cy,core:trademark(data,info,ink)};
}
// A trailing ™ or ® (short pieces set apart by gaps; ™ is two, T and M) hangs outside the wordmark:
// centring uses only the core, the fraction of the width before the mark.
function trademark(data, {width:w,height:h}, {x0,width,height}) {
  const column=x=>{ let top=-1,bottom=-1; for(let y=0;y<h;y++) if(data[(y*w+x)*4+3]>0) { if(top<0) top=y; bottom=y; } return [top,bottom]; };
  let x=x0+width-1,core=1;
  while(x>=x0) {
    let top=h,bottom=-1;
    for(;x>=x0;x--) { const [t,b]=column(x); if(t<0) break; top=Math.min(top,t); bottom=Math.max(bottom,b); }
    // Stop at the first full-height piece, or if the "mark" grows too wide to be one.
    if(x<x0||bottom-top+1>=0.35*height||x0+width-1-x>=0.1*width) break;
    while(x>=x0&&column(x)[0]<0) x--;
    core=(x-x0+1)/width;
  }
  return core;
}
const place = (c,[x,y,w,h]) => `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${c.view.join(' ')}" overflow="hidden">${white_g(c.body)}</svg>`;
// Keep's own badge from its official lockup: the K knocked out of a white rounded square
// (corner radius 16% of the side, K 55% of its height), so the mark no longer echoes the "k" of keep.
async function keepBadge(knockout) {
  const glyph=(await fs.readFile(path.join(sources,'keep-k.svg'),'utf8')).match(/<path\b[^>]*\/>/)[0].replace(/ fill="[^"]*"/,'');
  const k=await tight({view:[-100,-100,1400,1400],body:glyph}),kh=550,kw=kh*k.width/k.height;
  return vector(`<rect width="1000" height="1000" rx="160" fill="${white}"/><svg x="${(1000-kw)/2}" y="${(1000-kh)/2}" width="${kw}" height="${kh}" viewBox="${k.view.join(' ')}"><g fill="${knockout}">${k.body}</g></svg>`,[0,0,1000,1000]);
}
const simpleIcon = async slug => (await fs.readFile(path.join(hdmiSources,slug+'.svg'),'utf8')).match(/<path\b[^>]*\/>/g).join('');


module.exports = {fs, path, sharp, root, sources, hdmiSources, out, svgOut, version, ink, white, svg, fit, image, size, output, form, layout, revision, references, lift, palette, asset, vector, tight, place, keepBadge, simpleIcon};
