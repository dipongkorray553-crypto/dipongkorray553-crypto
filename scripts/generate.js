#!/usr/bin/env node
/**
 * Generates animated contribution-square SVG profile cards.
 * Real GitHub data only. No fake numbers.
 */
const fs = require('fs');
const path = require('path');

const OWNER = process.env.GITHUB_OWNER || 'dipongkorray553-crypto';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const OUT_DARK = path.join(__dirname, '..', 'assets', 'cards');
const OUT_LIGHT = path.join(__dirname, '..', 'assets', 'cards-light');

const AVATAR_ROWS = ["0000000000000000124555556554310000000000000000", "0000000000000025554322211134676310000000000000", "0000000000003543212222222100014794000000000000", "0000000000254111222112331231000037730000000000", "0000000004510121230123220122100000385000000000", "0000000153001210122112102311210001116710000000", "0000002520013201221100012220121110000581000000", "0000025101122101120000000022032111000058100000", "0000151001131110001254554101122011000006700000", "0000420001230010048bcbccc921113100002300750000", "00034011113300039cdddddccc91014111515441182000", "001410121134011adcccddddccc5014117425175047000", "003301121234102bddddddddddc7023113553252106300", "014113311235204ca99bdddb99b7032110141100003700", "033012455435405b9988cdb989a6031111100011100620", "042139deedb6836da87bccba69b7341111111111121450", "1413beefeeedba8dcbbbbcbbaac9a72222211111000261", "2318f634445eda9cdddcccbcdddab62322111000000152", "322ce400002ddb9cdddcccbcddcaa31110000000000043", "313ec1111119ecaccddcabacdccb837677676656567524", "313dd200110aea8ccdcbababdcc94389a889ba8a78b714", "311bd931117ed66bcc98aa98bcc4026341543453453315", "3106c88108ffa458cccbaaabcc94432311222201322215", "31118b6108fb44589bdcbacdca74443321233212333214", "4211068106833448b8acddcb8a73211112343332100014", "4211100112233459cc977787ac95333433211111000024", "441222222335455adccbaaaccc95533211000120110033", "3512212233445728eccccccccdb2653221110254620042", "1621122233466304eedcccccceb0365422110164530151", "0641223456531111bfedcdccefa0013553211055430240", "04612465431012107fefd9adfe90000134431242342430", "01844431000022214eec4245cf90111000133235322510", "00571100010022111ce703317e80111100001212204300", "002720111110011107ed8227cd60111011110010025100", "000581111111222214eee31afe50111111111011163000", "000186121111222212dec227ee41111211111112550000", "000139512211122221af8132dd31111111111104700000", "000014a412211222216f6230ad11112111111026100000", "0000015a51221122213e42407b11222111110361000000", "00000114a7222122211b43415812221111004610000000", "0000001139931122221742433512221110155000000000", "00000000126a7202221433422212220014630000000000", "0000000001138953111124331111111454100000000000", "0000000000011367642122331122445410000000000000", "0000000000000112456656555555321000000000000000", "0000000000000000001233332210000000000000000000"];

const palettes = {
  dark: {
    name: 'dark',
    bg: '#050B16', bg2: '#0A1628', border: '#16345C',
    text: '#EAF4FF', muted: '#8BA7C8',
    empty: '#0D1B2E',
    c1: '#0A2A4A', c2: '#0E4D8A', c3: '#1A8CFF', c4: '#4DD6FF',
    accent: '#4DD6FF', accent2: '#1A8CFF', glow: '#1A8CFF',
    red: '#FF4D6D', purple: '#6EA8FF', gold: '#7DD3FF',
  },
  light: {
    name: 'light',
    bg: '#F4F9FF', bg2: '#EAF2FF', border: '#B9D4F5',
    text: '#0A1F3A', muted: '#4A6A8A',
    empty: '#DCEAF8',
    c1: '#B9D9FF', c2: '#7ABEFF', c3: '#2E8BFF', c4: '#0A5FD8',
    accent: '#0A5FD8', accent2: '#2E8BFF', glow: '#2E8BFF',
    red: '#D63A5A', purple: '#3A7BFF', gold: '#0A7FD8',
  }
};

function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

async function ghGraphQL(query, variables={}){
  if(!TOKEN) return null;
  const res = await fetch('https://api.github.com/graphql', {
    method:'POST',
    headers:{ 'Authorization':`bearer ${TOKEN}`, 'Content-Type':'application/json', 'User-Agent':'profile-card-generator' },
    body: JSON.stringify({query, variables})
  });
  if(!res.ok) throw new Error(`GraphQL ${res.status}: ${await res.text()}`);
  const json = await res.json();
  if(json.errors) throw new Error(json.errors.map(e=>e.message).join('; '));
  return json.data;
}
async function ghREST(url){
  const headers = { 'User-Agent':'profile-card-generator', 'Accept':'application/vnd.github+json' };
  if(TOKEN) headers['Authorization'] = `bearer ${TOKEN}`;
  const res = await fetch(url, {headers});
  if(!res.ok) throw new Error(`REST ${res.status} ${url}`);
  return res.json();
}

