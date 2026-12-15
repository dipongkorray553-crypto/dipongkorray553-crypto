#!/usr/bin/env node
/**
 * Generates contribution-square SVG cards for the GitHub profile README.
 * Uses only data from the GitHub API (GITHUB_TOKEN) or local git/public profile facts.
 * No fake numbers: when stats are unavailable, cards show "data unavailable".
 */
const fs = require('fs');
const path = require('path');

const OWNER = process.env.GITHUB_OWNER || 'dipongkorray553-crypto';
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';
const OUT_DARK = path.join(__dirname, '..', 'assets', 'cards');
const OUT_LIGHT = path.join(__dirname, '..', 'assets', 'cards-light');

const palettes = {
  dark: {
    name: 'dark',
    bg: '#0d1117',
    bg2: '#161b22',
    border: '#30363d',
    text: '#e6edf3',
    muted: '#8b949e',
    empty: '#161b22',
    c1: '#0e4429', c2: '#006d32', c3: '#26a641', c4: '#39d353',
    accent: '#39d353',
    accent2: '#58a6ff',
    red: '#ff5f6d',
    purple: '#a371f7',
  },
  light: {
    name: 'light',
    bg: '#ffffff',
    bg2: '#f6f8fa',
    border: '#d0d7de',
    text: '#1f2328',
    muted: '#656d76',
    empty: '#ebedf0',
    c1: '#9be9a8', c2: '#40c463', c3: '#30a14e', c4: '#216e39',
    accent: '#1a7f37',
    accent2: '#0969da',
    red: '#cf222e',
    purple: '#8250df',
  }
};

function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }

