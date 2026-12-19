(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("mazeCanvas"), ctx = canvas.getContext("2d");
  const LEVELS = [
    { name:"First Steps", size:9, time:90, orbs:3 },
    { name:"Crossroads", size:11, time:105, orbs:4 },
    { name:"The Switchback", size:13, time:120, orbs:5 },
    { name:"Deep Current", size:15, time:135, orbs:6 },
    { name:"The Final Run", size:17, time:150, orbs:7 }
  ];
  const TIPS = ["Every move is a decision. Plan your route before you rush.","A short route is useful, but an orb can make a detour worthwhile.","Dead ends are part of learning. Adapt your strategy and try again.","Your current position is your state. Your next direction is your action.","A good policy balances rewards with the cost of extra moves."];
  const state = { level:0, score:0, best:Number(localStorage.getItem("rlMazeBest")||0), moves:0, lives:3, time:90, remaining:90, maze:[], rows:0, cols:0, player:{r:0,c:0}, goal:{r:0,c:0}, orbs:[], collected:0, active:false, paused:false, ended:false, sound:true, lastTick:0, timer:null, toastTimer:null, bumpFlash:0 };
  let cell=24, offsetX=0, offsetY=0, animFrom=null, animTo=null, animStart=0, animFrame=0;

  function sound(freq=440,duration=.07,type="sine",gain=.035){ if(!state.sound)return; try{const AC=window.AudioContext||window.webkitAudioContext;const ac=sound.ac||(sound.ac=new AC());const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain,ac.currentTime);g.gain.exponentialRampToValueAtTime(.001,ac.currentTime+duration);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+duration);}catch(e){} }
  function showToast(msg){const el=$("toast");el.textContent=msg;el.classList.add("show");clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>el.classList.remove("show"),1100);}
  function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;}
  function generateMaze(n){
    const grid=Array.from({length:n},()=>Array(n).fill(1));
    const stack=[[0,0]];grid[0][0]=0;
    while(stack.length){const [r,c]=stack[stack.length-1];const dirs=shuffle([[0,2],[0,-2],[2,0],[-2,0]]);let moved=false;
      for(const [dr,dc] of dirs){const nr=r+dr,nc=c+dc;if(nr>=0&&nc>=0&&nr<n&&nc<n&&grid[nr][nc]===1){grid[r+dr/2][c+dc/2]=0;grid[nr][nc]=0;stack.push([nr,nc]);moved=true;break;}}
      if(!moved)stack.pop();
    }
    return grid;
  }
  function reachableCells(grid){const found=[],q=[[0,0]],seen=new Set(["0,0"]);for(let i=0;i<q.length;i++){const [r,c]=q[i];found.push([r,c]);for(const [dr,dc] of [[1,0],[-1,0],[0,1],[0,-1]]){const nr=r+dr,nc=c+dc,k=nr+","+nc;if(nr>=0&&nc>=0&&nr<grid.length&&nc<grid.length&&grid[nr][nc]===0&&!seen.has(k)){seen.add(k);q.push([nr,nc]);}}}return found;}
  function buildLevel(){
    const cfg=LEVELS[state.level];state.maze=generateMaze(cfg.size);state.rows=cfg.size;state.cols=cfg.size;state.player={r:0,c:0};state.goal={r:cfg.size-1,c:cfg.size-1};
    const cells=reachableCells(state.maze).filter(([r,c])=>!(r===0&&c===0)&&!(r===cfg.size-1&&c===cfg.size-1));
    shuffle(cells);state.orbs=cells.slice(0,cfg.orbs).map(([r,c])=>({r,c,taken:false}));state.collected=0;state.moves=0;state.time=cfg.time;state.remaining=cfg.time;state.lives=3;state.active=false;state.paused=false;state.ended=false;animFrom=animTo=null;
    $("levelName").innerHTML=String(state.level+1).padStart(2,"0")+" <i>/ 05</i>";$("missionText").textContent=cfg.name;$("progressText").textContent=(state.level+1)+" of 5";$("progressFill").style.width=((state.level+1)/5*100)+"%";$("tipText").textContent=TIPS[state.level];$("stageHint").style.display="flex";updateUI();resizeCanvas();
  }
  function resizeCanvas(){const rect=canvas.getBoundingClientRect();const dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.max(1,Math.floor(rect.width*dpr));canvas.height=Math.max(1,Math.floor(rect.height*dpr));ctx.setTransform(dpr,0,0,dpr,0,0);const w=rect.width,h=rect.height;cell=Math.min((w-36)/state.cols,(h-36)/state.rows);offsetX=(w-cell*state.cols)/2;offsetY=(h-cell*state.rows)/2;draw();}
  function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r);}
  function draw(){
    if(!state.maze.length)return;const w=canvas.clientWidth,h=canvas.clientHeight;ctx.clearRect(0,0,w,h);
    ctx.fillStyle="#090f20";ctx.fillRect(0,0,w,h);
    const totalW=cell*state.cols,totalH=cell*state.rows;
    ctx.save();ctx.translate(offsetX,offsetY);
    ctx.strokeStyle="rgba(94,128,180,.055)";ctx.lineWidth=1;
    for(let x=0;x<=state.cols;x++){ctx.beginPath();ctx.moveTo(x*cell,0);ctx.lineTo(x*cell,totalH);ctx.stroke();}
    for(let y=0;y<=state.rows;y++){ctx.beginPath();ctx.moveTo(0,y*cell);ctx.lineTo(totalW,y*cell);ctx.stroke();}
    for(let r=0;r<state.rows;r++)for(let c=0;c<state.cols;c++)if(state.maze[r][c]===1){const x=c*cell,y=r*cell;ctx.fillStyle="#1c2942";roundedRect(x+1.5,y+1.5,cell-3,cell-3,Math.max(3,cell*.13));ctx.fill();ctx.strokeStyle="rgba(128,155,205,.12)";ctx.stroke();}
    // portal
    const gx=(state.goal.c+.5)*cell,gy=(state.goal.r+.5)*cell;ctx.save();ctx.shadowBlur=16;ctx.shadowColor="#51e4e8";ctx.strokeStyle="#51e4e8";ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(gx,gy,cell*.27,cell*.36,0,0,Math.PI*2);ctx.stroke();ctx.fillStyle="rgba(81,228,232,.15)";ctx.fill();ctx.restore();
    // energy orbs
    for(const orb of state.orbs)if(!orb.taken){const x=(orb.c+.5)*cell,y=(orb.r+.5)*cell;ctx.save();ctx.shadowBlur=12;ctx.shadowColor="#b8ff6a";ctx.fillStyle="#b8ff6a";ctx.beginPath();ctx.arc(x,y,Math.max(2.5,cell*.12),0,Math.PI*2);ctx.fill();ctx.restore();ctx.fillStyle="rgba(255,255,255,.7)";ctx.beginPath();ctx.arc(x-cell*.035,y-cell*.04,Math.max(1,cell*.035),0,Math.PI*2);ctx.fill();}
    // player interpolation
    let pr=state.player.r,pc=state.player.c;
    if(animFrom&&animTo){const t=Math.min(1,(performance.now()-animStart)/105);const e=1-Math.pow(1-t,3);pr=animFrom.r+(animTo.r-animFrom.r)*e;pc=animFrom.c+(animTo.c-animFrom.c)*e;if(t<1)animFrame=requestAnimationFrame(draw);else{animFrom=animTo=null;}}
    const px=(pc+.5)*cell,py=(pr+.5)*cell;ctx.save();ctx.shadowBlur=18;ctx.shadowColor="#a889ff";ctx.fillStyle="#a889ff";ctx.beginPath();ctx.arc(px,py,cell*.27,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle="#f7f3ff";ctx.beginPath();ctx.arc(px-cell*.065,py-cell*.055,cell*.065,0,Math.PI*2);ctx.fill();ctx.restore();
    ctx.restore();
  }
  function updateUI(){
    $("scoreValue").textContent=String(state.score).padStart(4,"0");$("bestValue").textContent=String(state.best).padStart(4,"0");$("timeValue").textContent=formatTime(state.remaining);$("movesValue").textContent=String(state.moves).padStart(3,"0");$("livesValue").textContent="♥ ".repeat(state.lives).trim()||"—";$("orbCount").textContent=state.collected+" / "+state.orbs.length;$("orbFill").style.width=(state.orbs.length?state.collected/state.orbs.length*100:0)+"%";
    $("timeValue").classList.toggle("danger",state.remaining<=15);
  }
  function formatTime(s){return String(Math.floor(s/60)).padStart(2,"0")+":"+String(Math.max(0,s%60)).padStart(2,"0");}
  function overlay(mode,title,text,button,symbol="✦",eyebrow="MISSION UPDATE"){
    $("overlaySymbol").textContent=symbol;$("overlayEyebrow").textContent=eyebrow;$("overlayTitle").textContent=title;$("overlayText").textContent=text;$("overlayAction").innerHTML=button+' <span>↗</span>';$("stageOverlay").classList.remove("hidden");$("stageOverlay").dataset.mode=mode;
  }
  function hideOverlay(){$("stageOverlay").classList.add("hidden");}
  function startGame(){if(state.ended)buildLevel();state.active=true;state.paused=false;hideOverlay();$("pauseLabel").textContent="PAUSE";$("pauseIcon").textContent="Ⅱ";$("stageHint").style.display=window.innerWidth>650?"flex":"none";if(!state.timer)state.timer=setInterval(tick,1000);sound(520,.08);}
  function tick(){if(!state.active||state.paused||state.ended)return;state.remaining--;updateUI();if(state.remaining<=0){finishGame(false,"Time ran out!");}}
  function move(dir){
    if(!state.active||state.paused||state.ended)return;const delta={up:[-1,0],down:[1,0],left:[0,-1],right:[0,1]}[dir];if(!delta)return;
    const nr=state.player.r+delta[0],nc=state.player.c+delta[1];
    if(nr<0||nc<0||nr>=state.rows||nc>=state.cols||state.maze[nr][nc]===1){state.score=Math.max(0,state.score-5);state.lives--;state.bumpFlash=1;showToast("WALL BUMP  −5 POINTS");sound(115,.12,"square",.025);updateUI();draw();if(state.lives<=0)finishGame(false,"No lives remaining.");return;}
    animFrom={...state.player};state.player={r:nr,c:nc};animTo={...state.player};animStart=performance.now();cancelAnimationFrame(animFrame);animFrame=requestAnimationFrame(draw);
    state.moves++;state.score=Math.max(0,state.score-1);
    const orb=state.orbs.find(o=>!o.taken&&o.r===nr&&o.c===nc);if(orb){orb.taken=true;state.collected++;state.score+=25;showToast("+25  ENERGY ORB");sound(740,.1,"sine",.04);}
    if(nr===state.goal.r&&nc===state.goal.c){state.score+=100+Math.max(0,state.remaining);sound(880,.15);updateUI();draw();setTimeout(()=>finishLevel(),140);return;}
    updateUI();
  }
  function finishLevel(){
    state.active=false;state.ended=true;if(state.timer){clearInterval(state.timer);state.timer=null;}saveBest();updateUI();
    if(state.level===LEVELS.length-1){overlay("victory","Maze mastered!","You cleared all five levels. Final score: "+state.score+". Your exploration strategy paid off!","PLAY AGAIN","🏆","ALL LEVELS COMPLETE");}
    else{overlay("level","Level complete!","Great route! You earned "+(100+state.remaining)+" portal points. Get ready for a tougher maze.","NEXT LEVEL","✦","CHECKPOINT REACHED");}
  }
  function finishGame(won,message){state.active=false;state.paused=false;state.ended=true;if(state.timer){clearInterval(state.timer);state.timer=null;}saveBest();updateUI();overlay("gameover",won?"You escaped!":"Run ended",message+" Your score: "+state.score+". Try a new route and beat your best.","TRY AGAIN","↻","GAME OVER");sound(170,.25,"triangle",.03);}
  function saveBest(){if(state.score>state.best){state.best=state.score;localStorage.setItem("rlMazeBest",String(state.best));}}
  function togglePause(){if(state.ended)return;if(!state.active){startGame();return;}state.paused=!state.paused;if(state.paused){overlay("pause","Take a breather.","The maze is paused. Your timer is stopped. Ready when you are.","RESUME","Ⅱ","PAUSED");$("pauseLabel").textContent="RESUME";$("pauseIcon").textContent="▶";}else{hideOverlay();$("pauseLabel").textContent="PAUSE";$("pauseIcon").textContent="Ⅱ";} }
  function restart(){if(state.timer){clearInterval(state.timer);state.timer=null;}buildLevel();overlay("ready","The maze awaits.","Navigate the corridors, collect energy orbs, and find the glowing exit.","PLAY NOW","✦","READY, EXPLORER?");}
  function nextLevel(){if(state.level===LEVELS.length-1){state.level=0;state.score=0;}else state.level++;if(state.timer){clearInterval(state.timer);state.timer=null;}buildLevel();startGame();}
  $("overlayAction").addEventListener("click",()=>{const mode=$("stageOverlay").dataset.mode;if(mode==="level"||mode==="victory")nextLevel();else if(mode==="pause")togglePause();else if(mode==="gameover"){state.level=0;state.score=0;buildLevel();startGame();}else startGame();});
  $("pauseBtn").addEventListener("click",togglePause);$("restartBtn").addEventListener("click",restart);
  $("soundToggle").addEventListener("click",()=>{state.sound=!state.sound;$("soundToggle").classList.toggle("muted",!state.sound);$("soundToggle").textContent=state.sound?"♫":"♪";if(state.sound)sound(600,.07);});
  const keyMap={ArrowUp:"up",w:"up",W:"up",ArrowDown:"down",s:"down",S:"down",ArrowLeft:"left",a:"left",A:"left",ArrowRight:"right",d:"right",D:"right"};
  window.addEventListener("keydown",e=>{if(keyMap[e.key]){e.preventDefault();move(keyMap[e.key]);}else if(e.key===" "){e.preventDefault();togglePause();}});
  document.querySelectorAll("[data-dir]").forEach(btn=>{const go=e=>{e.preventDefault();move(btn.dataset.dir);};btn.addEventListener("pointerdown",go);});
  window.addEventListener("resize",resizeCanvas);
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&state.active&&!state.paused)togglePause();});
  buildLevel();overlay("ready","The maze awaits.","Navigate the corridors, collect energy orbs, and find the glowing exit.","PLAY NOW","✦","READY, EXPLORER?");
})();