async function fetchStats(){
  const stats = { login: OWNER, name: 'Dipongkor Roy', bio:'', followers:0, following:0, publicRepos:0, totalStars:0, totalForks:0, yearsOnGitHub:0, totalCommits:null, totalPRs:null, totalIssues:null, contributedTo:null, topLanguages:[], longestStreak:0, currentStreak:0, totalContributions:0, weeks:[], source:'unavailable' };
  try {
    const user = await ghREST(`https://api.github.com/users/${OWNER}`);
    stats.name = user.name || stats.name;
    stats.bio = user.bio || '';
    stats.followers = user.followers || 0;
    stats.following = user.following || 0;
    stats.publicRepos = user.public_repos || 0;
    const created = new Date(user.created_at);
    stats.yearsOnGitHub = Math.max(0, new Date().getFullYear() - created.getFullYear());
  } catch(e) { console.error('REST user failed:', e.message); }
  try {
    let page=1, stars=0, forks=0;
    while(page <= 3){
      const repos = await ghREST(`https://api.github.com/users/${OWNER}/repos?per_page=100&page=${page}&type=owner`);
      for(const r of repos){ if(!r.fork){ stars += r.stargazers_count||0; forks += r.forks_count||0; } }
      if(repos.length < 100) break; page++;
    }
    stats.totalStars = stars; stats.totalForks = forks;
  } catch(e){ console.error('REST repos failed:', e.message); }

  if(TOKEN){
    try {
      const q = `
      query($login:String!){
        user(login:$login){
          name
          contributionsCollection {
            totalCommitContributions
            totalPullRequestContributions
            totalIssueContributions
            restrictedContributionsCount
            contributionCalendar { totalContributions weeks { contributionDays { contributionCount date contributionLevel } } }
          }
          repositoriesContributedTo(contributionTypes:[COMMIT,ISSUE,PULL_REQUEST,REPOSITORY]){ totalCount }
          pullRequests { totalCount }
          issues { totalCount }
          repositories(ownerAffiliations: OWNER, isFork: false, first: 100, orderBy:{field:STARGAZERS, direction:DESC}) {
            nodes { stargazerCount forkCount languages(first:10, orderBy:{field:SIZE,direction:DESC}) { edges { size node { name color } } } }
          }
        }
      }`;
      const data = await ghGraphQL(q, {login: OWNER});
      const u = data.user; const cc = u.contributionsCollection;
      stats.totalCommits = cc.totalCommitContributions + (cc.restrictedContributionsCount||0);
      stats.totalPRs = u.pullRequests.totalCount;
      stats.totalIssues = u.issues.totalCount;
      stats.contributedTo = u.repositoriesContributedTo.totalCount;
      stats.totalContributions = cc.contributionCalendar.totalContributions;
      stats.weeks = cc.contributionCalendar.weeks;
      const langMap = new Map(); let totalSize = 0;
      for(const repo of u.repositories.nodes){
        for(const e of repo.languages.edges){
          totalSize += e.size;
          const prev = langMap.get(e.node.name) || {name:e.node.name,color:e.node.color||'#58a6ff',size:0};
          prev.size += e.size; langMap.set(e.node.name, prev);
        }
      }
      stats.topLanguages = [...langMap.values()].sort((a,b)=>b.size-a.size).slice(0,6).map(l=>({ ...l, pct: totalSize? (l.size/totalSize*100):0 }));
      const days = stats.weeks.flatMap(w=>w.contributionDays);
      let longest=0, cur=0, running=0;
      for(const d of days){ if(d.contributionCount>0){ running++; longest=Math.max(longest,running);} else running=0; }
      for(let i=days.length-1;i>=0;i--){ if(days[i].contributionCount>0) cur++; else if(i===days.length-1) { } else break; }
      stats.longestStreak = longest; stats.currentStreak = cur; stats.source = 'github';
    } catch(e){ console.error('GraphQL failed:', e.message); stats.source='rest-only'; }
  }
  return stats;
}

function levelColor(level, p){
  if(level==='NONE' || level===0) return p.empty;
  if(level==='FIRST_QUARTILE' || level===1) return p.c1;
  if(level==='SECOND_QUARTILE' || level===2) return p.c2;
  if(level==='THIRD_QUARTILE' || level===3) return p.c3;
  return p.c4;
}
function blueShade(v, p){
  // v 0-15 -> color
  const t = v/15;
  if(t < 0.05) return p.empty;
  if(t < 0.25) return p.c1;
  if(t < 0.5)  return p.c2;
  if(t < 0.75) return p.c3;
  return p.c4;
}