function sq(x,y,s,fill,rx=2,cls='',style=''){
  return `<rect class="${cls}" x="${x}" y="${y}" width="${s}" height="${s}" rx="${rx}" fill="${fill}" style="${style}"/>`;
}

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
  const stats = { login: OWNER, name: 'Dipongkor Roy', bio:'', followers:0, following:0, publicRepos:0, totalStars:0, totalForks:0, yearsOnGitHub:0, contributions: null, totalCommits:null, totalPRs:null, totalIssues:null, contributedTo:null, topLanguages:[], longestStreak:0, currentStreak:0, totalContributions:0, weeks:[], source:'unavailable' };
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

  // stars/forks from public repos (paginated, capped)
  try {
    let page=1, stars=0, forks=0;
    while(page <= 3){
      const repos = await ghREST(`https://api.github.com/users/${OWNER}/repos?per_page=100&page=${page}&type=owner`);
      for(const r of repos){ if(!r.fork){ stars += r.stargazers_count||0; forks += r.forks_count||0; } }
      if(repos.length < 100) break;
      page++;
    }
    stats.totalStars = stars;
    stats.totalForks = forks;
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
            contributionCalendar {
              totalContributions
              weeks { contributionDays { contributionCount date contributionLevel } }
            }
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
      const u = data.user;
      const cc = u.contributionsCollection;
      stats.totalCommits = cc.totalCommitContributions + (cc.restrictedContributionsCount||0);
      stats.totalPRs = u.pullRequests.totalCount;
      stats.totalIssues = u.issues.totalCount;
      stats.contributedTo = u.repositoriesContributedTo.totalCount;
      stats.totalContributions = cc.contributionCalendar.totalContributions;
      stats.weeks = cc.contributionCalendar.weeks;
      // languages
      const langMap = new Map();
      let totalSize = 0;
      for(const repo of u.repositories.nodes){
        for(const e of repo.languages.edges){
          totalSize += e.size;
          const prev = langMap.get(e.node.name) || {name:e.node.name,color:e.node.color||'#8b949e',size:0};
          prev.size += e.size; langMap.set(e.node.name, prev);
        }
      }
      stats.topLanguages = [...langMap.values()].sort((a,b)=>b.size-a.size).slice(0,6).map(l=>({ ...l, pct: totalSize? (l.size/totalSize*100):0 }));
      // streaks
      const days = stats.weeks.flatMap(w=>w.contributionDays);
      let longest=0, cur=0, running=0;
      for(const d of days){ if(d.contributionCount>0){ running++; longest=Math.max(longest,running);} else running=0; }
      // current streak from end
      for(let i=days.length-1;i>=0;i--){ if(days[i].contributionCount>0) cur++; else if(i===days.length-1) continue; else break; }
      // better current streak: allow today to be empty if yesterday had contrib
      cur = 0;
      for(let i=days.length-1;i>=0;i--){
        if(days[i].contributionCount>0) cur++;
        else if(i===days.length-1) { /* today empty, keep checking */ }
        else break;
      }
      stats.longestStreak = longest;
      stats.currentStreak = cur;
      stats.source = 'github';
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

function cardFrame(w,h,p,title,subtitle){
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">
  <defs>
    <style>
      .title{font:700 18px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text};}
      .sub{font:400 12px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted};}
      .label{font:600 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted};}
      .val{font:700 22px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text};}
      .small{font:400 11px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted};}
      @keyframes popIn { 0%{transform:scale(0); opacity:0} 60%{transform:scale(1.15); opacity:1} 100%{transform:scale(1); opacity:1} }
      @keyframes fadeIn { from{opacity:0} to{opacity:1} }
      @keyframes barGrow { from{transform:scaleY(0)} to{transform:scaleY(1)} }
    </style>
  </defs>
  <rect x="0.5" y="0.5" width="${w-1}" height="${h-1}" rx="10" fill="${p.bg}" stroke="${p.border}"/>
  <text x="24" y="36" class="title">${esc(title)}</text>
  <text x="24" y="56" class="sub">${esc(subtitle)}</text>`;
}

function renderHeader(p, stats){
  const w=800,h=260;
  const name = 'DIPONGKOR';
  // 5x7 pixel font for block letters
  const font = {
    D:["11110","10001","10001","10001","10001","10001","11110"],
    I:["11111","00100","00100","00100","00100","00100","11111"],
    P:["11110","10001","10001","11110","10000","10000","10000"],
    O:["01110","10001","10001","10001","10001","10001","01110"],
    N:["10001","11001","10101","10011","10001","10001","10001"],
    G:["01110","10001","10000","10111","10001","10001","01110"],
    K:["10001","10010","10100","11000","10100","10010","10001"],
    R:["11110","10001","10001","11110","10100","10010","10001"],
    ' ':["000","000","000","000","000","000","000"],
  };
  const cell=8, gap=2;
  const letters = name.split('');
  // compute text grid width
  let textCols = 0;
  for(const ch of letters){ const g=font[ch]||font[' ']; textCols += g[0].length + 1; }
  textCols -= 1;
  const gridX = 320, gridY = 90;
  // background grid (contribution-like) on the left
  let bg = '';
  const cols=28, rows=14, bcell=7, bgap=2, bx=24, by=80;
  // deterministic pseudo-random from name
  let seed=42; function rnd(){ seed=(seed*1664525+1013904223)%4294967296; return seed/4294967296; }
  const levels=[p.empty,p.empty,p.empty,p.c1,p.c1,p.c2,p.c3,p.c4];
  for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
      const v=rnd();
      const color = levels[Math.floor(v*levels.length)];
      const delay = (r*cols+c)*0.01;
      bg += `<rect x="${bx+c*(bcell+bgap)}" y="${by+r*(bcell+bgap)}" width="${bcell}" height="${bcell}" rx="2" fill="${color}" style="animation:popIn .4s ease ${delay.toFixed(2)}s both; transform-origin:${bx+c*(bcell+bgap)+bcell/2}px ${by+r*(bcell+bgap)+bcell/2}px"/>`;
    }
  }
  // name as lit squares
  let nameSvg = '';
  let colOffset = 0;
  for(let li=0; li<letters.length; li++){
    const ch = letters[li];
    const g = font[ch] || font[' '];
    for(let r=0;r<g.length;r++){
      for(let c=0;c<g[r].length;c++){
        const on = g[r][c] === '1';
        const x = gridX + (colOffset + c)*(cell+gap);
        const y = gridY + r*(cell+gap);
        const delay = 0.8 + (colOffset + c)*0.04 + r*0.02;
        const fill = on ? p.c4 : p.empty;
        const anim = on ? `animation:popIn .35s ease ${delay.toFixed(2)}s both; transform-origin:${x+cell/2}px ${y+cell/2}px` : `opacity:0.35`;
        nameSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="${anim}"/>`;
      }
    }
    colOffset += g[0].length + 1;
  }
  // subtitle line as small squares spelling handle feel (dots)
  const handleY = gridY + 7*(cell+gap) + 18;
  let meta = '';
  meta += `<text x="${gridX}" y="${handleY}" class="sub">@${esc(OWNER)} · Bangladesh</text>`;
  meta += `<text x="${gridX}" y="${handleY+20}" class="sub" style="fill:${p.accent2}">Building with Code, Creativity &amp; AI</text>`;
  meta += `<text x="${gridX}" y="${handleY+42}" class="small">App Developer · Web Developer · AI Tools &amp; Automation Builder</text>`;

  return `${cardFrame(w,h,p,'','')}
  <g>${bg}</g>
  <g>${nameSvg}</g>
  ${meta}
  <text x="${w-24}" y="${h-16}" text-anchor="end" class="small" style="fill:${p.muted}">contribution-square profile</text>
</svg>`;
}

