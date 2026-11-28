(() => {
  'use strict';
  const KEY = 'rumbo.v1';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ymd = d => d.toLocaleDateString('sv-SE');
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const PRI = ['Alta', 'Media', 'Baja'];

  let mem = null;
  const seed = () => ({
    tasks: [{ id: uid(), t: 'Bienvenido a Rumbo: marca esta tarea como hecha', p: 1, due: '', done: false },
            { id: uid(), t: 'Crear mi primer hábito', p: 0, due: '', done: false }],
    notes: [{ id: uid(), title: 'Tus datos son tuyos', body: 'Todo se guarda solo en este navegador. Usa Exportar para hacer una copia.' }],
    habits: [{ id: uid(), name: 'Beber agua', days: [] }]
  });
  const load = () => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw === null) return seed();
      const d = JSON.parse(raw);
      return { tasks: d.tasks || [], notes: d.notes || [], habits: d.habits || [] };
    } catch (e) { return mem || seed(); }
  };
  let S = load(), tab = 'tareas', filter = 'todas', q = '';
  const toast = msg => {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast.id); toast.id = setTimeout(() => t.classList.remove('show'), 3200);
  };
  const save = () => {
    mem = S;
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { toast('No se pudo guardar en este navegador. Usa Exportar para no perder tus datos.'); }
  };

  const streak = h => {
    const d = new Date();
    if (!h.days.includes(ymd(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (h.days.includes(ymd(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  };

  const forms = {
    tareas: () => `<form class="add card" id="f-tarea"><div class="row"><div class="grow"><label for="t">Nueva tarea</label><input id="t" required maxlength="120" placeholder="Ej. Entregar el informe" autocomplete="off"></div></div>
      <div class="row"><div><label for="p">Prioridad</label><select id="p"><option value="0">Alta</option><option value="1" selected>Media</option><option value="2">Baja</option></select></div>
      <div><label for="due">Fecha límite (opcional)</label><input id="due" type="date"></div></div><button class="primary" type="submit">Agregar tarea</button></form>`,
    notas: () => `<form class="add card" id="f-nota"><div><label for="nt">Título</label><input id="nt" required maxlength="80" autocomplete="off"></div>
      <div><label for="nb">Contenido</label><textarea id="nb" maxlength="2000"></textarea></div><button class="primary" type="submit">Guardar nota</button></form>
      <div style="margin-bottom:1rem"><label for="q">Buscar en notas</label><input id="q" type="search" value="${esc(q)}"></div>`,
    habitos: () => `<form class="add card" id="f-habito"><div><label for="hn">Nuevo hábito</label><input id="hn" required maxlength="60" placeholder="Ej. Leer 15 minutos" autocomplete="off"></div><button class="primary" type="submit">Agregar hábito</button></form>`
  };

  const listTareas = () => {
    const today = ymd(new Date());
    const total = S.tasks.length, done = S.tasks.filter(t => t.done).length;
    let items = S.tasks.filter(t => filter === 'todas' || (filter === 'hechas') === t.done);
    items.sort((a, b) => a.done - b.done || a.p - b.p || (a.due || '9').localeCompare(b.due || '9'));
    const chips = ['todas', 'pendientes', 'hechas'].map(f => `<button type="button" data-a="filter" data-v="${f}" aria-pressed="${filter === f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join('');
    const pct = total ? Math.round(done / total * 100) : 0;
    const body = items.length ? `<ul class="list">${items.map(t => `<li class="item ${t.done ? 'done' : ''}">
      <input type="checkbox" data-a="toggle" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="Marcar «${esc(t.t)}» como hecha">
      <div class="t">${esc(t.t)}${t.due ? `<div class="meta ${!t.done && t.due < today ? 'late' : ''}">${!t.done && t.due < today ? 'Vencida · ' : 'Para el '}${esc(new Date(t.due + 'T00:00').toLocaleDateString('es', { day: 'numeric', month: 'short' }))}</div>` : ''}</div>
      <span class="pri p${t.p}">${PRI[t.p]}</span><button class="del" data-a="del-task" data-id="${t.id}" aria-label="Eliminar «${esc(t.t)}»">✕</button></li>`).join('')}</ul>`
      : `<div class="empty">${total ? 'No hay tareas en este filtro.' : 'Aún no tienes tareas. Agrega la primera arriba.'}</div>`;
    return `<p class="meta" style="margin:0">${done} de ${total} completadas · ${pct}%</p><div class="bar" role="progressbar" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100" aria-label="Progreso de tareas"><i style="width:${pct}%"></i></div><div class="chips">${chips}</div>${body}`;
  };
  const listNotas = () => {
    const n = q.trim().toLowerCase();
    const items = S.notes.filter(x => !n || (x.title + ' ' + x.body).toLowerCase().includes(n));
    return items.length ? `<div class="notes">${items.map(x => `<article class="card note"><h3>${esc(x.title)}</h3><p>${esc(x.body)}</p><button class="del" data-a="del-note" data-id="${x.id}" aria-label="Eliminar nota «${esc(x.title)}»">Eliminar</button></article>`).join('')}</div>`
      : `<div class="empty">${S.notes.length ? 'Ninguna nota coincide con tu búsqueda.' : 'Aún no tienes notas. Escribe la primera arriba.'}</div>`;
  };
  const listHabitos = () => {
    if (!S.habits.length) return '<div class="empty">Aún no tienes hábitos. Agrega uno arriba y márcalo cada día.</div>';
    const days = [...Array(7)].map((_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
    return `<ul class="list">${S.habits.map(h => { const s = streak(h); return `<li class="card habit"><div class="head"><strong>${esc(h.name)}</strong><span><span class="meta">Racha: ${s} ${s === 1 ? 'día' : 'días'}</span> <button class="del" data-a="del-habit" data-id="${h.id}" aria-label="Eliminar hábito «${esc(h.name)}»">✕</button></span></div>
      <div class="days">${days.map(d => { const k = ymd(d), on = h.days.includes(k); return `<button type="button" data-a="day" data-id="${h.id}" data-v="${k}" aria-pressed="${on}" aria-label="${esc(d.toLocaleDateString('es', { weekday: 'long', day: 'numeric' }))}: ${on ? 'hecho' : 'pendiente'}">${esc(d.toLocaleDateString('es', { weekday: 'short' }).slice(0, 3))}<b>${d.getDate()}</b></button>`; }).join('')}</div></li>`; }).join('')}</ul>`;
  };
  const lists = { tareas: listTareas, notas: listNotas, habitos: listHabitos };

  const counts = () => {
    $('#c-tareas').textContent = `(${S.tasks.filter(t => !t.done).length})`;
    $('#c-notas').textContent = `(${S.notes.length})`;
    const today = ymd(new Date());
    $('#c-habitos').textContent = `(${S.habits.filter(h => h.days.includes(today)).length}/${S.habits.length})`;
    document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-current', b.dataset.tab === tab));
  };
  const paintList = () => { $('#list').innerHTML = lists[tab](); counts(); };
  const paint = () => { $('#view').innerHTML = forms[tab]() + '<div id="list"></div>'; paintList(); };

  document.addEventListener('submit', e => {
    e.preventDefault();
    const id = e.target.id;
    if (id === 'f-tarea') {
      const t = $('#t').value.trim(); if (!t) return;
      S.tasks.push({ id: uid(), t, p: +$('#p').value, due: $('#due').value, done: false });
    } else if (id === 'f-nota') {
      const title = $('#nt').value.trim(); if (!title) return;
      S.notes.unshift({ id: uid(), title, body: $('#nb').value.trim() });
    } else if (id === 'f-habito') {
      const name = $('#hn').value.trim(); if (!name) return;
      S.habits.push({ id: uid(), name, days: [] });
    } else return;
    save(); e.target.reset(); paintList(); $('input,textarea', e.target).focus();
  });
  document.addEventListener('input', e => { if (e.target.id === 'q') { q = e.target.value; paintList(); } });
  document.addEventListener('change', e => {
    if (e.target.id === 'file') importFile(e.target.files[0]);
  });
  document.addEventListener('click', e => {
    const tb = e.target.closest('[data-tab]');
    if (tb) { tab = tb.dataset.tab; paint(); return; }
    const b = e.target.closest('[data-a]'); if (!b) return;
    const { a, id, v } = b.dataset;
    if (a === 'export') return exportData();
    if (a === 'import') return $('#file').click();
    if (a === 'filter') filter = v;
    if (a === 'toggle') { const t = S.tasks.find(x => x.id === id); if (t) t.done = !t.done; }
    if (a === 'del-task') S.tasks = S.tasks.filter(x => x.id !== id);
    if (a === 'del-note') S.notes = S.notes.filter(x => x.id !== id);
    if (a === 'del-habit') { if (!confirm('¿Eliminar este hábito y su racha?')) return; S.habits = S.habits.filter(x => x.id !== id); }
    if (a === 'day') { const h = S.habits.find(x => x.id === id); if (h) h.days = h.days.includes(v) ? h.days.filter(x => x !== v) : [...h.days, v]; }
    save(); paintList();
    if (a === 'day') { const nb = document.querySelector(`[data-a="day"][data-id="${id}"][data-v="${v}"]`); if (nb) nb.focus(); }
  });

  function exportData() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: `rumbo-${ymd(new Date())}.json` });
    a.click(); URL.revokeObjectURL(url); toast('Copia exportada.');
  }
  function importFile(f) {
    if (!f) return;
    f.text().then(txt => {
      const d = JSON.parse(txt);
      if (![d.tasks, d.notes, d.habits].every(Array.isArray)) throw new Error('formato');
      if (!confirm('Esto reemplazará tus datos actuales. ¿Continuar?')) return;
      S = { tasks: d.tasks, notes: d.notes, habits: d.habits };
      save(); paint(); toast('Datos importados.');
    }).catch(() => toast('El archivo no es una copia válida de Rumbo.'));
    $('#file').value = '';
  }
  paint();
})();