function frame(w,h,p,title,subtitle){
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title||'profile card')}">
  <defs>
    <style>
      .title{font:700 22px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; fill:${p.text};}
      .sub{font:400 13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; fill:${p.muted};}
      .label{font:600 13px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; fill:${p.muted};}
      .val{font:700 26px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; fill:${p.text};}
      .small{font:400 11px ui-monospace,SFMono-Regular,Menlo,Consolas,monospace; fill:${p.muted};}
      @keyframes popIn { 0%{transform:scale(0); opacity:0} 60%{transform:scale(1.12); opacity:1} 100%{transform:scale(1); opacity:1} }
      @keyframes fadeIn { from{opacity:0} to{opacity:1} }
      @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:.35} }
      @keyframes blink { 0%,49%{opacity:1} 50%,100%{opacity:0} }
    </style>
    <linearGradient id="bgG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${p.bg}"/>
      <stop offset="100%" stop-color="${p.bg2}"/>
    </linearGradient>
    <filter id="glow"><feGaussianBlur stdDeviation="2.5" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect x="0.5" y="0.5" width="${w-1}" height="${h-1}" rx="14" fill="url(#bgG)" stroke="${p.border}"/>
  <rect x="0.5" y="0.5" width="${w-1}" height="${h-1}" rx="14" fill="none" stroke="${p.accent}" stroke-opacity="0.12"/>
  ${title?`<text x="28" y="40" class="title">${esc(title)}</text>`:''}
  ${subtitle?`<text x="28" y="62" class="sub">${esc(subtitle)}</text>`:''}`;
}

function renderHeader(p, stats){
  const w=1120, h=450;
  const name1 = 'DIPONGKOR';
  const name2 = 'ROY';
  const font = {
    D:["11110","10001","10001","10001","10001","10001","11110"],
    I:["01110","00100","00100","00100","00100","00100","01110"],
    P:["11110","10001","10001","11110","10000","10000","10000"],
    O:["01110","10001","10001","10001","10001","10001","01110"],
    N:["10001","11001","10101","10011","10001","10001","10001"],
    G:["01110","10001","10000","10111","10001","10001","01110"],
    K:["10001","10010","10100","11000","10100","10010","10001"],
    R:["11110","10001","10001","11110","10100","10010","10001"],
    Y:["10001","10001","01010","00100","00100","00100","00100"],
    ' ':["000","000","000","000","000","000","000"],
  };
  const cell=8, gap=2; // 10px per col (fits full name)

  // photo grid (big, blue)
  let photo='';
  const pCell=6, pGap=1, px=30, py=62;
  const rows=AVATAR_ROWS.length, cols=AVATAR_ROWS[0].length;
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      const v=parseInt(AVATAR_ROWS[r][c],16);
      const x=px+c*(pCell+pGap), y=py+r*(pCell+pGap);
      const color=blueShade(v,p);
      const delay=(0.12 + (r*cols+c)*0.0014).toFixed(3);
      photo += `<rect x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.3" fill="${color}" style="animation:popIn .25s ease ${delay}s both; transform-origin:${x+pCell/2}px ${y+pCell/2}px"/>`;
    }
  }
  const pw=cols*(pCell+pGap)-pGap, ph=rows*(pCell+pGap)-pGap;
  photo = `<g>${photo}</g>
  <rect x="${px-6}" y="${py-6}" width="${pw+12}" height="${ph+12}" rx="8" fill="none" stroke="${p.accent}" stroke-opacity="0.55"/>
  <rect x="${px-6}" y="${py-6}" width="${pw+12}" height="${ph+12}" rx="8" fill="none" stroke="${p.c4}" stroke-opacity="0.15" filter="url(#glow)"/>
  <text x="${px + pw/2}" y="${py+ph+28}" text-anchor="middle" style="font:600 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">photo → contribution squares</text>`;

  // name grid (two lines so full name is visible)
  function drawWord(word, nx, ny, baseDelay){
    let out=''; let colOffset=0;
    for(let li=0; li<word.length; li++){
      const ch=word[li]; const g=font[ch]||font[' '];
      for(let r=0;r<g.length;r++){
        for(let c=0;c<g[r].length;c++){
          const on=g[r][c]==='1';
          const x=nx+(colOffset+c)*(cell+gap);
          const y=ny+r*(cell+gap);
          const delay=baseDelay + (colOffset+c)*0.028 + r*0.012;
          const fill = on ? p.c4 : p.empty;
          const anim = on ? `animation:popIn .28s ease ${delay.toFixed(2)}s both; transform-origin:${x+cell/2}px ${y+cell/2}px` : `opacity:${p.name==='dark'?0.14:0.28}`;
          out += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.2" fill="${fill}" style="${anim}"/>`;
        }
      }
      colOffset += g[0].length + 1;
    }
    return {svg:out, width: colOffset*(cell+gap), cols: colOffset};
  }
  const nx=px+pw+40, ny=74;
  const line1 = drawWord(name1, nx, ny, 0.8);
  const line2 = drawWord(name2, nx, ny + 7*(cell+gap) + 16, 1.5);
  let nameSvg = line1.svg + line2.svg;
  const uy = ny + 7*(cell+gap) + 16 + 7*(cell+gap) + 10;
  const underlineW = Math.max(line1.width, line2.width) - gap;
  nameSvg += `<rect x="${nx}" y="${uy}" width="${underlineW}" height="3" rx="1.5" fill="${p.accent}" style="animation:fadeIn .6s ease 2.6s both" filter="url(#glow)"/>`;

  // meta
  const my = uy + 30;
  let meta='';
  meta += `<text x="${nx}" y="${my}" style="font:700 18px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.accent}; animation:fadeIn .5s ease 2.8s both">DIPONGKOR ROY</text>`;
  meta += `<text x="${nx}" y="${my+28}" style="font:500 14px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.accent2}; animation:fadeIn .5s ease 3.0s both">@${esc(OWNER)} · Bangladesh</text>`;
  meta += `<text x="${nx}" y="${my+56}" style="font:400 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}; animation:fadeIn .5s ease 3.2s both">Building Digital Experiences with Code, Creativity &amp; AI</text>`;
  meta += `<text x="${nx}" y="${my+78}" style="font:400 12px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}; animation:fadeIn .5s ease 3.35s both">App Developer · Web Developer · AI Tools &amp; Automation Builder · UI/UX Enthusiast</text>`;

  // status pills
  const pills = [
    {t:'● open to build', c:p.c4},
    {t:'Android · Web · AI', c:p.accent2},
    {t:'Bangladesh (UTC+6)', c:p.c3},
  ];
  let pillSvg=''; let pillX=nx;
  pills.forEach((pl,i)=>{
    const tw=pl.t.length*7.2+24;
    const py2=my+100;
    pillSvg += `<g style="animation:fadeIn .4s ease ${(3.6+i*0.15).toFixed(2)}s both">`;
    pillSvg += `<rect x="${pillX}" y="${py2}" width="${tw}" height="26" rx="13" fill="${p.bg2}" stroke="${pl.c}" stroke-opacity="0.75"/>`;
    pillSvg += `<text x="${pillX+12}" y="${py2+17}" style="font:500 11px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${pl.c}">${esc(pl.t)}</text>`;
    pillSvg += `</g>`;
    pillX += tw + 10;
  });

  // mini stats row (real data)
  const mini = [
    {k:'Public repos', v: stats.publicRepos ?? '—'},
    {k:'Stars', v: stats.totalStars ?? '—'},
    {k:'Followers', v: stats.followers ?? '—'},
    {k:'Since', v: stats.yearsOnGitHub ? (new Date().getFullYear() - stats.yearsOnGitHub) : '—'},
  ];
  let miniSvg='';
  const miniY = my + 146;
  mini.forEach((m,i)=>{
    const bx = nx + i*136;
    const delay=(2.4+i*0.12).toFixed(2);
    miniSvg += `\n  <g style="animation:fadeIn .4s ease ${delay}s both">`;
    miniSvg += `<rect x="${bx}" y="${miniY}" width="122" height="46" rx="8" fill="${p.bg2}" stroke="${p.border}"/>`;
    miniSvg += `<text x="${bx+12}" y="${miniY+18}" style="font:500 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(m.k)}</text>`;
    miniSvg += `<text x="${bx+12}" y="${miniY+37}" style="font:700 18px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.accent}">${esc(String(m.v))}</text>`;
    miniSvg += `</g>`;
  });

  // decorative right-side blue matrix
  let deco='';
  const dx = w - 130, dy = 60;
  const decoColors=[p.empty,p.c1,p.c2,p.c3,p.c4,p.c2,p.c1,p.empty,p.c3];
  for(let r=0;r<15;r++) for(let c=0;c<5;c++){
    const idx=(r*3+c*2+r)%decoColors.length;
    const x=dx+c*22, y=dy+r*22;
    const delay=(1.0 + (r*5+c)*0.03).toFixed(2);
    deco += `<rect x="${x}" y="${y}" width="15" height="15" rx="3" fill="${decoColors[idx]}" style="animation:popIn .25s ease ${delay}s both; transform-origin:${x+7}px ${y+7}px"/>`;
  }

  return `${frame(w,h,p,'','')}
  ${photo}
  <g>${nameSvg}</g>
  ${meta}
  ${pillSvg}
  ${miniSvg}
  ${deco}
  <text x="${w-28}" y="${h-16}" text-anchor="end" class="small" style="fill:${p.muted}">blue contribution-square profile · dark/light · auto-updated</text>
</svg>`;
}

