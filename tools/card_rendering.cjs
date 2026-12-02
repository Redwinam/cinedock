// Card composition and raster output.
const {fs, path, sharp, root, sources, hdmiSources, out, svgOut, version, ink, white, svg, fit, image, size, output, form, layout, revision, references, lift, palette, asset, vector, tight, place, keepBadge, simpleIcon} = require('./card_assets.cjs');

function background(fill) {
  if (typeof fill === 'string') return `<rect width="100%" height="100%" fill="${fill}"/>`;
  // Radial brand gradient from the top-left corner; r reaches the far corner, so the
  // square launcher icon's colour field stretches over the whole card.
  const stops=fill.map(([offset,color])=>`<stop offset="${offset}" stop-color="${color}"/>`).join('');
  return `<defs><radialGradient id="bg" cx="0" cy="0" r="1.4142">${stops}</radialGradient></defs><rect width="100%" height="100%" fill="url(#bg)"/>`;
}
// Backdrop of the E–H cards. Two soft corner lights: on white cards the mark's two main colours from the
// top right and bottom left, on colour cards a lit top left and a shaded bottom right. G and H also set
// the card's own mark, enlarged and tilted, as a faint watermark bleeding off the lower right, in one flat
// tint (the brand colour on white, white on colour). Everything fades out before the mark and wordmark.
const light = (id, [cx,cy,r], color, opacity) => `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${cx}" cy="${cy}" r="${r}">`+
  `<stop offset="0" stop-color="${color}" stop-opacity="${opacity}"/><stop offset="0.55" stop-color="${color}" stop-opacity="${opacity*0.45}"/>`+
  `<stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient><rect width="100%" height="100%" fill="url(#${id})"/>`;
function backdrop(style, [w,h], fill, mark, draw, colors) {
  if(form(style)===style) return '';
  const watermark='gh'.includes(style),k=watermark?0.9:1,onWhite=fill===white;
  const lights=onWhite ? light('glowA',[w*0.96,-h*0.12,h*1.05],colors[0],0.24*k)+light('glowB',[w*0.02,h*1.12,h*0.95],colors[1]??colors[0],0.18*k)
    : light('glowA',[w*0.08,-h*0.2,h*1.2],white,0.2*k)+light('glowB',[w*0.98,h*1.2,h*1.1],'#000000',0.22*k);
  if(!watermark) return lights;
  const [mw,mh]=fit(mark,h*1.25,h*1.25);
  return lights+`<filter id="tint" x="0" y="0" width="100%" height="100%"><feFlood flood-color="${onWhite?colors[0]:white}"/><feComposite in2="SourceAlpha" operator="in"/></filter>`+
    `<g opacity="${onWhite?0.08:0.09}" transform="translate(${w*0.88} ${h*0.7}) rotate(-14)"><g filter="url(#tint)">${draw([-mw/2,-mh/2,mw,mh])}</g></g>`;
}
const css = fill => typeof fill === 'string' ? fill : `radial-gradient(at top left, ${fill.map(([o,c])=>`${c} ${Math.round(o*100)}%`).join(', ')})`;
// Sampled from the current 奇异果TV launcher icon: bright green, then teal and blue, purple in the far corner.
const kiwiGradient=[[0,'#32EC82'],[0.12,'#2CEA7E'],[0.29,'#18E46C'],[0.42,'#05D862'],[0.55,'#07C970'],[0.62,'#14B686'],
  [0.69,'#2FA29B'],[0.75,'#4C88B9'],[0.8,'#7374CF'],[0.875,'#A25CE5'],[0.92,'#C64AE7'],[1,'#D343E6']];

// Boxes [x, y, w, h] for a mark and its wordmark; a trailing ™ / ® is left out of the centring.
const core = a => a.core ?? 1;
function sideBySide([w,h], icon, [iw,ih], word, [ww,wh], gap) {
  const left=(w-iw-gap-ww*core(word))/2;
  return [[left,(h-ih)/2-lift(icon,ih),iw,ih],[left+iw+gap,(h-wh)/2-lift(word,wh),ww,wh]];
}
function stacked([w,h], icon, word, wordScale=1, iconScale=1) {
  const l=layout.b,[iw,ih]=fit(icon,l.iconMaxWidth*iconScale,l.icon*iconScale),[ww,wh]=fit(word,l.wordMaxWidth,l.word*wordScale),top=(h-l.icon-l.gap-l.word)/2;
  return [[(w-iw)/2,top+(l.icon-ih)/2-lift(icon,ih),iw,ih],[(w-ww*core(word))/2,top+l.icon+l.gap+(l.word-wh)/2-lift(word,wh),ww,wh]];
}
const centred = ([w,h], a, [aw,ah]) => [(w-aw*core(a))/2,(h-ah)/2-lift(a,ah),aw,ah];
const move = ([x,y,w,h], [dx,dy]) => [x+dx,y+dy,w,h];

