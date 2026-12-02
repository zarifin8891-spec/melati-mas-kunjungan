(() => {
  if (window.__melatiPie3dReadyV23) return;
  window.__melatiPie3dReadyV23 = true;

  // Muted jewel palette for Premium Dark; category identities remain stable.
  // Fixed colors for recognized categories prevent colors from changing when
  // filtering or when the category ranking changes.
  const PALETTES = {
    pembayaran: ['#739CBD', '#D8B46A', '#AC97C7', '#74B4AA', '#CE8F9E', '#8DB6C9'],
    status: ['#739CBD', '#AC97C7', '#87B59F', '#CE8F9E', '#D8B46A', '#8DB6C9'],
    default: ['#739CBD', '#D8B46A', '#87B59F', '#AC97C7', '#CE8F9E', '#8DB6C9']
  };
  const CATEGORY_COLORS = {
    pembayaran: {
      'KPR': '#739CBD',
      'Cash Keras': '#D8B46A',
      'Cash Bertahap': '#AC97C7'
    },
    status: {
      'Lead baru': '#739CBD', 'Dihubungi': '#AC97C7', 'Jadwal survei': '#D8B46A',
      'Sudah survei': '#8DB6C9', 'Booking (riwayat)': '#87B59F', 'Booking': '#87B59F', 'Akad': '#74B4AA', 'Batal': '#CE8F9E',
      'Hanya tanya harga/Lihat Lokasi': '#739CBD',
      'Tertarik tapi masih membandingkan': '#AC97C7',
      'Closing/Booking': '#87B59F',
      'Tidak lanjut/Cari perumahan lain': '#CE8F9E',
      'Siap Booking/Minta Simulasi KPR': '#D8B46A'
    }
  };

  function injectStyles() {
    if (document.getElementById('pie3d-dashboard-css-v23')) return;
    const style = document.createElement('style');
    style.id = 'pie3d-dashboard-css-v23';
    style.textContent = `
      .pie3d-wrap{display:flex;align-items:center;justify-content:center;gap:18px;width:100%;min-height:200px}
      .pie3d-stage{width:168px;height:168px;display:grid;place-items:center;perspective:650px;flex:0 0 auto}
      .pie3d{position:relative;width:150px;height:150px;transform-style:preserve-3d;transform:perspective(650px) rotateX(58deg) rotateZ(-8deg);border-radius:50%}
      .pie3d-depth,.pie3d-top{position:absolute;inset:0;border-radius:50%;background:var(--pie-bg)}
      .pie3d-depth{transform:translateY(11px);filter:brightness(.68)}
      .pie3d-top{box-shadow:0 9px 18px rgba(16,24,40,.16)}
      .pie3d-highlight{position:absolute;inset:8px;border-radius:50%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.14),transparent 34%);pointer-events:none}
      .pie3d-total{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotateZ(8deg) rotateX(-58deg);text-align:center;z-index:3;pointer-events:none;white-space:nowrap}
      .pie3d-total b{display:block;font-size:21px;line-height:1.05;color:#172033}
      .pie3d-total span{display:block;font-size:9px;color:#667085;margin-top:3px;text-transform:uppercase;letter-spacing:.08em}
      .pie3d-legend{display:grid;gap:7px;font-size:11px;min-width:150px;max-width:230px}
      .pie3d-legend-row{display:grid;grid-template-columns:10px minmax(0,1fr) auto;gap:7px;align-items:start}
      .pie3d-dot{width:10px;height:10px;border-radius:50%;margin-top:3px;box-shadow:0 0 0 1px rgba(16,24,40,.08)}
      .pie3d-name{line-height:1.25;color:#344054}
      .pie3d-value{white-space:nowrap;font-weight:800;color:#172033}
      @media(max-width:760px){.pie3d-wrap{gap:10px}.pie3d-stage{width:145px;height:145px}.pie3d{width:128px;height:128px}.pie3d-legend{min-width:135px;font-size:10px}.pie3d-total b{font-size:18px}}
    `;
    document.head.appendChild(style);
  }

  function escapeValue(value) {
    return typeof window.esc === 'function'
      ? window.esc(value)
      : String(value ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  function counts(data, key) {
    const map = {};
    data.forEach(row => {
      const value = row[key] || 'Tidak diisi';
      map[value] = (map[value] || 0) + 1;
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }

  function colorFor(key, category, index) {
    const mapping = CATEGORY_COLORS[key] || {};
    const fixed = mapping[category];
    return fixed || (PALETTES[key] || PALETTES.default)[index % (PALETTES[key] || PALETTES.default).length];
  }

  function renderPie3D(id, data, key) {
    const host = document.getElementById(id);
    if (!host) return;
    injectStyles();

    const rows = Array.isArray(data) && data.every(Array.isArray) ? data : counts(data, key);
    const total = rows.reduce((sum, row) => sum + row[1], 0);
    const totalLabel=key==='pembayaran'?'Total Booking':key==='status'?'Total Leads':'Total';
    const totalMarkup='<div class="chart-total"><span>'+totalLabel+'</span><b>'+Number(total).toLocaleString('id-ID')+'</b></div>';
    if (!rows.length || !total) {
      host.innerHTML = '<div class="empty">Tidak ada data</div>'+totalMarkup;
      return;
    }

    const colors = rows.map(([name], index) => colorFor(key, name, index));
    let cursor = 0;
    const parts = rows.map(([, value], index) => {
      const start = cursor;
      cursor += (value / total) * 100;
      return `${colors[index]} ${start}% ${cursor}%`;
    });
    const gradient = `conic-gradient(${parts.join(',')})`;

    const legendRows = rows.map(([name, value], index) => {
      const pct = (value / total * 100).toFixed(1).replace('.', ',');
      return `<div class="pie3d-legend-row"><i class="pie3d-dot" style="background:${colors[index]}"></i><span class="pie3d-name">${escapeValue(name)}</span><span class="pie3d-value">${value} · ${pct}%</span></div>`;
    }).join('');

    host.innerHTML = `
      <div class="pie3d-wrap">
        <div class="pie3d-stage" aria-label="Grafik pie 3D">
          <div class="pie3d" style="--pie-bg:${gradient}">
            <div class="pie3d-depth"></div>
            <div class="pie3d-top"></div>
            <div class="pie3d-highlight"></div>
          </div>
        </div>
        <div class="pie3d-legend">${legendRows}</div>
      </div>${totalMarkup}`;
  }

  function patchRenderers() {
    if (typeof window.renderDonut === 'function' && !window.renderDonut.__pie3dPatchedV23) {
      const renderPie = function(id, data, key) { renderPie3D(id, data, key); };
      renderPie.__pie3dPatchedV23 = true;
      window.renderDonut = renderPie;
    }
  }

  window.mmrPie3D = renderPie3D;
  injectStyles();
  const timer = setInterval(() => {
    patchRenderers();
    if (typeof window.renderDonut === 'function' && window.renderDonut.__pie3dPatchedV23) {
      clearInterval(timer);
      if (typeof window.renderDashboard === 'function') window.renderDashboard();
    }
  }, 100);
  setTimeout(() => clearInterval(timer), 10000);
})();

