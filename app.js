(() => {
  const boardEl = document.getElementById('board');
  const turnText = document.getElementById('turnText');
  const turnDot = document.getElementById('turnDot');
  const scoreO = document.getElementById('scoreO');
  const scoreX = document.getElementById('scoreX');
  const scoreD = document.getElementById('scoreD');
  const undoBtn = document.getElementById('undoBtn');
  const resetAllBtn = document.getElementById('resetAllBtn');
  const newRoundBtn = document.getElementById('newRoundBtn');
  const modeSelect = document.getElementById('mode');
  const startSelect = document.getElementById('start');
  const themeSelect = document.getElementById('theme');
  const animationsCheckbox = document.getElementById('animations');
  const soundToggle = document.getElementById('soundToggle');
  const aiSymbolSelect = document.getElementById('aiSymbol');
  const winPath = document.getElementById('winPath');
  const winSVG = document.getElementById('winLine');
  const confettiCanvas = document.getElementById('confetti');
  const confettiCtx = confettiCanvas.getContext('2d');
  const loadingScreen = document.getElementById('loading');

  let cells = Array(9).fill('');
  let current = 'O';
  let history = [];
  let locked = false;
  let scores = { O: 0, X: 0, D: 0 };
  let soundOn = true;

  const winPatterns = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  let audioCtx = null;

  function getAudioCtx(){if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();return audioCtx}

  const LS_SCORES = 'ttt_scores_v2';
  const LS_SETTINGS = 'ttt_settings_v2';

  function saveState(){
    try {
      localStorage.setItem(LS_SCORES, JSON.stringify(scores));
      const settings = {mode: modeSelect.value,start: startSelect.value,theme: themeSelect.value,animations: animationsCheckbox.checked,aiSymbol: aiSymbolSelect.value};
      localStorage.setItem(LS_SETTINGS, JSON.stringify(settings));
    } catch(e){}
  }

  function loadState(){
    try{
      const s = JSON.parse(localStorage.getItem(LS_SCORES));
      if(s && typeof s === 'object') scores = Object.assign(scores, s);
      const settings = JSON.parse(localStorage.getItem(LS_SETTINGS));
      if(settings){
        if(settings.mode) modeSelect.value = settings.mode;
        if(settings.start) startSelect.value = settings.start;
        if(settings.theme) themeSelect.value = settings.theme;
        if(typeof settings.animations === 'boolean') animationsCheckbox.checked = settings.animations;
        if(settings.aiSymbol) aiSymbolSelect.value = settings.aiSymbol;
      }
    }catch(e){}
  }

  function createBoard(){
    boardEl.innerHTML = '';
    for(let i=0;i<9;i++){
      const cell = document.createElement('div');
      cell.className = 'cell';
      cell.setAttribute('role','gridcell');
      cell.setAttribute('tabindex','0');
      cell.dataset.index = i;
      cell.addEventListener('click', () => handleMove(i));
      cell.addEventListener('keydown', (e) => {if(e.key === 'Enter' || e.key === ' ') { e.preventDefault(); handleMove(i); }});
      boardEl.appendChild(cell);
    }
  }

  function render(){
    const nodes = boardEl.querySelectorAll('.cell');
    nodes.forEach((n, i) => {
      n.classList.remove('o','x','win');
      n.textContent = '';
      if(cells[i]) {
        n.classList.add(cells[i].toLowerCase());
        n.textContent = cells[i];
      }
    });
    turnText.textContent = locked ? 'Game Over' : `${current}'s turn`;
    turnDot.className = 'turn-dot ' + (current === 'O' ? 'turn-o' : 'turn-x');
    scoreO.textContent = scores.O;
    scoreX.textContent = scores.X;
    scoreD.textContent = scores.D;
    saveState();
  }

  function handleMove(i){
    if(locked) return;
    if(cells[i]) return;
    cells[i] = current;
    history.push(i);
    playSound('click');
    animateCell(i);
    const res = checkWin();
    render();
    if(res) return;
    togglePlayer();
    render();
    if(modeSelect.value.startsWith('pvc') && aiSymbolSelect.value !== 'none' && current === aiSymbolSelect.value){
      setTimeout(() => {
        if(modeSelect.value === 'pvc-easy'){computerRandom()} else {computerHard()}
      }, 300);
    }
  }

  function togglePlayer(){current = current === 'O' ? 'X' : 'O'}

  function checkWin(){
    for(const p of winPatterns){
      const [a,b,c] = p;
      if(cells[a] && cells[a] === cells[b] && cells[b] === cells[c]){
        locked = true;
        highlightWin(p);
        scores[cells[a]] += 1;
        playSound('win');
        confettiBurst();
        saveState();
        return { winner: cells[a], pattern: p };
      }
    }
    if(cells.every(Boolean)){
      locked = true;
      scores.D += 1;
      playSound('draw');
      saveState();
      return { draw: true };
    }
    return null;
  }

  function highlightWin(pattern){
    pattern.forEach(i => {
      const node = boardEl.querySelector(`[data-index='${i}']`);
      if(node) node.classList.add('win');
    });
    drawWinLine(pattern);
  }

  const cellCenters = [[16.66, 16.66],[50, 16.66],[83.33,16.66],[16.66,50],[50,50],[83.33,50],[16.66,83.33],[50,83.33],[83.33,83.33]];

  function drawWinLine(pattern){
    const [a,b,c] = pattern;
    const start = cellCenters[a];
    const end = cellCenters[c];
    const w = 300, h = 300;
    const sx = (start[0]/100) * w, sy = (start[1]/100) * h;
    const ex = (end[0]/100) * w, ey = (end[1]/100) * h;
    const d = `M ${sx} ${sy} L ${ex} ${ey}`;
    winPath.setAttribute('d', d);
    winPath.style.transition = 'none';
    winPath.style.stroke = getComputedStyle(document.documentElement).getPropertyValue('--gold') || '#ffff00';
    winPath.style.strokeDasharray = 1000;
    winPath.style.strokeDashoffset = 1000;
    requestAnimationFrame(() => {
      winPath.style.transition = 'stroke-dashoffset 700ms cubic-bezier(.2,.9,.2,1)';
      winPath.style.strokeDashoffset = 0;
    });
    setTimeout(() => { winPath.style.transition = 'opacity 600ms'; winPath.style.opacity = 0; }, 1400);
    setTimeout(()=> { winPath.setAttribute('d',''); winPath.style.opacity = 1; }, 2200);
  }

  function animateCell(i){
    if(!animationsCheckbox.checked) return;
    const node = boardEl.querySelector(`[data-index='${i}']`);
    if(!node) return;
    node.animate([
      { transform: 'scale(.6)', opacity: 0 },
      { transform: 'scale(1.08)', opacity: 1 },
      { transform: 'scale(1)' }
    ], { duration: 380, easing: 'cubic-bezier(.2,.9,.2,1)' });
  }

  function computerRandom(){
    if(locked) return;
    const empty = cells.map((c,i) => c?null:i).filter(Number.isInteger);
    if(empty.length === 0) return;
    const choice = empty[Math.floor(Math.random() * empty.length)];
    handleMove(choice);
  }

  function computerHard(){
    if(locked) return;
    const ai = aiSymbolSelect.value;
    const best = minimax(cells.slice(), ai);
    if(best && Number.isInteger(best.index)){
      handleMove(best.index);
    } else {
      computerRandom();
    }
  }

  function evaluate(state){
    for(const p of winPatterns){
      const [a,b,c] = p;
      if(state[a] && state[a] === state[b] && state[b] === state[c]) return state[a];
    }
    return null;
  }

  function minimax(boardState, player){
    const avail = boardState.map((c,i) => c?null:i).filter(Number.isInteger);
    const winner = evaluate(boardState);
    if(winner === aiSymbolSelect.value) return { score: 10 };
    if(winner && winner !== aiSymbolSelect.value) return { score: -10 };
    if(avail.length === 0) return { score: 0 };
    const moves = [];
    for(const i of avail){
      const move = { index: i };
      boardState[i] = player;
      const result = minimax(boardState, player === 'X' ? 'O' : 'X');
      move.score = result.score;
      boardState[i] = '';
      moves.push(move);
    }
    let bestMove = null;
    if(player === aiSymbolSelect.value){
      let best = -Infinity;
      for(const m of moves) if(m.score > best){ best = m.score; bestMove = m; }
    } else {
      let best = Infinity;
      for(const m of moves) if(m.score < best){ best = m.score; bestMove = m; }
    }
    return bestMove;
  }

  undoBtn.addEventListener('click', () => {
    if(history.length === 0 || locked) return;
    const last = history.pop();
    cells[last] = '';
    current = current === 'O' ? 'X' : 'O';
    render();
  });

  newRoundBtn.addEventListener('click', () => {resetBoard(false)});

  resetAllBtn.addEventListener('click', () => {
    scores = { O: 0, X: 0, D: 0 };
    saveState();
    resetBoard(true);
  });

  soundToggle.addEventListener('click', () => {
    soundOn = !soundOn;
    soundToggle.textContent = soundOn ? '🔊 Sound' : '🔇 Muted';
  });

  window.addEventListener('keydown', (e) => {
    if(e.key >= '1' && e.key <= '9'){
      const idx = parseInt(e.key,10) - 1;
      const tag = document.activeElement.tagName;
      if(tag === 'INPUT' || tag === 'SELECT' || locked) return;
      handleMove(idx);
    }
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { undoBtn.click(); }
  });

  function playSound(name){
    if(!soundOn) return;
    try {
      const ctx = getAudioCtx();
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      if(name === 'click'){ o.type = 'sine'; o.frequency.value = 520; g.gain.value = 0.03; }
      else if(name === 'win'){ o.type = 'triangle'; o.frequency.value = 720; g.gain.value = 0.06; }
      else if(name === 'draw'){ o.type = 'sawtooth'; o.frequency.value = 260; g.gain.value = 0.04; }
      o.start(); o.stop(ctx.currentTime + 0.08);
    } catch(e){ }
  }

  let confettiPieces = [];
  function resizeCanvas(){ confettiCanvas.width = innerWidth; confettiCanvas.height = innerHeight; }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  function confettiBurst(){
    confettiPieces = [];
    const colors = ['#00ffff','#ff00ff','#00ff88','#ffff00','#ff4d6d'];
    for(let i=0;i<80;i++){
      confettiPieces.push({
        x: innerWidth/2 + (Math.random()-0.5)*300,
        y: innerHeight/2 + (Math.random()-0.5)*150,
        vx: (Math.random()-0.5)*8,
        vy: Math.random()*-8 - 2,
        size: Math.random()*8 + 4,
        color: colors[Math.floor(Math.random()*colors.length)],
        rot: Math.random()*360,
        vr: (Math.random()-0.5)*10
      });
    }
    requestAnimationFrame(confettiLoop);
  }

  function confettiLoop(){
    confettiCtx.clearRect(0,0,confettiCanvas.width,confettiCanvas.height);
    for(const p of confettiPieces){
      p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      confettiCtx.save(); confettiCtx.translate(p.x,p.y); confettiCtx.rotate(p.rot * Math.PI/180);
      confettiCtx.fillStyle = p.color; confettiCtx.fillRect(-p.size/2, -p.size/2, p.size, p.size*0.6);
      confettiCtx.restore();
    }
    confettiPieces = confettiPieces.filter(p => p.y < innerHeight + 40);
    if(confettiPieces.length > 0) requestAnimationFrame(confettiLoop);
  }

  themeSelect.addEventListener('change', applyTheme);
  function applyTheme(){
    const v = themeSelect.value;
    if(v === 'neon'){
      document.documentElement.style.setProperty('--accent1', '#00ffff');
      document.documentElement.style.setProperty('--accent2', '#ff00ff');
      document.documentElement.style.setProperty('--accent3', '#00ff88');
      document.documentElement.style.setProperty('--gold', '#ffff00');
    } else if(v === 'sun'){
      document.documentElement.style.setProperty('--accent1', '#ff4d6d');
      document.documentElement.style.setProperty('--accent2', '#f59e0b');
      document.documentElement.style.setProperty('--gold', '#ffb020');
    } else if(v === 'ocean'){
      document.documentElement.style.setProperty('--accent1', '#2563eb');
      document.documentElement.style.setProperty('--accent2', '#06b6d4');
      document.documentElement.style.setProperty('--gold', '#06b6d4');
    }
  }

  modeSelect.addEventListener('change', () => resetBoard(false));
  startSelect.addEventListener('change', () => resetBoard(false));
  aiSymbolSelect.addEventListener('change', () => resetBoard(false));

  function resetBoard(clearScores = false){
    cells = Array(9).fill('');
    history = [];
    locked = false;
    if(clearScores) scores = { O:0, X:0, D:0 };
    const start = startSelect.value;
    if(start === 'random') current = Math.random() > 0.5 ? 'O' : 'X';
    else current = start;
    render();
    if(modeSelect.value.startsWith('pvc') && aiSymbolSelect.value !== 'none' && current === aiSymbolSelect.value){
      setTimeout(()=> {
        if(modeSelect.value === 'pvc-easy') computerRandom();
        else computerHard();
      }, 300);
    }
  }

  window.addEventListener('load', () => {
    loadingScreen.style.display = 'none';
    const cells = document.querySelectorAll('.cell');
    cells.forEach((cell, i) => {
      cell.style.animationDelay = `${i * 50}ms`;
      cell.style.animation = 'appSlideIn 0.6s cubic-bezier(.2,.9,.2,1) both';
    });
  });

  loadState();
  applyTheme();
  createBoard();
  resetBoard(true);
  render();
  window.addEventListener('beforeunload', saveState);
  setInterval(saveState, 3000);

  window._ttt = {resetBoard, resetAll: () => resetBoard(true), getState: () => ({cells, current, scores})};
})();