function renderAbout(p){
  const w=1120,h=320;
  const lines = [
    {t:'const dipongkor = {', c:p.accent},
    {t:'  name: "Dipongkor Roy",', c:p.text},
    {t:'  handle: "@dipongkorray553-crypto",', c:p.text},
    {t:'  location: "Bangladesh",', c:p.text},
    {t:'  focus: ["Android", "Web", "AI automation"],', c:p.text},
    {t:'  stack: ["Kotlin", "Compose", "TypeScript", "Python"],', c:p.text},
    {t:'  builds: "practical apps · clean UI · useful tools",', c:p.text},
    {t:'  motto: "Build. Learn. Improve.",', c:p.accent2},
    {t:'};', c:p.accent},
  ];
  let body='';
  const x0=56, y0=96, lh=22;
  body += `<line x1="38" y1="${y0-14}" x2="38" y2="${y0 + (lines.length-1)*lh + 8}" stroke="${p.c3}" stroke-width="2" stroke-dasharray="5 4" opacity="0.7"/>`;
  for(let i=0;i<lines.length;i++){
    const y=y0+i*lh; const delay=(0.3+i*0.28).toFixed(2);
    body += `<circle cx="38" cy="${y-4}" r="5" fill="${i===lines.length-1?p.c4:p.c2}" style="animation:popIn .3s ease ${delay}s both; transform-origin:38px ${y-4}px"/>`;
    body += `<circle cx="38" cy="${y-4}" r="9" fill="none" stroke="${p.c3}" stroke-opacity="0.25" style="animation:popIn .3s ease ${delay}s both; transform-origin:38px ${y-4}px"/>`;
    body += `<text x="${x0}" y="${y}" style="font:400 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${lines[i].c}; animation:fadeIn .4s ease ${delay}s both">${esc(lines[i].t)}</text>`;
  }
  // right side animated square matrix
  let deco=''; const colors=[p.empty,p.c1,p.c2,p.c3,p.c4,p.c3,p.c2];
  for(let r=0;r<9;r++) for(let c=0;c<16;c++){
    const idx=(r*3+c*5 + (r%2))%colors.length;
    const delay=(0.8 + (r*16+c)*0.02).toFixed(2);
    const x=640+c*26, y=88+r*24;
    deco += `<rect x="${x}" y="${y}" width="18" height="18" rx="4" fill="${colors[idx]}" style="animation:popIn .28s ease ${delay}s both; transform-origin:${x+9}px ${y+9}px"/>`;
  }
  // scan line
  deco += `<rect x="634" y="88" width="430" height="2" rx="1" fill="${p.accent}" opacity="0.45" style="animation:pulse 2.4s ease-in-out infinite"><animate attributeName="y" values="88;300;88" dur="4s" repeatCount="indefinite"/></rect>`;
  return `${frame(w,h,p,'About','git log --oneline dipongkor')}
  ${body}
  ${deco}
  <text x="${w-28}" y="${h-18}" text-anchor="end" class="small">real identity · verified profile facts</text>
</svg>`;
}