function renderAbout(p){
  const w=800,h=240;
  const lines = [
    {t:'const dipongkor = {', c:p.accent2},
    {t:'  name: "Dipongkor Roy",', c:p.text},
    {t:'  location: "Bangladesh",', c:p.text},
    {t:'  focus: ["Android", "Web", "AI automation"],', c:p.text},
    {t:'  builds: "practical apps, clean UI, useful tools",', c:p.text},
    {t:'  learning: "by building, improving by iteration",', c:p.text},
    {t:'};', c:p.accent2},
  ];
  let body = '';
  const x0=50, y0=88, lh=20;
  // vertical branch line
  body += `<line x1="36" y1="${y0-10}" x2="36" y2="${y0 + (lines.length-1)*lh + 6}" stroke="${p.c3}" stroke-width="2" stroke-dasharray="4 3"/>`;
  for(let i=0;i<lines.length;i++){
    const y=y0+i*lh;
    const delay=(0.4+i*0.35).toFixed(2);
    // commit dot
    body += `<circle cx="36" cy="${y-4}" r="4" fill="${i===lines.length-1?p.c4:p.c2}" style="animation:popIn .3s ease ${delay}s both; transform-origin:36px ${y-4}px"/>`;
    // line text revealed by clip-like fade
    body += `<text x="${x0}" y="${y}" class="sub" style="fill:${lines[i].c}; animation:fadeIn .4s ease ${delay}s both; font:400 13px ui-monospace,SFMono-Regular,Menlo,monospace">${esc(lines[i].t)}</text>`;
  }
  // decorative squares on right
  let deco='';
  const colors=[p.empty,p.c1,p.c2,p.c3,p.c4];
  for(let r=0;r<7;r++) for(let c=0;c<10;c++){
    const idx=(r*7+c*3)%colors.length;
    const delay=(1.2 + (r*10+c)*0.03).toFixed(2);
    deco += `<rect x="${560+c*20}" y="${80+r*20}" width="14" height="14" rx="3" fill="${colors[idx]}" style="animation:popIn .3s ease ${delay}s both; transform-origin:${567+c*20}px ${87+r*20}px"/>`;
  }
  return `${cardFrame(w,h,p,'About','git log --oneline dipongkor')}
  ${body}
  ${deco}
</svg>`;
}

