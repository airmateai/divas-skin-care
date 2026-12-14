/* Airmate · Módulo CONSENTIMIENTOS
   Plantillas por tratamiento que se convierten en formulario + firma con el dedo + PDF.
   Marcas que entiende el texto de una plantilla (una por línea):
     # Título            ## Apartado            ### Subapartado
     ( ) Opción          → la clienta elige UNA (zona / tratamiento)
     [? Autorizo|No autorizo] Pregunta   → obligatoria, la contesta la clienta
     [__] Campo          → lo rellena el centro (no sale en la web)
     [__? A|B] Campo     → elección que marca el centro (no sale en la web)
   Los firmados guardan el texto exacto, la versión y las respuestas; no se editan ni se borran.
   Uso:
     AirmateConsent.plantillas(el, { sb, servicios:[{id,name,categoria}] })                       (panel)
     AirmateConsent.ficha(el, { sb, clienta:{id,nombre,tel}, servicioIdsProximos:[...] })           (panel)
     const f = AirmateConsent.formulario(el, plantilla, { modo:'web'|'centro', sugerencia:'nombre servicio' })
       f.validar() → '' o mensaje · f.respuestas() → [{tipo,k,v}]                                    (web y panel) */
(function (w) {
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fecha = d => new Date(d).toLocaleString('es-ES', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const NEG = 'Divas Skin Care by Louie';
  const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  (function css() {
    if (document.getElementById('amc-css')) return;
    const s = document.createElement('style'); s.id = 'amc-css';
    s.textContent = `
    .amc-card{border:1px solid var(--border,#e5e2dc);border-radius:10px;padding:14px 16px;margin-bottom:10px;background:#fff}
    .amc-row{display:flex;justify-content:space-between;gap:12px;align-items:flex-start}
    .amc-sub{font-size:12px;color:var(--txt3,#8a8a8a);margin-top:3px;line-height:1.5}
    .amc-tag{display:inline-block;font-size:11px;padding:2px 8px;border-radius:20px;background:#f1ede6;color:#6b5a45;margin:3px 4px 0 0}
    .amc-tag.no{background:#fbeae5;color:#a2412a}.amc-tag.ok{background:#e7efe3;color:#3d5a34}
    .amc-btn{font:600 12px inherit;border:1px solid var(--border,#ddd);background:#fff;border-radius:8px;padding:7px 12px;cursor:pointer}
    .amc-btn.pri{background:var(--primary,#3d4a3a);color:#fff;border-color:var(--primary,#3d4a3a)}
    .amc-btn:disabled{opacity:.5;cursor:default}
    .amc-in{width:100%;box-sizing:border-box;border:1px solid var(--border,#ddd);border-radius:8px;padding:9px 10px;font:14px inherit;margin-top:4px;background:#fff}
    .amc-lbl{font-size:11px;text-transform:uppercase;letter-spacing:.08em;color:var(--txt3,#8a8a8a);font-weight:600;margin-top:12px;display:block}
    .amc-servs{max-height:220px;overflow:auto;border:1px solid var(--border,#ddd);border-radius:8px;padding:8px 10px;margin-top:4px}
    .amc-servs label{display:block;font-size:13px;padding:3px 0}
    .amc-servs .g{font-size:10px;text-transform:uppercase;letter-spacing:.1em;color:#bc916a;font-weight:700;margin-top:8px}
    .amc-velo{position:fixed;inset:0;background:rgba(20,20,20,.55);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px}
    .amc-hoja{background:#fff;border-radius:14px;width:min(780px,100%);max-height:94vh;overflow:auto;padding:22px 24px;box-sizing:border-box}
    .amc-hoja h3{font-family:var(--font-serif,Georgia,serif);font-size:22px;margin:0 0 4px}
    .amc-doc{border:1px solid var(--border,#e5e2dc);border-radius:8px;padding:14px 16px;max-height:52vh;overflow:auto;background:#fbfaf8;margin-top:10px;font-size:13px;line-height:1.55;color:#33382f;text-align:left}
    .amc-doc .t1{font-family:var(--font-serif,Georgia,serif);font-size:19px;font-weight:600;margin:0 0 4px;color:#1f241d}
    .amc-doc .t2{font-size:10.5px;text-transform:uppercase;letter-spacing:.1em;font-weight:700;color:#bc916a;margin:16px 0 6px}
    .amc-doc .t3{font-weight:700;margin:10px 0 2px}
    .amc-doc p{margin:0 0 6px}.amc-doc .cab{font-size:11px;color:#8a8a8a;margin:0}
    .amc-doc .op{display:flex;gap:8px;align-items:flex-start;padding:7px 9px;border:1px solid #e6e1d6;border-radius:8px;background:#fff;margin:8px 0 2px;font-weight:600;cursor:pointer}
    .amc-doc .op input{margin-top:3px;flex:0 0 auto;width:16px;height:16px}
    .amc-doc .op:has(input:checked){border-color:#3d4a3a;background:#eef2ea}
    .amc-doc .op + p{font-size:12px;color:#6b6f68;margin-left:26px}
    .amc-doc .dec{padding:9px 10px;border:1px solid #e6e1d6;border-radius:8px;background:#fff;margin:8px 0}
    .amc-doc .dec.falta{border-color:#c0704f;background:#fdf3ef}
    .amc-doc .dec .k{font-weight:600;margin-bottom:6px}
    .amc-doc .dec label{display:inline-flex;gap:6px;align-items:center;margin-right:16px;font-size:13px;cursor:pointer}
    .amc-doc .dec label input{width:16px;height:16px}
    .amc-doc .cam{margin:8px 0}.amc-doc .cam .k{font-size:12px;color:#6b6f68}
    .amc-doc .cam.centro{border-left:3px solid #d8cdb9;padding-left:9px}
    .amc-pad{width:100%;height:200px;border:1.5px dashed #bc916a;border-radius:10px;touch-action:none;background:#fff;display:block;margin-top:4px}
    .amc-err{color:#a2412a;font-size:13px;margin-top:8px;min-height:18px}`;
    document.head.appendChild(s);
  })();

  /* Texto de la plantilla → bloques */
  function parse(texto) {
    return String(texto || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      let m;
      if ((m = l.match(/^(#{1,3})\s+(.*)$/))) return { t: 'h' + m[1].length, x: m[2] };
      if ((m = l.match(/^\(\s?\)\s*(.*)$/))) return { t: 'op', x: m[1] };
      if ((m = l.match(/^\[\?\s*([^\]]*)\]\s*(.*)$/))) return { t: 'dec', x: m[2], ops: (m[1] || 'Autorizo|No autorizo').split('|').map(s => s.trim()).filter(Boolean) };
      if ((m = l.match(/^\[__\?\s*([^\]]*)\]\s*(.*)$/))) return { t: 'eleg', x: m[2], ops: m[1].split('|').map(s => s.trim()).filter(Boolean) };
      if ((m = l.match(/^\[__\]\s*(.*)$/))) return { t: 'campo', x: m[1] };
      return { t: 'p', x: l };
    }).map((b, i) => (b.i = i, b));
  }
  const esCabecera = x => /^Louie Nocum Lapuz \(Divas|^Calle Arguij/.test(x);

  /* Formulario rellenable (web y centro) */
  let nForm = 0;
  function formulario(el, plantilla, opt = {}) {
    const modo = opt.modo || 'centro', bl = parse(plantilla.texto), id = 'amcf' + (++nForm);
    // preseleccionar la opción que más se parece al tratamiento reservado
    let sug = null;
    if (opt.sugerencia) {
      const pal = norm(opt.sugerencia).split(/[^a-z0-9]+/).filter(p => p.length >= 4);
      let mejor = 0;
      bl.filter(b => b.t === 'op').forEach(b => { const n = norm(b.x); const s = pal.filter(p => n.includes(p)).length; if (s > mejor) { mejor = s; sug = b.i; } });
      if (mejor < 2) sug = null;
    }
    const html = bl.map(b => {
      if (b.t === 'h1') return `<div class="t1">${esc(b.x)}</div>`;
      if (b.t === 'h2') return `<div class="t2">${esc(b.x)}</div>`;
      if (b.t === 'h3') return `<div class="t3">${esc(b.x)}</div>`;
      if (b.t === 'op') return `<label class="op"><input type="radio" name="${id}-op" value="${b.i}" ${b.i === sug ? 'checked' : ''}> <span>${esc(b.x)}</span></label>`;
      if (b.t === 'dec') return `<div class="dec" data-dec="${b.i}"><div class="k">${esc(b.x)}</div>${b.ops.map(o => `<label><input type="radio" name="${id}-d${b.i}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</div>`;
      if (modo === 'web' && (b.t === 'campo' || b.t === 'eleg')) return '';
      if (b.t === 'campo') return `<div class="cam centro"><div class="k">${esc(b.x)} <span style="opacity:.7">(lo rellena el centro)</span></div><input class="amc-in" data-campo="${b.i}"></div>`;
      if (b.t === 'eleg') return `<div class="dec cam centro"><div class="k">${esc(b.x)} <span style="opacity:.7">(lo marca el centro)</span></div>${b.ops.map(o => `<label><input type="radio" name="${id}-e${b.i}" value="${esc(o)}"> ${esc(o)}</label>`).join('')}</div>`;
      return esCabecera(b.x) ? `<p class="cab">${esc(b.x)}</p>` : `<p>${esc(b.x)}</p>`;
    }).join('');
    el.innerHTML = `<div class="amc-doc">${html}</div>`;
    const val = n => el.querySelector(`input[name="${n}"]:checked`)?.value;
    function respuestas() {
      const r = [];
      const op = val(id + '-op'); if (op != null) r.push({ tipo: 'opcion', k: 'Opción elegida', v: bl[+op].x });
      bl.forEach(b => {
        if (b.t === 'dec') { const v = val(`${id}-d${b.i}`); if (v) r.push({ tipo: 'decision', k: b.x, v }); }
        if (b.t === 'eleg') { const v = val(`${id}-e${b.i}`); if (v) r.push({ tipo: 'campo', k: b.x, v }); }
        if (b.t === 'campo') { const v = el.querySelector(`[data-campo="${b.i}"]`)?.value.trim(); if (v) r.push({ tipo: 'campo', k: b.x, v }); }
      });
      return r;
    }
    function validar() {
      el.querySelectorAll('.dec.falta').forEach(d => d.classList.remove('falta'));
      if (bl.some(b => b.t === 'op') && val(id + '-op') == null) { el.querySelector('.op')?.scrollIntoView({ block: 'center' }); return `Elige el tratamiento o la zona en «${plantilla.nombre}».`; }
      const sin = bl.filter(b => b.t === 'dec' && !val(`${id}-d${b.i}`));
      if (sin.length) { sin.forEach(b => el.querySelector(`[data-dec="${b.i}"]`).classList.add('falta')); el.querySelector('.dec.falta').scrollIntoView({ block: 'center' }); return `Falta responder ${sin.length === 1 ? '1 pregunta' : sin.length + ' preguntas'} en «${plantilla.nombre}» (marcadas en rojo).`; }
      return '';
    }
    return { validar, respuestas };
  }

  /* Panel de firma con el dedo o el ratón */
  function pad(canvas) {
    const ctx = canvas.getContext('2d'); let pinta = false, trazos = 0, ult = null;
    function ajustar() { const r = canvas.getBoundingClientRect(), k = w.devicePixelRatio || 1;
      canvas.width = r.width * k; canvas.height = r.height * k; ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = '#1c1c1c'; trazos = 0; }
    const pos = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { pinta = true; ult = pos(e); canvas.setPointerCapture(e.pointerId); e.preventDefault(); });
    canvas.addEventListener('pointermove', e => { if (!pinta) return; const p = pos(e);
      ctx.beginPath(); ctx.moveTo(...ult); ctx.lineTo(...p); ctx.stroke(); ult = p; trazos++; e.preventDefault(); });
    const fin = () => { pinta = false; }; canvas.addEventListener('pointerup', fin); canvas.addEventListener('pointercancel', fin);
    requestAnimationFrame(ajustar);
    return { borrar: ajustar, vacio: () => trazos < 8, png: () => canvas.toDataURL('image/png') };
  }

  /* PDF del documento firmado, con lo que marcó la clienta */
  function pdf(f, clienta) {
    const { jsPDF } = w.jspdf; const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const M = 18, W = 210 - 2 * M; let y = 18;
    const resp = Array.isArray(f.respuestas) ? f.respuestas : [];
    const r = (tipo, k) => resp.find(x => x.tipo === tipo && x.k === k)?.v;
    const opElegida = r('opcion', 'Opción elegida');
    const salto = h => { if (y + h > 280) { doc.addPage(); y = 18; } };
    const texto = (t, { size = 9.5, bold = false, color = 0, sangria = 0, alto = 4.4 } = {}) => {
      doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(color);
      for (const l of doc.splitTextToSize(t, W - sangria)) { salto(alto); doc.text(l, M + sangria, y); y += alto; }
      doc.setTextColor(0);
    };
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(120);
    doc.text(NEG + ' · Consentimiento informado', M, y); doc.text('Ref. ' + String(f.id).slice(0, 8), 210 - M, y, { align: 'right' }); doc.setTextColor(0); y += 8;
    for (const b of parse(f.texto)) {
      if (b.t === 'h1') { texto(b.x, { size: 15, bold: true, alto: 6.5 }); y += 1; }
      else if (b.t === 'h2') { y += 3; texto(b.x.toUpperCase(), { size: 8.5, bold: true, color: 140 }); y += 0.5; }
      else if (b.t === 'h3') { y += 1; texto(b.x, { bold: true }); }
      else if (b.t === 'op') { const si = b.x === opElegida; texto(`${si ? '[X]' : '[  ]'}  ${b.x}`, { bold: si, color: si ? 0 : 110 }); }
      else if (b.t === 'dec') { texto(b.x, { bold: true }); texto(b.ops.map(o => `${r('decision', b.x) === o ? '[X]' : '[  ]'} ${o}`).join('      '), { sangria: 4 }); y += 1; }
      else if (b.t === 'campo' || b.t === 'eleg') { texto(`${b.x}:  ${r('campo', b.x) || '—'}`, { color: 60 }); }
      else texto(b.x, { size: esCabecera(b.x) ? 8 : 9.5, color: esCabecera(b.x) ? 110 : 0 });
    }
    salto(70); y += 5; doc.setDrawColor(200); doc.line(M, y, 210 - M, y); y += 7;
    const filas = [['Nombre y apellidos', f.firmante_nombre], ['DNI / NIE', f.firmante_dni || '—'], ['Teléfono', clienta?.tel || '—'],
      ['Firmado', fecha(f.firmado_en)], ['Lugar', f.origen === 'web' ? 'Reserva online en divasskincare.com' : 'En el centro (La Cuesta, La Laguna)'], ['Versión del documento', String(f.version)]];
    doc.setFontSize(9.5);
    for (const [k, v] of filas) { doc.setTextColor(110); doc.text(k, M, y); doc.setTextColor(0); doc.text(String(v), M + 42, y); y += 5.5; }
    y += 3; doc.setTextColor(110); doc.text('Firma', M, y); doc.setTextColor(0);
    try { doc.addImage(f.firma, 'PNG', M, y + 2, 70, 28); } catch (e) { }
    const n = doc.getNumberOfPages();
    for (let i = 1; i <= n; i++) { doc.setPage(i); doc.setFontSize(7.5); doc.setTextColor(140);
      doc.text('Firmado electrónicamente. Se conserva una copia exacta del texto aceptado, las respuestas, la firma, la fecha y la hora.', M, 290);
      doc.text(`${i} / ${n}`, 210 - M, 290, { align: 'right' }); }
    const nom = `${/^consentimiento/i.test(f.plantilla_nombre) ? '' : 'Consentimiento '}${f.plantilla_nombre} - ${f.firmante_nombre} - ${new Date(f.firmado_en).toISOString().slice(0, 10)}.pdf`;
    doc.save(nom.replace(/[\\/:*?"<>|]/g, ''));
  }

  function hoja(html) {
    const v = document.createElement('div'); v.className = 'amc-velo';
    v.innerHTML = `<div class="amc-hoja">${html}</div>`; document.body.appendChild(v);
    v.addEventListener('click', e => { if (e.target === v) v.remove(); });
    return v;
  }

  /* ───── Página de plantillas (Configuración → Consentimientos) ───── */
  async function plantillas(el, cfg) {
    const { sb } = cfg; const servs = (cfg.servicios || []).filter(s => s.id);
    const nombreServ = id => servs.find(s => s.id === id)?.name || 'Servicio eliminado';
    async function pintar() {
      el.innerHTML = '<div class="amc-sub">Cargando…</div>';
      const { data, error } = await sb.from('consentimiento_plantillas').select('*').order('nombre');
      if (error) { el.innerHTML = `<div class="amc-card"><b>Falta activar los consentimientos.</b><div class="amc-sub">Hay que ejecutar la actualización de la base de datos (Airmate). ${esc(error.message)}</div></div>`; return; }
      el.innerHTML = `<div class="amc-row" style="margin-bottom:12px"><div class="amc-sub" style="max-width:560px">Cada documento se asocia a los tratamientos que lo necesitan. Al reservar uno de ellos en la web, la clienta lo rellena y lo firma antes de confirmar. En el centro se firma desde su ficha → «Consentimientos».</div>
        <button class="amc-btn pri" data-a="nuevo">+ Nuevo consentimiento</button></div>
        ${(data || []).map(p => `<div class="amc-card"><div class="amc-row"><div><b>${esc(p.nombre)}</b> <span class="amc-tag ${p.activo ? 'ok' : 'no'}">${p.activo ? 'Activo' : 'Desactivado'}</span> <span class="amc-sub">versión ${p.version}</span>
          <div>${p.servicio_ids.length ? p.servicio_ids.map(id => `<span class="amc-tag">${esc(nombreServ(id))}</span>`).join('') : '<span class="amc-tag no">Sin tratamientos asociados: no se pedirá en la web</span>'}</div></div>
          <div style="display:flex;gap:6px"><button class="amc-btn" data-a="ver" data-id="${p.id}">Ver</button><button class="amc-btn" data-a="editar" data-id="${p.id}">Editar</button></div></div></div>`).join('') || '<div class="amc-card amc-sub">Todavía no hay consentimientos. Crea el primero con el texto que os entregan.</div>'}`;
      el.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
        const p = (data || []).find(x => x.id === b.dataset.id);
        if (b.dataset.a === 'ver') { const v = hoja(`<div class="amc-row"><h3>Vista previa</h3><button class="amc-btn" data-x>Cerrar</button></div><div class="amc-sub">Así lo verá la clienta en el centro (en la web no salen los campos del centro).</div><div id="amc-pv"></div>`);
          v.querySelector('[data-x]').onclick = () => v.remove(); formulario(v.querySelector('#amc-pv'), p, { modo: 'centro' }); }
        else editar(p);
      });
    }
    function editar(p) {
      const sel = new Set(p?.servicio_ids || []); const grupos = {};
      servs.forEach(s => (grupos[s.categoria || 'Otros'] = grupos[s.categoria || 'Otros'] || []).push(s));
      const v = hoja(`<h3>${p ? 'Editar consentimiento' : 'Nuevo consentimiento'}</h3>
        <label class="amc-lbl">Nombre</label><input class="amc-in" id="amc-n" value="${esc(p?.nombre || '')}" placeholder="p. ej. HIFU">
        <label class="amc-lbl">Texto del consentimiento</label><textarea class="amc-in" id="amc-t" rows="14" style="font:12.5px/1.5 ui-monospace,Menlo,monospace" placeholder="Pega aquí el texto completo">${esc(p?.texto || '')}</textarea>
        <div class="amc-sub">Marcas al principio de línea: <b>( )</b> opción que elige la clienta · <b>[? Autorizo|No autorizo]</b> pregunta obligatoria · <b>[__]</b> campo que rellena el centro · <b>#</b>, <b>##</b>, <b>###</b> títulos. Nombre, DNI, fecha y firma los pone el sistema.</div>
        <label class="amc-lbl">Tratamientos que lo piden</label><div class="amc-servs">${Object.entries(grupos).map(([g, l]) => `<div class="g">${esc(g)}</div>` + l.map(s => `<label><input type="checkbox" value="${s.id}" ${sel.has(s.id) ? 'checked' : ''}> ${esc(s.name)}</label>`).join('')).join('')}</div>
        <label style="display:block;margin-top:12px;font-size:13px"><input type="checkbox" id="amc-act" ${p?.activo === false ? '' : 'checked'}> Activo (se pide al reservar y en el centro)</label>
        ${p ? '<div class="amc-sub">Si cambias el texto, sube de versión. Los ya firmados conservan el texto que firmaron.</div>' : ''}
        <div class="amc-err" id="amc-e"></div>
        <div class="amc-row" style="margin-top:6px"><button class="amc-btn" data-x>Cancelar</button><button class="amc-btn pri" id="amc-g">Guardar</button></div>`);
      v.querySelector('[data-x]').onclick = () => v.remove();
      v.querySelector('#amc-g').onclick = async () => {
        const nombre = v.querySelector('#amc-n').value.trim(), texto = v.querySelector('#amc-t').value.trim();
        const ids = [...v.querySelectorAll('.amc-servs input:checked')].map(i => i.value), activo = v.querySelector('#amc-act').checked;
        const e = v.querySelector('#amc-e'); if (!nombre || texto.length < 20) { e.textContent = 'Pon un nombre y el texto completo.'; return; }
        const fila = { nombre, texto, servicio_ids: ids, activo, actualizado_en: new Date().toISOString() };
        if (p && texto !== p.texto) fila.version = p.version + 1;
        const r = p ? await sb.from('consentimiento_plantillas').update(fila).eq('id', p.id).select('id') : await sb.from('consentimiento_plantillas').insert(fila).select('id');
        if (r.error || !r.data?.length) { e.textContent = 'No se pudo guardar: ' + (r.error?.message || 'sin permiso'); return; }
        v.remove(); pintar();
      };
    }
    pintar();
  }

  const noAutoriza = f => (f.respuestas || []).some(x => x.tipo === 'decision' && /^Opción marcada/.test(x.k) && x.v === 'No autorizo');

  /* ───── Ficha de la clienta: firmados, pendientes y firmar en la tablet ───── */
  async function ficha(el, cfg) {
    const { sb, clienta } = cfg; const proximos = new Set(cfg.servicioIdsProximos || []);
    el.innerHTML = '<div class="amc-sub">Cargando…</div>';
    const [pl, fi] = await Promise.all([
      sb.from('consentimiento_plantillas').select('*').eq('activo', true).order('nombre'),
      sb.from('consentimientos_firmados').select('*').eq('clienta_id', clienta.id).order('firmado_en', { ascending: false })]);
    if (pl.error || fi.error) { el.innerHTML = `<div class="amc-sub">Los consentimientos aún no están activados en la base de datos.</div>`; return; }
    const plantillas = pl.data || [], firmados = fi.data || [];
    const firmadoVigente = p => firmados.some(f => f.plantilla_id === p.id && f.version === p.version && !noAutoriza(f));
    const pendientes = plantillas.filter(p => p.servicio_ids.some(id => proximos.has(id)) && !firmadoVigente(p));
    el.innerHTML = `
      ${pendientes.length ? `<div class="amc-card" style="border-left:4px solid #c0704f"><b>Pendiente de firmar para sus próximas citas</b>
        ${pendientes.map(p => `<div class="amc-row" style="margin-top:8px"><span>${esc(p.nombre)}</span><button class="amc-btn pri" data-f="${p.id}">Firmar ahora</button></div>`).join('')}</div>` : ''}
      <div class="amc-row" style="margin:6px 0 10px"><b style="font-size:13px">Firmados (${firmados.length})</b>
        ${plantillas.length ? `<button class="amc-btn" data-f="">+ Firmar consentimiento</button>` : '<span class="amc-sub">Crea los documentos en Configuración → Consentimientos</span>'}</div>
      ${firmados.map(f => { const op = (f.respuestas || []).find(x => x.tipo === 'opcion')?.v;
        return `<div class="amc-card"><div class="amc-row"><div><b>${esc(f.plantilla_nombre)}</b> <span class="amc-sub">v${f.version}</span>
        ${noAutoriza(f) ? '<span class="amc-tag no">NO autoriza el tratamiento</span>' : ''}
        ${op ? `<div style="font-size:13px;margin-top:2px">${esc(op)}</div>` : ''}
        <div class="amc-sub">${fecha(f.firmado_en)} · ${f.origen === 'web' ? 'firmado al reservar online' : 'firmado en el centro'} · ${esc(f.firmante_nombre)}</div></div>
        <button class="amc-btn" data-pdf="${f.id}">PDF</button></div></div>`; }).join('') || '<div class="amc-sub">Todavía no ha firmado ningún consentimiento.</div>'}`;
    el.querySelectorAll('[data-pdf]').forEach(b => b.onclick = () => pdf(firmados.find(f => f.id === b.dataset.pdf), clienta));
    el.querySelectorAll('[data-f]').forEach(b => b.onclick = () => firmar(b.dataset.f || pendientes[0]?.id || plantillas[0]?.id));

    function firmar(idPl) {
      const v = hoja(`<div class="amc-row"><h3>Firmar consentimiento</h3><button class="amc-btn" data-x>Cancelar</button></div><div class="amc-sub">${esc(clienta.nombre)}</div>
        <label class="amc-lbl">Documento</label><select class="amc-in" id="amc-p">${plantillas.map(p => `<option value="${p.id}" ${p.id === idPl ? 'selected' : ''}>${esc(p.nombre)}</option>`).join('')}</select>
        <div id="amc-form"></div>
        <div style="display:grid;grid-template-columns:2fr 1fr;gap:10px"><div><label class="amc-lbl">Nombre y apellidos</label><input class="amc-in" id="amc-nom" value="${esc(clienta.nombre)}"></div>
        <div><label class="amc-lbl">DNI / NIE</label><input class="amc-in" id="amc-dni"></div></div>
        <label class="amc-lbl">Firma de la clienta</label><canvas class="amc-pad" id="amc-c"></canvas>
        <div class="amc-row"><button class="amc-btn" id="amc-b">Borrar firma</button><span class="amc-sub">Firma con el dedo dentro del recuadro</span></div>
        <div class="amc-err" id="amc-e"></div>
        <div class="amc-row"><span></span><button class="amc-btn pri" id="amc-g">Firmar y guardar</button></div>`);
      const sel = v.querySelector('#amc-p'); let form;
      const ver = () => { form = formulario(v.querySelector('#amc-form'), plantillas.find(p => p.id === sel.value), { modo: 'centro' }); }; sel.onchange = ver; ver();
      const fp = pad(v.querySelector('#amc-c')); v.querySelector('#amc-b').onclick = () => fp.borrar();
      v.querySelector('[data-x]').onclick = () => v.remove();
      v.querySelector('#amc-g').onclick = async (ev) => {
        const e = v.querySelector('#amc-e'), p = plantillas.find(x => x.id === sel.value), nom = v.querySelector('#amc-nom').value.trim();
        const fallo = form.validar(); if (fallo) { e.textContent = fallo; return; }
        if (!nom) { e.textContent = 'Falta el nombre.'; return; }
        if (fp.vacio()) { e.textContent = 'Falta la firma.'; return; }
        ev.target.disabled = true; ev.target.textContent = 'Guardando…';
        const { data: u } = await sb.auth.getUser();
        const r = await sb.from('consentimientos_firmados').insert({ clienta_id: clienta.id, plantilla_id: p.id, plantilla_nombre: p.nombre, version: p.version, texto: p.texto,
          respuestas: form.respuestas(), firmante_nombre: nom, firmante_dni: v.querySelector('#amc-dni').value.trim() || null, firma: fp.png(), origen: 'centro',
          user_id: u?.user?.id, navegador: navigator.userAgent.slice(0, 300) }).select('id');
        if (r.error || !r.data?.length) { e.textContent = 'No se pudo guardar: ' + (r.error?.message || 'sin permiso'); ev.target.disabled = false; ev.target.textContent = 'Firmar y guardar'; return; }
        v.remove(); ficha(el, cfg);
      };
    }
  }

  w.AirmateConsent = { plantillas, ficha, formulario, parse, pad, pdf };
})(window);
