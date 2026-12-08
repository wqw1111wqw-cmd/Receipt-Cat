(() => {
  const api = window.receiptAPI;
  const snd = window.retroSound;
  const THEMES = ['cream', 'obsidian', 'clear'];
  const THEME_LABELS = { cream: 'CREAM', obsidian: 'OBSIDIAN', clear: 'CLEAR' };

  let state = { theme: 'cream', soundEnabled: true, receiptNo: 42, todos: [] };
  let knobAngle = 0;

  const printerBody = document.getElementById('printerBody');
  const btnThemeKnob = document.getElementById('btnThemeKnob');
  const themeBadge = document.getElementById('themeBadge');
  const btnSound = document.getElementById('btnSound');
  const btnQuit = document.getElementById('btnQuit');
  const oledLed = document.getElementById('oledLed');
  const oledStateTxt = document.getElementById('oledStateTxt');
  const oledCounter = document.getElementById('oledCounter');
  const oledMainTxt = document.getElementById('oledMainTxt');
  const todoInput = document.getElementById('todoInput');
  const btnPrint = document.getElementById('btnPrint');
  const receiptPaper = document.getElementById('receiptPaper');
  const receiptMeta = document.getElementById('receiptMeta');
  const todoList = document.getElementById('todoList');
  const receiptStat = document.getElementById('receiptStat');
  const btnSavePng = document.getElementById('btnSavePng');
  const btnTear = document.getElementById('btnTear');
  const dragHandle = document.getElementById('dragHandle');

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function applyTheme(t) {
    state.theme = THEMES.includes(t) ? t : 'cream';
    document.documentElement.setAttribute('data-theme', state.theme);
    themeBadge.textContent = THEME_LABELS[state.theme];
  }

  function render() {
    applyTheme(state.theme);
    snd.enabled = Boolean(state.soundEnabled);
    btnSound.textContent = state.soundEnabled ? '🔊' : '🔇';
    const numStr = `#${String(state.receiptNo || 1).padStart(3, '0')}`;
    oledCounter.textContent = numStr;
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    receiptMeta.textContent = `${dateStr}  ${numStr}`;

    const todos = state.todos || [];
    const doneCnt = todos.filter((x) => x.done).length;
    receiptStat.textContent = `已完成 ${doneCnt} / ${todos.length}`;
    if (todos.length === 0) {
      oledMainTxt.textContent = '纸卷就绪 · 输入待办回车打印';
      todoList.innerHTML = '<div class="receipt-empty">暂无待办，在上方输入按回车吐小票～</div>';
    } else {
      oledMainTxt.textContent = doneCnt === todos.length ? '全部搞定！点下方撕下收工' : `进度 ${doneCnt}/${todos.length} · 点击小票红笔划掉`;
      todoList.innerHTML = todos
        .map(
          (item) => `
          <div class="todo-item ${item.done ? 'done' : ''}" data-id="${esc(item.id)}">
            <span class="todo-box">${item.done ? '✓' : ''}</span>
            <span class="todo-text">${esc(item.text)}</span>
          </div>`
        )
        .join('');

      todoList.querySelectorAll('.todo-item').forEach((el) => {
        el.addEventListener('click', async () => {
          const id = el.dataset.id;
          const target = state.todos.find((x) => x.id === id);
          if (!target) return;
          target.done = !target.done;
          snd.playPenStrike();
          state = await api.saveState({ todos: state.todos });
          render();
        });
      });
    }
  }

  async function addTodo(textRaw) {
    const txt = String(textRaw || '').trim();
    if (!txt) return;
    todoInput.value = '';
    printerBody.classList.add('printing');
    oledLed.classList.add('busy');
    oledStateTxt.textContent = 'PRINTING';
    oledMainTxt.textContent = `正在打印：${txt}`;
    snd.playThermalPrint();

    state.todos = [...(state.todos || []), { id: `t_${Date.now()}`, text: txt, done: false, createdAt: Date.now() }];
    state = await api.saveState({ todos: state.todos });
    render();
    receiptPaper.classList.remove('feeding');
    void receiptPaper.offsetWidth;
    receiptPaper.classList.add('feeding');

    setTimeout(() => {
      printerBody.classList.remove('printing');
      oledLed.classList.remove('busy');
      oledStateTxt.textContent = 'READY';
      render();
    }, 520);
  }

  btnPrint.addEventListener('click', () => addTodo(todoInput.value));
  todoInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') addTodo(todoInput.value);
  });

  btnThemeKnob.addEventListener('click', async () => {
    knobAngle += 120;
    btnThemeKnob.style.transform = `rotate(${knobAngle}deg)`;
    snd.playKnobClick();
    const next = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
    state = await api.saveState({ theme: next });
    render();
  });

  btnSound.addEventListener('click', async () => {
    state = await api.saveState({ soundEnabled: !state.soundEnabled });
    render();
  });

  btnQuit.addEventListener('click', () => api.quitApp());

  btnTear.addEventListener('click', async () => {
    if (!state.todos || state.todos.length === 0) return;
    snd.playTear();
    oledStateTxt.textContent = 'TEARING';
    oledMainTxt.textContent = '已撕下归档，准备下一张小票！';
    receiptPaper.classList.add('tearing');
    setTimeout(async () => {
      state = await api.saveState({
        todos: [],
        receiptNo: (state.receiptNo || 1) + 1,
        archivedCount: (state.archivedCount || 0) + 1
      });
      receiptPaper.classList.remove('tearing');
      oledStateTxt.textContent = 'READY';
      render();
    }, 420);
  });

  btnSavePng.addEventListener('click', async () => {
    // Render crisp receipt card to offscreen canvas for sharing
    const cv = document.createElement('canvas');
    const todos = state.todos || [];
    cv.width = 560;
    cv.height = 260 + Math.max(1, todos.length) * 52;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fbf9f2';
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.fillStyle = '#1f1b16';
    ctx.font = 'bold 26px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('RECEIPT-CAT · R-01', cv.width / 2, 54);
    ctx.fillStyle = '#7e7568';
    ctx.font = '18px Consolas, monospace';
    ctx.fillText(receiptMeta.textContent, cv.width / 2, 86);
    ctx.strokeStyle = 'rgba(60,52,42,0.3)';
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(36, 110); ctx.lineTo(524, 110); ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'left';
    let y = 154;
    for (const item of todos) {
      ctx.fillStyle = item.done ? '#8c8275' : '#24201b';
      ctx.font = '22px "Microsoft YaHei UI", sans-serif';
      ctx.fillText(`${item.done ? '[✓]' : '[ ]'}  ${item.text}`, 42, y);
      if (item.done) {
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(86, y - 7); ctx.lineTo(Math.min(515, 92 + item.text.length * 22), y - 7); ctx.stroke();
      }
      y += 50;
    }
    const saved = await api.exportReceiptPng(cv.toDataURL('image/png'));
    oledMainTxt.textContent = saved ? '小票图片已存到桌面 ✓' : '保存失败';
  });

  // Smooth window dragging from header
  let dragging = false;
  let lastX = 0, lastY = 0;
  dragHandle.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    lastX = e.screenX;
    lastY = e.screenY;
  });
  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const dx = e.screenX - lastX;
    const dy = e.screenY - lastY;
    lastX = e.screenX;
    lastY = e.screenY;
    if (dx !== 0 || dy !== 0) api.moveWindow(dx, dy);
  });
  window.addEventListener('mouseup', () => { dragging = false; });

  api.onDemoCommand((cmd) => {
    if (!cmd) return;
    if (cmd.action === 'theme' && cmd.theme) {
      state.theme = cmd.theme;
      render();
    } else if (cmd.action === 'add-demo' && cmd.text) {
      addTodo(cmd.text);
    }
  });

  api.getState().then((s) => {
    state = s;
    render();
  });
})();
