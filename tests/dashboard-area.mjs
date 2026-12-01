import fs from 'node:fs';
const source=fs.readFileSync('crm-analytics.js','utf8');
console.log(await (async()=>{

const assert=(value,message)=>{if(!value)throw Error(message);};
const nodes=new Map();
const document={readyState:'loading',addEventListener(){},getElementById(id){if(!nodes.has(id))nodes.set(id,{value:id==='analytics-from'?'2026-11-01':id==='analytics-to'?'2026-12-01':'',innerHTML:'',hidden:true,setAttribute(){},insertAdjacentHTML(_,v){this.innerHTML+=v;}});return nodes.get(id);}};
let report,pies=0;
const sb={rpc:async()=>({data:report})};
const window={mmrPie3D:()=>{pies++;}};
const ending=" if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();";
new Function('document','window','sb',source.replace(ending,' window.chartTest={areaTrend,dashboard};'))(document,window,sb);
const draw=window.chartTest.areaTrend;
assert(draw([]).includes('Belum ada data'),'Empty series has clear state');
for(const weeks of [
 [{minggu:'2026-12-01',leads:0,visits:0}],
 [{minggu:'2026-12-01',leads:12,visits:6}],
 [{minggu:'2026-12-01',leads:0,visits:0},{minggu:'2026-11-23',leads:9,visits:3}],
 Array.from({length:8},(_,i)=>({minggu:'2026-11-'+String(i+1).padStart(2,'0'),leads:i*20,visits:i}))
]){
 const html=draw(weeks);
 assert(!/NaN|Infinity/.test(html),'Finite area coordinates');
 assert((html.match(/<polygon/g)||[]).length===2,'Two filled area series');
 assert((html.match(/<circle/g)||[]).length===weeks.length*2,'Tooltip point for each series and week');
 assert(html.includes('Data grafik'),'Exact values available');
}
const sorted=draw([{minggu:'2026-12-01',leads:1,visits:0},{minggu:'2026-11-23',leads:9,visits:3}]);
assert(sorted.indexOf('23 Nov')<sorted.indexOf('01 Des'),'Chronological points');
report={kpi:{leads:61,visits:61,booking:5,akad:0,surveyed:61,biaya:0,cpl:0,overdue:0,pending_schedule:60,historical_booking:5,batal:1,baru:0},weeks:[{minggu:'2026-11-23',leads:10,visits:7}],sources:[{sumber:'Instagram',leads:6,survei:6,booking:1,akad:0}],sales:[],objections:[],interests:[],social:[],payments:[['KPR',4]],statuses:[['Sudah survei',55]]};
await window.chartTest.dashboard();
const html=nodes.get('analytics-content').innerHTML;
assert(!html.includes('Termasuk 5 booking riwayat'),'Crossed-out notice removed');
assert(html.includes('analytics-summary-grid'),'Summary tables grouped');
assert(html.includes('Funnel Penjualan')&&html.includes('Leads per Sumber')&&html.includes('Kinerja Sales'),'Three table panels retained');
assert(html.includes('<svg')&&!html.includes('trend-bars'),'Area replaces bars');
assert(pies===2,'Both pie charts still render');
assert(nodes.get('analytics-source').innerHTML.includes('Total Leads</span><b>61</b>'),'Source panel total uses all leads, not only visible source rows');
assert(nodes.get('analytics-error').hidden,'No period element error');

const queries=[];
sb.rpc=async(name,args)=>{
 assert(name==='mmr_v2_dashboard','Reuse existing authorized reader');
 assert(args.p_to>=args.p_from,'Extension validates short filter range');
 queries.push(args);
 const weeks=Array.from({length:8},(_,i)=>{const day=new Date(args.p_from+'T12:00:00Z');day.setUTCDate(day.getUTCDate()+7*i);return {minggu:day.toISOString().slice(0,10),leads:i,visits:i};});
 return {data:{...report,kpi:{...report.kpi,leads:args.p_from==='2026-11-01'?61:999},weeks}};
};
nodes.get('analytics-to').value='2026-11-02';
await window.chartTest.dashboard();
const full=nodes.get('analytics-content').innerHTML;
assert(queries.length===2,'Two reads supply twelve weeks');
assert(queries[1].p_from==='2026-12-27','Extension starts exactly eight weeks later');
assert((full.match(/<circle/g)||[]).length===24,'All twelve weeks have both series');
assert(full.includes('Total Leads</span><b>61</b>'),'KPI retains original selected range');
assert(full.lastIndexOf('class="area-fill')<full.indexOf('class="area-line'),'Both fills precede both lines');
assert(full.includes('r="5"')&&full.includes('r="2.7"'),'Coincident series use distinct nested markers');
assert(full.includes('Tren 12 Minggu'),'Twelve-week panel title');

return 'PASS: empty/zero/single/12-week area, coincident series, nested markers, original KPI range, existing reader, grouped tables and pie rendering.';

})());