function renderStack(p){
  const w=800,h=240;
  const items = [
    {name:'Kotlin', color:'#7F52FF'}, {name:'Android', color:'#3DDC84'}, {name:'Compose', color:'#4285F4'},
    {name:'TypeScript', color:'#3178C6'}, {name:'React', color:'#61DAFB'}, {name:'Next.js', color:p.text},
    {name:'Python', color:'#3776AB'}, {name:'Node.js', color:'#5FA04E'}, {name:'Firebase', color:'#FFCA28'},
    {name:'Supabase', color:'#3FCF8E'}, {name:'Git', color:'#F05032'}, {name:'Docker', color:'#2496ED'},
  ];
  let body='';
  const cols=6, bw=110, bh=38, gapX=16, gapY=16, x0=30, y0=82;
  items.forEach((it,i)=>{
    const col=i%cols, row=Math.floor(i/cols);
    const x=x0+col*(bw+gapX), y=y0+row*(bh+gapY);
    const delay=(0.2+i*0.12).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+bw/2}px ${y+bh/2}px">
      <rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="6" fill="${p.bg2}" stroke="${p.border}"/>
      <rect x="${x+10}" y="${y+12}" width="14" height="14" rx="3" fill="${it.color}" opacity="0.9"/>
      <text x="${x+32}" y="${y+24}" style="font:600 12px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}">${esc(it.name)}</text>
    </g>`;
  });
  return `${cardFrame(w,h,p,'Stack','tools I build with')}
  ${body}
</svg>`;
}

function renderStats(p, stats){
  const w=800,h=260;
  const metrics = [
    {label:'Commits (yr)', value: stats.totalCommits, color:p.c4},
    {label:'Pull requests', value: stats.totalPRs, color:p.accent2},
    {label:'Issues', value: stats.totalIssues, color:p.purple},
    {label:'Stars', value: stats.totalStars, color:'#f2cc60'},
    {label:'Public repos', value: stats.publicRepos, color:p.c3},
    {label:'Followers', value: stats.followers, color:p.red},
  ];
  const unavailable = stats.source === 'unavailable';
  let body='';
  if(unavailable){
    body += `<text x="24" y="110" class="sub">Stats unavailable right now (API rate limit). The daily Action will refresh this.</text>`;
  }
  const maxV = Math.max(1, ...metrics.map(m=> (typeof m.value==='number'?m.value:0)));
  const barW=80, barMaxH=110, baseY=220, x0=60, gap=45;
  metrics.forEach((m,i)=>{
    const v = (typeof m.value==='number') ? m.value : null;
    const hgt = v===null ? 8 : Math.max(8, Math.round((v/maxV)*barMaxH));
    const x = x0 + i*(barW+gap);
    const y = baseY - hgt;
    const delay=(0.3+i*0.15).toFixed(2);
    // tower blocks
    const blocks = Math.max(1, Math.floor(hgt/12));
    for(let b=0;b<blocks;b++){
      const by = baseY - (b+1)*12 + 2;
      const bdelay=(parseFloat(delay)+ (blocks-b)*0.06).toFixed(2);
      body += `<rect x="${x}" y="${by}" width="${barW}" height="9" rx="2" fill="${m.color}" opacity="${0.55 + 0.45*(b/blocks)}" style="animation:popIn .25s ease ${bdelay}s both; transform-origin:${x+barW/2}px ${by+5}px"/>`;
    }
    const display = v===null ? '—' : String(v);
    body += `<text x="${x+barW/2}" y="${y-10}" text-anchor="middle" style="font:700 16px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}; animation:fadeIn .4s ease ${(parseFloat(delay)+0.5).toFixed(2)}s both">${esc(display)}</text>`;
    body += `<text x="${x+barW/2}" y="${baseY+22}" text-anchor="middle" class="small">${esc(m.label)}</text>`;
  });
  const note = stats.source==='github' ? 'live from GitHub API' : (stats.source==='rest-only' ? 'partial (REST only)' : 'awaiting data');
  return `${cardFrame(w,h,p,'Stats',`numbers that matter · ${note}`)}
  ${body}
</svg>`;
}

function renderLanguages(p, stats){
  const w=800,h=220;
  let body='';
  const langs = stats.topLanguages && stats.topLanguages.length ? stats.topLanguages : null;
  if(!langs){
    body += `<text x="24" y="110" class="sub">Language data unavailable (needs GraphQL token). Daily Action will refresh.</text>`;
    // decorative neutral grid
    for(let i=0;i<100;i++){
      const col=i%20, row=Math.floor(i/20);
      body += sq(40+col*34, 90+row*18, 12, p.empty, 3);
    }
    return `${cardFrame(w,h,p,'Languages','100 squares = 100% of code (sample unavailable)')}${body}</svg>`;
  }
  // build 100 squares
  const squares = [];
  for(const l of langs){
    const n = Math.max(0, Math.round(l.pct));
    for(let i=0;i<n;i++) squares.push(l);
  }
  while(squares.length < 100) squares.push(langs[langs.length-1]);
  if(squares.length > 100) squares.length = 100;
  // grid 25x4
  const colsN=25, cell=18, gap=6, x0=40, y0=88;
  squares.forEach((l,i)=>{
    const col=i%colsN, row=Math.floor(i/colsN);
    const x=x0+col*(cell+gap), y=y0+row*(cell+gap);
    const delay=(0.2+i*0.015).toFixed(2);
    body += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${esc(l.color||p.c3)}" style="animation:popIn .25s ease ${delay}s both; transform-origin:${x+cell/2}px ${y+cell/2}px"><title>${esc(l.name)}</title></rect>`;
  });
  // legend
  let lx=40, ly=200;
  langs.slice(0,5).forEach((l,i)=>{
    body += `<rect x="${lx}" y="${ly-10}" width="10" height="10" rx="2" fill="${esc(l.color||p.c3)}"/>`;
    body += `<text x="${lx+16}" y="${ly}" class="small">${esc(l.name)} ${l.pct.toFixed(1)}%</text>`;
    lx += 140;
  });
  return `${cardFrame(w,h,p,'Languages','100 squares = 100% of public code (by repo size)')}
  ${body}
</svg>`;
}