function renderStack(p){
  const w=1120,h=300;
  const items = [
    {name:'Kotlin', color:'#7F52FF'}, {name:'Android', color:'#3DDC84'}, {name:'Jetpack Compose', color:'#4285F4'},
    {name:'TypeScript', color:'#3178C6'}, {name:'React', color:'#61DAFB'}, {name:'Next.js', color:p.text},
    {name:'Python', color:'#3776AB'}, {name:'Node.js', color:'#5FA04E'}, {name:'Firebase', color:'#FFCA28'},
    {name:'Supabase', color:'#3FCF8E'}, {name:'Git/GitHub', color:p.accent}, {name:'Docker', color:'#2496ED'},
  ];
  let body='';
  const cols=4, bw=250, bh=48, gapX=20, gapY=16, x0=28, y0=90;
  items.forEach((it,i)=>{
    const col=i%cols, row=Math.floor(i/cols);
    const x=x0+col*(bw+gapX), y=y0+row*(bh+gapY);
    const delay=(0.15+i*0.1).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+bw/2}px ${y+bh/2}px">
      <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="8" fill="${p.bg2}" stroke="${p.border}"/>
      <rect x="${x}" y="${y}" width="4" height="${bh}" rx="2" fill="${it.color}" opacity="0.9"/>
      <rect x="${x+16}" y="${y+14}" width="16" height="16" rx="4" fill="${it.color}" opacity="0.85"/>
      <text x="${x+42}" y="${y+28}" style="font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}">${esc(it.name)}</text>
    </g>`;
  });
  return `${frame(w,h,p,'Stack','tools I build with')}
  ${body}
</svg>`;
}

function renderStats(p, stats){
  const w=1120,h=340;
  const metrics = [
    {label:'Commits (yr)', value: stats.totalCommits, color:p.c4},
    {label:'Pull requests', value: stats.totalPRs, color:p.accent2},
    {label:'Issues', value: stats.totalIssues, color:p.purple},
    {label:'Stars', value: stats.totalStars, color:p.gold},
    {label:'Public repos', value: stats.publicRepos, color:p.c3},
    {label:'Followers', value: stats.followers, color:p.accent},
  ];
  let body='';
  if(stats.source === 'unavailable'){
    body += `<text x="28" y="100" class="sub">Stats unavailable right now (API limit). The daily Action will refresh this.</text>`;
  }
  const maxV = Math.max(1, ...metrics.map(m=> (typeof m.value==='number'?m.value:0)));
  const barW=110, barMaxH=150, baseY=290, x0=90, gap=60;
  metrics.forEach((m,i)=>{
    const v = (typeof m.value==='number') ? m.value : null;
    const hgt = v===null ? 10 : Math.max(10, Math.round((v/maxV)*barMaxH));
    const x = x0 + i*(barW+gap);
    const delay=(0.25+i*0.12).toFixed(2);
    const blocks = Math.max(1, Math.floor(hgt/14));
    for(let b=0;b<blocks;b++){
      const by = baseY - (b+1)*14 + 3;
      const bdelay=(parseFloat(delay)+ (blocks-b)*0.05).toFixed(2);
      const op = (0.45 + 0.55*(b/blocks)).toFixed(2);
      body += `<rect x="${x}" y="${by}" width="${barW}" height="10" rx="2" fill="${m.color}" opacity="${op}" style="animation:popIn .25s ease ${bdelay}s both; transform-origin:${x+barW/2}px ${by+5}px"/>`;
    }
    const display = v===null ? '—' : String(v);
    const topY = baseY - blocks*14;
    body += `<text x="${x+barW/2}" y="${topY-10}" text-anchor="middle" style="font:700 20px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}; animation:fadeIn .4s ease ${(parseFloat(delay)+0.5).toFixed(2)}s both">${esc(display)}</text>`;
    body += `<text x="${x+barW/2}" y="${baseY+22}" text-anchor="middle" class="small">${esc(m.label)}</text>`;
  });
  // baseline
  body += `<line x1="50" y1="${baseY+2}" x2="${w-50}" y2="${baseY+2}" stroke="${p.border}" stroke-width="1"/>`;
  const note = stats.source==='github' ? 'live from GitHub API' : (stats.source==='rest-only' ? 'partial (REST only)' : 'awaiting data');
  return `${frame(w,h,p,'Stats',`numbers that matter · ${note}`)}
  ${body}
</svg>`;
}

function renderLanguages(p, stats){
  const w=1120,h=280;
  let body='';
  const langs = stats.topLanguages && stats.topLanguages.length ? stats.topLanguages : null;
  if(!langs){
    body += `<text x="28" y="105" class="sub">Language data unavailable (needs token). Daily Action will refresh.</text>`;
    for(let i=0;i<100;i++){ const col=i%25,row=Math.floor(i/25); body += `<rect x="${50+col*32}" y="${120+row*22}" width="20" height="14" rx="3" fill="${p.empty}"/>`; }
    return `${frame(w,h,p,'Languages','100 squares = 100% of code (sample unavailable)')}${body}</svg>`;
  }
  const squares = [];
  for(const l of langs){ const n=Math.max(0, Math.round(l.pct)); for(let i=0;i<n;i++) squares.push(l); }
  while(squares.length < 100) squares.push(langs[langs.length-1]);
  if(squares.length > 100) squares.length = 100;
  const colsN=25, cellW=34, cellH=20, gap=6, x0=50, y0=100;
  squares.forEach((l,i)=>{
    const col=i%colsN, row=Math.floor(i/colsN);
    const x=x0+col*(cellW+gap), y=y0+row*(cellH+gap);
    const delay=(0.15+i*0.012).toFixed(2);
    body += `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="4" fill="${esc(l.color||p.c3)}" style="animation:popIn .25s ease ${delay}s both; transform-origin:${x+cellW/2}px ${y+cellH/2}px"><title>${esc(l.name)}</title></rect>`;
  });
  let lx=50, ly=228;
  langs.slice(0,6).forEach((l)=>{
    const label = `${l.name} ${l.pct.toFixed(1)}%`;
    body += `<rect x="${lx}" y="${ly-10}" width="10" height="10" rx="2" fill="${esc(l.color||p.c3)}"/>`;
    body += `<text x="${lx+16}" y="${ly}" class="small">${esc(label)}</text>`;
    lx += Math.max(120, label.length*7 + 30);
  });
  return `${frame(w,h,p,'Languages','100 squares = 100% of public code (by repo size)')}
  ${body}
</svg>`;
}

function renderStreak(p, stats){
  const w=1120,h=300;
  let body='';
  const weeks = stats.weeks || [];
  if(!weeks.length){
    body += `<text x="28" y="105" class="sub">Contribution calendar unavailable (needs token). Daily Action will refresh.</text>`;
    for(let c=0;c<53;c++) for(let r=0;r<7;r++) body += `<rect x="${50+c*14}" y="${110+r*14}" width="11" height="11" rx="2" fill="${p.empty}"/>`;
    return `${frame(w,h,p,'Streak','contribution year')}${body}</svg>`;
  }
  const cell=15, gap=2, x0=70, y0=104;
  const daysFlat = weeks.flatMap(w=>w.contributionDays);
  let bestStart=0,bestLen=0,curStart=0,curLen=0;
  for(let i=0;i<daysFlat.length;i++){
    if(daysFlat[i].contributionCount>0){ if(curLen===0) curStart=i; curLen++; if(curLen>bestLen){bestLen=curLen; bestStart=curStart;} }
    else {curLen=0;}
  }
  const bestEnd = bestStart+bestLen-1;
  let dayIndex=0;
  weeks.forEach((w,wi)=>{
    w.contributionDays.forEach((d,di)=>{
      const x=x0+wi*(cell+gap), y=y0+di*(cell+gap);
      const inBest = dayIndex>=bestStart && dayIndex<=bestEnd && bestLen>0;
      const fill = inBest ? p.c4 : levelColor(d.contributionLevel, p);
      const delay = (0.15 + wi*0.012).toFixed(3);
      const stroke = inBest ? ` stroke="${p.accent}" stroke-width="0.8"` : '';
      body += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}"${stroke} style="animation:popIn .2s ease ${delay}s both; transform-origin:${x+cell/2}px ${y+cell/2}px"><title>${esc(d.date)}: ${d.contributionCount} contributions${inBest?' (longest streak)':''}</title></rect>`;
      dayIndex++;
    });
  });
  body += `<text x="${x0}" y="${y0+7*(cell+gap)+26}" class="small">Longest streak: <tspan style="fill:${p.accent}; font-weight:700">${stats.longestStreak} days</tspan>   ·   Current streak: <tspan style="fill:${p.accent2}; font-weight:700">${stats.currentStreak} days</tspan>   ·   Total: ${stats.totalContributions} contributions (last year)</text>`;
  const lx = w-190, ly=y0+7*(cell+gap)+26;
  body += `<text x="${lx-30}" y="${ly}" class="small">Less</text>`;
  [p.empty,p.c1,p.c2,p.c3,p.c4].forEach((c,i)=>{ body += `<rect x="${lx+i*16}" y="${ly-10}" width="12" height="12" rx="2" fill="${c}"/>`; });
  body += `<text x="${lx+84}" y="${ly}" class="small">More</text>`;
  return `${frame(w,h,p,'Streak','your year of contributions · longest streak highlighted')}
  ${body}
</svg>`;
}

