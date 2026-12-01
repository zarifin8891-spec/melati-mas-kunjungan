import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function renderer(){const host={innerHTML:''},window={};const document={getElementById:id=>id==='chart'?host:{},createElement:()=>({}),head:{appendChild(){}}};vm.runInNewContext(fs.readFileSync('pie3d-dashboard-v23.js','utf8'),{window,document,setInterval:()=>1,clearInterval(){},setTimeout:()=>1});return {host,draw:window.mmrPie3D};}
test('payment total remains exact and is outside transformed 3D pie',()=>{const h=renderer();h.draw('chart',[['KPR',4],['Cash Keras',1]],'pembayaran');assert(h.host.innerHTML.includes('Total Booking</span><b>5</b>'));assert(!h.host.innerHTML.includes('class="pie3d-total"'));assert(h.host.innerHTML.indexOf('class="chart-total"')>h.host.innerHTML.indexOf('class="pie3d-legend"'));assert(h.host.innerHTML.includes('conic-gradient'));});
test('lead total and empty total both remain visible',()=>{const h=renderer();h.draw('chart',[['Sudah survei',55],['Booking (riwayat)',5],['Batal',1]],'status');assert(h.host.innerHTML.includes('Total Leads</span><b>61</b>'));h.draw('chart',[],'status');assert(h.host.innerHTML.includes('Tidak ada data'));assert(h.host.innerHTML.includes('Total Leads</span><b>0</b>'));});