function renderStreak(p, stats){
  const w=800,h=240;
  let body='';
  const weeks = stats.weeks || [];
  if(!weeks.length){
    body += `<text x="24" y="110" class="sub">Contribution calendar unavailable (needs GraphQL token). Daily Action will refresh.</text>`;
    // placeholder grid
    for(let c=0;c<53;c++) for(let r=0;r<7;r++) body += sq(40+c*13, 90+r*13, 10, p.empty, 2);
    return `${cardFrame(w,h,p,'Streak','contribution year')}${body}</svg>`;
  }
  const cell=11, gap=2, x0=40, y0=95;
  // find longest streak day set
  const daysFlat = weeks.flatMap(w=>w.contributionDays);
  // compute longest streak indices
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
      const base = levelColor(d.contributionLevel, p);
      const fill = inBest ? p.c4 : base;
      const delay = (0.2 + wi*0.01).toFixed(2);
      const stroke = inBest ? ` stroke="${p.accent}" stroke-width="0.6"` : '';
      body += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}"${stroke} style="animation:popIn .2s ease ${delay}s both; transform-origin:${x+cell/2}px ${y+cell/2}px"><title>${esc(d.date)}: ${d.contributionCount} contributions${inBest?' (longest streak)':''}</title></rect>`;
      dayIndex++;
    });
  });
  // labels
  body += `<text x="${x0}" y="${y0+7*(cell+gap)+18}" class="small">Longest streak: <tspan style="fill:${p.accent}; font-weight:700">${stats.longestStreak} days</tspan> · Current streak: <tspan style="fill:${p.accent2}; font-weight:700">${stats.currentStreak} days</tspan> · Total: ${stats.totalContributions} contributions (last year)</text>`;
  // legend
  const lx = w-160, ly=y0+7*(cell+gap)+18;
  body += `<text x="${lx-30}" y="${ly}" class="small">Less</text>`;
  [p.empty,p.c1,p.c2,p.c3,p.c4].forEach((c,i)=>{ body += sq(lx+i*14, ly-10, 10, c, 2); });
  body += `<text x="${lx+74}" y="${ly}" class="small">More</text>`;
  return `${cardFrame(w,h,p,'Streak','your year of contributions · longest streak highlighted')}
  ${body}
</svg>`;
}