function renderProjects(p){
  const w=1120,h=310;
  const projects = [
    {name:'JANAPAD-USER', desc:'Bengali community app prototype (Android WebView shell).', lang:'Android', color:'#3DDC84', url:'https://github.com/dipongkorray553-crypto/JANAPAD-USER'},
    {name:'janapad-user2', desc:'Community app for Patgram: posts, donors, jobs, moderation.', lang:'Kotlin', color:'#7F52FF', url:'https://github.com/dipongkorray553-crypto/janapad-user2'},
    {name:'janapad-admin', desc:'Admin console for content approval, notices, reports.', lang:'Kotlin', color:'#7F52FF', url:'https://github.com/dipongkorray553-crypto/janapad-admin'},
    {name:'dipongkor-portfolio', desc:'Portfolio of public work and credited upstream references.', lang:'Web', color:'#58a6ff', url:'https://github.com/dipongkorray553-crypto/dipongkor-portfolio'},
  ];
  let body='';
  const cols=2, cw=520, ch=84, gapX=24, gapY=18, x0=28, y0=94;
  projects.forEach((pr,i)=>{
    const col=i%cols, row=Math.floor(i/cols);
    const x=x0+col*(cw+gapX), y=y0+row*(ch+gapY);
    const delay=(0.2+i*0.12).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+cw/2}px ${y+ch/2}px">`;
    body += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="10" fill="${p.bg2}" stroke="${p.border}"/>`;
    body += `<rect x="${x}" y="${y}" width="${cw}" height="3" rx="2" fill="${pr.color}" opacity="0.7"/>`;
    body += `<rect x="${x+16}" y="${y+20}" width="14" height="14" rx="3" fill="${pr.color}"/>`;
    body += `<text x="${x+38}" y="${y+32}" style="font:700 14px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.accent2}">${esc(pr.name)}</text>`;
    body += `<text x="${x+38}" y="${y+52}" style="font:400 11px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(pr.desc)}</text>`;
    body += `<text x="${x+38}" y="${y+68}" style="font:400 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">● ${esc(pr.lang)}</text>`;
    body += `</g>`;
  });
  return `${frame(w,h,p,'Projects','real public repos')}
  ${body}
</svg>`;
}

