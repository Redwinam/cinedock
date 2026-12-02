// Rebuild artwork from source assets. Rendering helpers are kept separately.
const {fs, path, root, sources, hdmiSources, out, svgOut, version, ink, white, svg, size, output, form, revision, references, palette, asset, vector, keepBadge, kiwiGradient, appCard, hdmiCard, balance, css, rasterize, samePixels} = require('./card_rendering.cjs');

async function main() {
  await fs.mkdir(svgOut,{recursive:true});
  const tencent=await asset('aurora-icon.png');
  const xl=(await fs.readFile(path.join(sources,'xunlei-brand.svg'),'utf8')).match(/<path\b[\s\S]*?<\/path>/g);
  const five=(await fs.readFile(path.join(sources,'115-cloud.svg'),'utf8')).match(/<path\b[\s\S]*?\/>/g).join('').replace(/fill="[^"]+"/g,'fill="#2777F8"');
  const keepPurple='#62536E',aurora={a:{icon:0.88,word:1.2}};
  // 云视听小电视, 银河奇异果 and both aurora cards share one mark size side by side (0.88 of the box; the
  // wide 小电视 mark gets 0.94 so it reads as tall as the others);
  // the aurora marks point right, so their long wordmarks can sit a little closer (gap, side by side only).
  const apps=[
    {key:'bilibili_tv',background:'#E85C89',icon:await asset('bili-icon.png'),word:await asset('bili-word.png'),scale:{a:{icon:0.94,word:1.21},b:{word:0.92}},
     // Only the 小电视 mark's cloud reaches out at its lower right; at text height the gap is ~11 px wider.
     gap:10,tweak:{b:{icon:4}}},
    {key:'iqiyi_tv',background:kiwiGradient,icon:await asset('iqiyi-icon.png'),word:await asset('iqiyi-word.png',{color:white,crisp:4}),scale:{a:{icon:0.88,word:1.08}},tweak:{b:{icon:4}}},
    // Both aurora wordmarks are a light weight that reads faint on TV: larger side by side, with the mark
    // yielding room. Stacked cards keep the standard rows.
    {key:'newtv_aurora',background:white,icon:tencent,word:await asset('newtv-word.png',{color:ink,crisp:3}),scale:aurora,gap:26},
    {key:'youku_kumiao',background:white,icon:await asset('youku-icon.png'),word:await asset('youku-word.png',{color:ink}),compact:true,scale:{b:{word:1.1}},tweak:{a:{x:-8}}},
    // The solid badge outweighs the old outline K, so it sits smaller than the box. Side by side the
    // badge centres on the x-height of "keep" (not its ascender-to-descender box) on the card's midline,
    // with the word then set a little lower by eye.
    {key:'keep',background:keepPurple,icon:await keepBadge(keepPurple),word:await asset('keep-word.png',{color:white,crisp:3}),compact:true,
     scale:{a:{icon:0.88,word:1.06},b:{icon:0.96,word:1.35},c:{icon:0.9},d:{icon:0.9}},tweak:{a:{word:7,x:-6}}},
    {key:'lebo_cast',background:'#0878E8',icon:await asset('lebo-icon.png'),word:await asset('lebo-word.png',{color:white,crisp:3})},
    {key:'netease_music',background:'#DF2638',icon:await asset('netease-icon.png'),word:await asset('netease-word.png'),scale:{a:{word:1.12},b:{word:0.95}},tweak:{b:{word:-4}}},
    {key:'qq_music',background:white,icon:await asset('qqmusic-logo2.png',{crop:[0,0,90,92]}),word:await asset('qqmusic-logo2.png',{crop:[106,0,234,92]})},
    {key:'baidu_netdisk',background:white,icon:await asset('baidu-wp-logo.png',{crop:[0,0,125,90]}),word:await asset('baidu-wp-logo.png',{crop:[134,0,290,90]}),tweak:{b:{icon:6}}},
    {key:'xunlei_cloud',background:white,icon:await vector(xl.slice(0,2).join(''),[0,0,1024,1024]),word:await vector(xl.slice(2).join(''),[1024,0,3672,1024])},
    {key:'aliyun_drive',background:white,icon:await asset('alipan-word.png',{crop:[0,0,115,92]}),word:await asset('alipan-word.png',{crop:[128,0,256,92]})},
    {key:'115_drive',background:white,icon:await vector(five,[0,0,36,36]),word:await asset('115-word.png',{color:ink})},
    {key:'tencent_aurora',background:white,icon:tencent,word:await asset('aurora-word.png',{color:ink}),scale:aurora,gap:26},
    {key:'netease_popcorn',background:white,icon:await asset('popcorn-icon.png'),word:await asset('popcorn-word.png',{color:ink,crisp:3}),scale:{a:{icon:0.8,word:1.18}},tweak:{b:{group:5,icon:4}}},
    {key:'mango_tv',background:'#FF5F00',icon:await asset('mango-icon.png'),word:await asset('mango-word.png'),tweak:{b:{group:-5}}},
  ];
  const words=JSON.parse(await fs.readFile(path.join(hdmiSources,'wordmarks.json'),'utf8'));
  const devices=[
    {key:'ps5',slug:'playstation',outline:true,background:'#003791',iconSize:224,word:'ps5_word',scale:{b:{word:0.8}},mark:'ps5_mark',iconHeight:104,wordWidth:280,gap:35,tweak:{a:{x:-9},b:{word:-4,wordX:6}}},
    {key:'nintendo_switch',slug:'nintendoswitch',background:'#E60012',iconSize:172,word:'switch_word',iconHeight:120,wordWidth:290,tweak:{a:{word:5}}},
    {key:'xbox',slug:'xbox',outline:true,background:'#107C10',iconSize:176,word:'xbox_word',scale:{b:{word:1,icon:1.07}},iconHeight:120,wordWidth:252,gap:36,tweak:{a:{x:-5}}},
    {key:'gaming_pc_steam',slug:'steam',outline:true,background:'#171A21',iconSize:176,word:'steam_word',scale:{b:{word:0.86}},mark:'steam_mark',iconHeight:136,wordWidth:312,gap:36,tweak:{a:{x:-12}}},
  ];
  const drawables=await fs.readdir(out),renames=new Map(),records=[],balanced=[];
  let changed=0;
  for(const app of apps) if(app.background===white) app.colors=await palette(app.icon);
  for(const entry of [...apps,...devices]) { const shifts={}; for(const style of 'abcdefgh') {
    const card=`${style}_${entry.key}`,tweak=entry.tweak?.[form(style)]??{};
    const draw=(shift,t)=>entry.slug?hdmiCard(entry,style,words,shift,t):appCard(entry,style,shift,t);
    // Balance is measured on the untweaked layout, so hand adjustments land exactly as written. E–H take
    // their plain twin's shift; measured on their own, the backdrop would count as weight.
    let shift=shifts[form(style)],body;
    if(!shift) {
      body=await draw([0,0],{});
      const [dx,dy]=await balance(style,entry.background,body);
      shift=shifts[style]=[dx,dy+(tweak.group??0)];
      if(dx||dy) balanced.push(`${card} ${dx?`←${-dx}`:`↑${-dy}`}`);
    }
    if(!body||shift[0]||shift[1]||Object.keys(tweak).length) body=await draw(shift,tweak);
    const source=svg(body,...size(style));
    await fs.writeFile(path.join(svgOut,card+'.svg'),source);
    const current=drawables.filter(f=>new RegExp(`^${card}(_v\\d+_\\d+_\\d+)?\\.png$`).test(f));
    if(current.length>1) throw Error(`Expected one PNG for ${card}, found ${current.join(', ')}`);
    let name=current[0]?.slice(0,-4)??card;
    const png=await rasterize(source,output(style));
    if(!await samePixels(path.join(out,name+'.png'),png)) {
      // A new entry starts under its plain name; nothing can have cached it yet.
      const next=current[0]?`${card}_${revision}`:card;
      await fs.writeFile(path.join(out,next+'.png'),png);
      if(next!==name) { await fs.unlink(path.join(out,name+'.png')); renames.set(name,next); name=next; }
      changed++;
    }
    records.push({key:entry.key,style,background:css(entry.background),file:name+'.png'});
  } }
  // Point every catalog, icon-pack list and appfilter entry at the renamed images.
  for(const file of references) {
    const text=await fs.readFile(path.join(root,file),'utf8');
    await fs.writeFile(path.join(root,file),text.replace(/(?<![a-z0-9_])[a-h]_[a-z0-9_]+(?=\.png|"|<)/g,m=>renames.get(m)??m));
  }
  await fs.writeFile(path.join(root,'artwork/brand-colors.json'),JSON.stringify({version,policy:'Preserve familiar original brand colors and wordmarks. Every card is rendered from artwork/ by tools/render_cards.cjs.',records},null,2)+'\n');
  console.log(`Rendered ${records.length} cards; ${changed} PNGs changed, ${renames.size} renamed to ${revision}.`);
  console.log(`Balanced: ${balanced.join(', ')}`);
}
main().catch(e=>{console.error(e);process.exit(1)});