function renderProjects(p){
  const w=800,h=250;
  const projects = [
    {name:'JANAPAD-USER', desc:'Bengali community app prototype (Android WebView shell).', lang:'Android', color:'#3DDC84', url:'https://github.com/dipongkorray553-crypto/JANAPAD-USER'},
    {name:'janapad-user2', desc:'Community app for Patgram: posts, donors, jobs, moderation.', lang:'Kotlin', color:'#7F52FF', url:'https://github.com/dipongkorray553-crypto/janapad-user2'},
    {name:'janapad-admin', desc:'Admin console for content approval, notices, reports.', lang:'Kotlin', color:'#7F52FF', url:'https://github.com/dipongkorray553-crypto/janapad-admin'},
    {name:'dipongkor-portfolio', desc:'Portfolio of public work and credited upstream references.', lang:'Web', color:'#58a6ff', url:'https://github.com/dipongkorray553-crypto/dipongkor-portfolio'},
  ];
  let body='';
  const cols=2, cw=360, ch=70, gapX=24, gapY=16, x0=28, y0=82;
  projects.forEach((pr,i)=>{
    const col=i%cols, row=Math.floor(i/cols);
    const x=x0+col*(cw+gapX), y=y0+row*(ch+gapY);
    const delay=(0.2+i*0.15).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+cw/2}px ${y+ch/2}px">`;
    body += `<rect x="${x}" y="${y}" width="${cw}" height="${ch}" rx="8" fill="${p.bg2}" stroke="${p.border}"/>`;
    body += `<rect x="${x+14}" y="${y+14}" width="12" height="12" rx="3" fill="${pr.color}"/>`;
    body += `<text x="${x+34}" y="${y+25}" style="font:700 13px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.accent2}">${esc(pr.name)}</text>`;
    body += `<text x="${x+34}" y="${y+45}" style="font:400 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(pr.desc)}</text>`;
    body += `<text x="${x+34}" y="${y+60}" style="font:400 10px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">● ${esc(pr.lang)}</text>`;
    body += `</g>`;
  });
  return `${cardFrame(w,h,p,'Projects','real public repos')}
  ${body}
</svg>`;
}

function renderLinks(p){
  const w=800,h=130;
  const links = [
    {label:'GitHub', sub:'@dipongkorray553-crypto', url:'https://github.com/dipongkorray553-crypto', color:p.text},
    {label:'Instagram', sub:'@dipongkor135', url:'https://instagram.com/dipongkor135', color:'#E1306C'},
    {label:'Issues', sub:'collaborate / questions', url:'https://github.com/dipongkorray553-crypto/dipongkorray553-crypto/issues', color:p.accent2},
    {label:'Portfolio', sub:'dipongkor-portfolio', url:'https://github.com/dipongkorray553-crypto/dipongkor-portfolio', color:p.c4},
  ];
  let body='';
  const bw=170, bh=50, gap=18, x0=28, y0=72;
  links.forEach((l,i)=>{
    const x=x0+i*(bw+gap), delay=(0.2+i*0.12).toFixed(2);
    body += `<g style="animation:popIn .35s ease ${delay}s both; transform-origin:${x+bw/2}px ${y0+bh/2}px">`;
    body += `<rect x="${x}" y="${y0}" width="${bw}" height="${bh}" rx="8" fill="${p.bg2}" stroke="${p.border}"/>`;
    body += `<rect x="${x+12}" y="${y0+18}" width="14" height="14" rx="3" fill="${l.color}" opacity="0.9"/>`;
    body += `<text x="${x+34}" y="${y0+24}" style="font:700 12px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.text}">${esc(l.label)}</text>`;
    body += `<text x="${x+34}" y="${y0+40}" style="font:400 9px ui-monospace,SFMono-Regular,Menlo,monospace; fill:${p.muted}">${esc(l.sub)}</text>`;
    body += `</g>`;
  });
  return `${cardFrame(w,h,p,'Links','find me here')}
  ${body}
</svg>`;
}