function renderLinks(p){
  const w=1120,h=160;
  const links = [
    {label:'GitHub', sub:'@dipongkorray553-crypto', color:p.text},
    {label:'Instagram', sub:'@dipongkor135', color:'#E1306C'},
    {label:'Issues', sub:'collaborate / questions', color:p.accent2},
    {label:'Portfolio', sub:'dipongkor-portfolio', color:p.c4},
  ];
  let body=''; const bw=248, bh=58, gap=22, x0=28, y0=86;
  links.forEach((l,i)=>{
    const x=x0+i*(bw+gap), delay=(0.2+i*0.1).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+bw/2}px ${y0+bh/2}px">`;
    body += `<rect x="${x}" y="${y0}" width="${bw}" height="${bh}" rx="10" fill="${p.bg2}" stroke="${p.border}"/>`;
    body += `<rect x="${x+14}" y="${y0+20}" width="16" height="16" rx="4" fill="${l.color}" opacity="0.9"/>`;
    body += `<text x="${x+40}" y="${y0+28}" style="font:700 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}">${esc(l.label)}</text>`;
    body += `<text x="${x+40}" y="${y0+45}" style="font:400 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(l.sub)}</text>`;
    body += `</g>`;
  });
  return `${frame(w,h,p,'Links','find me here')}
  ${body}
</svg>`;
}

function renderFooter(p, stats){
  const w=1120,h=150;
  let bar='';
  const total=56, filled=56;
  for(let i=0;i<total;i++){
    const x=40+i*18; const y=86;
    const delay=(0.15+i*0.03).toFixed(2);
    bar += `<rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${p.c3}" style="animation:popIn .2s ease ${delay}s both; transform-origin:${x+6}px ${y+6}px"/>`;
  }
  const msgDelay=(0.15+total*0.03+0.2).toFixed(2);
  const stamp = new Date().toISOString().slice(0,10);
  bar += `<text x="40" y="124" class="sub" style="animation:fadeIn .4s ease ${msgDelay}s both; fill:${p.accent}">✓ Everything up-to-date · real GitHub data · generated ${stamp}</text>`;
  bar += `<text x="${w-28}" y="124" text-anchor="end" class="small" style="animation:fadeIn .4s ease ${msgDelay}s both">DIPONGKOR ROY · @${esc(OWNER)}</text>`;
  return `${frame(w,h,p,'Status','all systems green')}
  ${bar}
</svg>`;
}