function appCard(app, style, [dx,dy]=[0,0], tweak={}) {
  const plain=form(style),card=size(style),x=dx+(tweak.x??0);
  const body=background(app.background)+backdrop(style,card,app.background,app.icon,box=>image(app.icon,box),app.colors);
  const {icon:si=1,word:sw=1}=app.scale?.[plain]??{};
  const pair=([icon,word])=>body+image(app.icon,move(icon,[x,dy+(tweak.icon??0)]))+image(app.word,move(word,[x+(tweak.wordX??0),dy+(tweak.word??0)]));
  if(plain==='a') {
    const l=layout.a,[bw,bh]=app.compact?l.compact:l.word;
    return pair(sideBySide(card,app.icon,fit(app.icon,l.icon[0]*si,l.icon[1]*si),app.word,fit(app.word,bw*sw,bh*sw),app.gap??l.gap));
  }
  if(plain==='b') return pair(stacked(card,app.icon,app.word,sw,si));
  const box=(style==='d'?256:192)*si;
  return body+image(app.icon,centred(card,app.icon,fit(app.icon,box,box)));
}

async function hdmiCard(device, style, words, [dx,dy]=[0,0], tweak={}) {
  const plain=form(style),card=size(style),[w,h]=card,geometry=await simpleIcon(device.slug);
  let body=background(device.background);
  if(style==='c'||style==='d') {
    // Simple Icons 24×24 grid, scaled as a whole so each mark keeps its padding.
    const s=device.iconSize*h/360;
    return body+`<g fill="${white}" transform="translate(${(w-s)/2} ${(h-s)/2}) scale(${s/24})">${geometry}</g>`;
  }
  // Side by side, PS5 and Steam use the symbol from their official lockups; elsewhere the Simple Icons mark.
  const icon=await tight(plain==='a'&&device.mark?words[device.mark]:{view:[0,0,24,24],body:geometry}),word=await tight(words[device.word]);
  body+=backdrop(style,card,device.background,icon,box=>place(icon,box));
  const x=dx+(tweak.x??0),pair=([iconBox,wordBox])=>body+place(icon,move(iconBox,[x,dy+(tweak.icon??0)]))+place(word,move(wordBox,[x+(tweak.wordX??0),dy+(tweak.word??0)]));
  // Marks with a firm outline (the Xbox and Steam circles, the PlayStation symbol) are judged by that
  // outline; their cut-outs and wide base would otherwise pull the ink centroid down and lift them.
  if(device.outline) icon.cy=0.5;
  if(plain==='b') return pair(stacked(card,icon,word,device.scale?.b?.word,device.scale?.b?.icon));
  // PS5 and Steam keep their lockups' symbol size and spacing with a resized wordmark; the round Xbox
  // mark and its slanted X read tighter than the box gap, so Xbox gets a little more air.
  const ih=device.iconHeight,ww=device.wordWidth;
  return pair(sideBySide(card,icon,[ih*icon.width/icon.height,ih],word,[ww,ww*word.height/word.width],device.gap??32));
}

// Visual balance of a text card. Each pixel weighs its lightness contrast (CIE L*) with the bare
// background, so black type on white outweighs a pale coloured mark. A horizontal card that leans
// right moves left by 30% of the lean (at most 14 px); a stacked card that sinks rises by half of it
// (at most 10 px). Cards leaning the other way stay put, keeping rows aligned across cards.
const lightness = (d,i) => { const c=[0,1,2].map(k=>{ const v=d[i+k]/255; return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4; });
  return 116*Math.cbrt(0.2126*c[0]+0.7152*c[1]+0.0722*c[2])-16; };
async function balance(style, fill, body) {
  if(style!=='a'&&style!=='b') return [0,0];
  const [w,h]=size(style);
  const [card,ground]=await Promise.all([body,background(fill)].map(b=>sharp(Buffer.from(svg(b,w,h))).removeAlpha().raw().toBuffer()));
  let mass=0,sx=0,sy=0;
  for(let i=0;i<w*h;i++) {
    const m=Math.abs(lightness(card,i*3)-lightness(ground,i*3))/100;
    if(m>0.05) { mass+=m; sx+=m*(i%w); sy+=m*Math.floor(i/w); }
  }
  return style==='a' ? [-Math.min(14,Math.round(Math.max(0,sx/mass-w/2)*0.3)),0] : [0,-Math.min(10,Math.round(Math.max(0,sy/mass-h/2)/2))];
}

async function rasterize(source, [w,h]) {
  return sharp(Buffer.from(source),{density:288}).resize(w,h,{kernel:'lanczos3'}).removeAlpha().toColourspace('srgb').png({compressionLevel:9}).toBuffer();
}
async function samePixels(file, png) {
  try {
    const [before,after]=await Promise.all([sharp(file).raw().toBuffer(),sharp(png).raw().toBuffer()]);
    return before.equals(after);
  } catch { return false; }
}


module.exports = {fs, path, root, sources, hdmiSources, out, svgOut, version, ink, white, svg, size, output, form, revision, references, palette, asset, vector, keepBadge, kiwiGradient, appCard, hdmiCard, balance, css, rasterize, samePixels};