function renderFooter(p){
  const w=800,h=120;
  // progress bar of squares
  let bar='';
  const total=40, filled=40;
  for(let i=0;i<total;i++){
    const x=40+i*18; const y=72;
    const on=i<filled;
    const delay=(0.2+i*0.04).toFixed(2);
    bar += `<rect x="${x}" y="${y}" width="12" height="12" rx="3" fill="${on?p.c3:p.empty}" style="animation:popIn .2s ease ${delay}s both; transform-origin:${x+6}px ${y+6}px"/>`;
  }
  const msgDelay=(0.2+total*0.04+0.2).toFixed(2);
  bar += `<text x="40" y="105" class="sub" style="animation:fadeIn .4s ease ${msgDelay}s both; fill:${p.accent}">✓ Everything up-to-date · built with code, creativity &amp; AI</text>`;
  return `${cardFrame(w,h,p,'Status','all systems green')}
  ${bar}
</svg>`;
}

async function main(){
  const stats = await fetchStats();
  console.log('Stats source:', stats.source);
  console.log('Stats:', JSON.stringify({totalStars:stats.totalStars,publicRepos:stats.publicRepos,followers:stats.followers,totalCommits:stats.totalCommits,totalPRs:stats.totalPRs,totalIssues:stats.totalIssues,totalContributions:stats.totalContributions,longestStreak:stats.longestStreak,currentStreak:stats.currentStreak,langs:stats.topLanguages.map(l=>l.name+':'+l.pct.toFixed(1))}));

  const cards = [
    ['header.svg', renderHeader],
    ['about.svg', (p)=>renderAbout(p)],
    ['stack.svg', (p)=>renderStack(p)],
    ['stats.svg', (p)=>renderStats(p, stats)],
    ['languages.svg', (p)=>renderLanguages(p, stats)],
    ['streak.svg', (p)=>renderStreak(p, stats)],
    ['projects.svg', (p)=>renderProjects(p)],
    ['links.svg', (p)=>renderLinks(p)],
    ['footer.svg', (p)=>renderFooter(p)],
  ];

  for(const [name, fn] of cards){
    fs.writeFileSync(path.join(OUT_DARK, name), fn(palettes.dark));
    fs.writeFileSync(path.join(OUT_LIGHT, name), fn(palettes.light));
    console.log('wrote', name);
  }

  // write stats json for debugging/transparency
  fs.mkdirSync(path.join(__dirname,'..','assets'), {recursive:true});
  fs.writeFileSync(path.join(__dirname,'..','assets','stats.json'), JSON.stringify({generatedAt:new Date().toISOString(), source:stats.source, login:stats.login, publicRepos:stats.publicRepos, followers:stats.followers, following:stats.following, totalStars:stats.totalStars, totalForks:stats.totalForks, totalCommits:stats.totalCommits, totalPRs:stats.totalPRs, totalIssues:stats.totalIssues, totalContributions:stats.totalContributions, longestStreak:stats.longestStreak, currentStreak:stats.currentStreak, topLanguages:stats.topLanguages.map(({name,color,pct})=>({name,color,pct:+pct.toFixed(2)}))}, null, 2));
  console.log('wrote stats.json');
}

main().catch(e=>{ console.error(e); process.exit(1); });