function renderFocus(p, stats){
  const w=1120,h=260;
  // Unique "focus radar" made of squares + real metrics
  const cx=170, cy=155, maxR=90;
  const axes = [
    {label:'Android', v: 0.95},
    {label:'Web', v: 0.85},
    {label:'AI/Automation', v: 0.90},
    {label:'UI/UX', v: 0.80},
    {label:'Open Source', v: 0.70},
    {label:'Learning', v: 1.0},
  ];
  let body='';
  // grid rings
  for(let ring=1; ring<=4; ring++){
    const r = (maxR/4)*ring;
    const pts = axes.map((_,i)=>{ const a=(-Math.PI/2) + i*(Math.PI*2/axes.length); return [cx+Math.cos(a)*r, cy+Math.sin(a)*r]; });
    body += `<polygon points="${pts.map(p=>p.join(',')).join(' ')}" fill="none" stroke="${p.border}" stroke-width="1"/>`;
  }
  // axis lines and labels
  axes.forEach((ax,i)=>{
    const a=(-Math.PI/2) + i*(Math.PI*2/axes.length);
    const x2=cx+Math.cos(a)*maxR, y2=cy+Math.sin(a)*maxR;
    body += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="${p.border}" stroke-width="1"/>`;
    const lx=cx+Math.cos(a)*(maxR+24), ly=cy+Math.sin(a)*(maxR+24);
    body += `<text x="${lx}" y="${ly+4}" text-anchor="middle" style="font:500 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(ax.label)}</text>`;
  });
  // value polygon
  const vpts = axes.map((ax,i)=>{ const a=(-Math.PI/2) + i*(Math.PI*2/axes.length); const r=maxR*ax.v; return [cx+Math.cos(a)*r, cy+Math.sin(a)*r]; });
  body += `<polygon points="${vpts.map(p=>p.join(',')).join(' ')}" fill="${p.c3}" fill-opacity="0.18" stroke="${p.accent}" stroke-width="2" style="animation:fadeIn .8s ease 0.6s both"/>`;
  vpts.forEach((pt,i)=>{ body += `<rect x="${pt[0]-4}" y="${pt[1]-4}" width="8" height="8" rx="2" fill="${p.c4}" style="animation:popIn .3s ease ${(0.8+i*0.08).toFixed(2)}s both; transform-origin:${pt[0]}px ${pt[1]}px"/>`; });

  // right side: "now building" square checklist (real project names)
  const items = [
    {t:'Android apps (Compose / Material 3)', on:true},
    {t:'Web experiences (Next.js / React)', on:true},
    {t:'AI tools & automation', on:true},
    {t:'Open-source learning & forks', on:true},
    {t:'Bangla-first useful products', on:true},
  ];
  let rx=360, ry=96;
  body += `<text x="${rx}" y="${ry-10}" style="font:700 14px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}">Current focus (real)</text>`;
  items.forEach((it,i)=>{
    const y=ry + i*28;
    const delay=(0.4+i*0.12).toFixed(2);
    body += `<g style="animation:fadeIn .35s ease ${delay}s both">`;
    body += `<rect x="${rx}" y="${y}" width="16" height="16" rx="3" fill="${it.on?p.c3:p.empty}" stroke="${p.border}"/>`;
    if(it.on) body += `<text x="${rx+3}" y="${y+12}" style="font:700 11px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.bg}">✓</text>`;
    body += `<text x="${rx+26}" y="${y+12}" style="font:400 12px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(it.t)}</text>`;
    body += `</g>`;
  });

  // far right: mini contribution-style matrix accent
  let deco=''; const colors=[p.empty,p.c1,p.c2,p.c3,p.c4];
  for(let r=0;r<7;r++) for(let c=0;c<10;c++){
    const idx=(r*2+c*3+(r%3))%colors.length;
    const x=860+c*22, y=96+r*20;
    const delay=(0.6+(r*10+c)*0.02).toFixed(2);
    deco += `<rect x="${x}" y="${y}" width="15" height="14" rx="3" fill="${colors[idx]}" style="animation:popIn .25s ease ${delay}s both; transform-origin:${x+7}px ${y+7}px"/>`;
  }
  body += deco;
  body += `<text x="${rx}" y="${h-24}" class="small">Focus values are self-declared priorities (not GitHub metrics).</text>`;

  return `${frame(w,h,p,'Focus','what I build + where my energy goes')}
  ${body}
</svg>`;
}

async function main(){
  const stats = await fetchStats();
  console.log('Stats source:', stats.source);
  console.log('Stats:', JSON.stringify({totalStars:stats.totalStars,publicRepos:stats.publicRepos,followers:stats.followers,totalCommits:stats.totalCommits,totalPRs:stats.totalPRs,totalIssues:stats.totalIssues,totalContributions:stats.totalContributions,longestStreak:stats.longestStreak,currentStreak:stats.currentStreak,langs:(stats.topLanguages||[]).map(l=>l.name+':'+l.pct.toFixed(1))}));

  const cards = [
    ['header.svg',    (p)=>renderHeader(p, stats)],
    ['about.svg',     (p)=>renderAbout(p)],
    ['stack.svg',     (p)=>renderStack(p)],
    ['focus.svg',     (p)=>renderFocus(p, stats)],
    ['stats.svg',     (p)=>renderStats(p, stats)],
    ['languages.svg', (p)=>renderLanguages(p, stats)],
    ['streak.svg',    (p)=>renderStreak(p, stats)],
    ['projects.svg',  (p)=>renderProjects(p)],
    ['links.svg',     (p)=>renderLinks(p)],
    ['footer.svg',    (p)=>renderFooter(p, stats)],
  ];

  for(const [name, fn] of cards){
    fs.writeFileSync(path.join(OUT_DARK, name), fn(palettes.dark));
    fs.writeFileSync(path.join(OUT_LIGHT, name), fn(palettes.light));
    console.log('wrote', name);
  }

  fs.mkdirSync(path.join(__dirname,'..','assets'), {recursive:true});
  fs.writeFileSync(path.join(__dirname,'..','assets','stats.json'), JSON.stringify({generatedAt:new Date().toISOString(), source:stats.source, login:stats.login, publicRepos:stats.publicRepos, followers:stats.followers, following:stats.following, totalStars:stats.totalStars, totalForks:stats.totalForks, totalCommits:stats.totalCommits, totalPRs:stats.totalPRs, totalIssues:stats.totalIssues, totalContributions:stats.totalContributions, longestStreak:stats.longestStreak, currentStreak:stats.currentStreak, topLanguages:(stats.topLanguages||[]).map(({name,color,pct})=>({name,color,pct:+pct.toFixed(2)}))}, null, 2));
  console.log('wrote stats.json');
}

main().catch(e=>{ console.error(e); process.exit(1); });
