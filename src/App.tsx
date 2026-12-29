import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Plus, Trash2, FileDown, MapPin, CalendarDays, ImagePlus, Wallet, Landmark, ClipboardList, CheckCircle2, Camera, ChevronDown } from 'lucide-react';

type DayKey='senin'|'selasa'|'rabu'|'kamis'|'jumat'|'sabtu'|'minggu';
type Entry={transfer:number;cash:number;transferPhoto:string;receiptPhoto:string;status:'ops'|'belum'};
type Point={id:string;name:string;days:Record<DayKey,Entry>};
const days:DayKey[]=['senin','selasa','rabu','kamis','jumat','sabtu','minggu'];
const groups:DayKey[][]=[['senin','selasa'],['rabu','kamis'],['jumat','sabtu','minggu']];
const emptyEntry=():Entry=>({transfer:0,cash:0,transferPhoto:'',receiptPhoto:'',status:'ops'});
const newPoint=(name=''):Point=>({id:crypto.randomUUID(),name,days:Object.fromEntries(days.map(d=>[d,emptyEntry()])) as Record<DayKey,Entry>});
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
const STORE='kdmp-omzet-kecamatan-v1';
function App(){
 const [district,setDistrict]=useState('Tekung'); const [period,setPeriod]=useState(''); const [points,setPoints]=useState<Point[]>([newPoint('')]); const [active,setActive]=useState(0); const [saved,setSaved]=useState(true);
 useEffect(()=>{const raw=localStorage.getItem(STORE);if(raw){try{const x=JSON.parse(raw);setDistrict(x.district||'Tekung');setPeriod(x.period||'');setPoints(x.points?.length?x.points:[newPoint('')]);}catch{}}},[]);
 useEffect(()=>{localStorage.setItem(STORE,JSON.stringify({district,period,points}));setSaved(true)},[district,period,points]);
 const totals=useMemo(()=>points.reduce((a,p)=>{days.forEach(d=>{a.transfer+=p.days[d].transfer||0;a.cash+=p.days[d].cash||0});return a},{transfer:0,cash:0}),[points]);
 const patchEntry=(pointId:string,day:DayKey,patch:Partial<Entry>)=>setPoints(old=>old.map(p=>p.id===pointId?{...p,days:{...p.days,[day]:{...p.days[day],...patch}}}:p));
 const upload=(pointId:string,day:DayKey,field:'transferPhoto'|'receiptPhoto',file?:File)=>{if(!file)return;const reader=new FileReader();reader.onload=()=>patchEntry(pointId,day,{[field]:String(reader.result)});reader.readAsDataURL(file)};
 const addPoint=()=>{setPoints(p=>[...p,newPoint('')]);setActive(points.length)};
 const removePoint=(id:string)=>{if(points.length===1)return;const next=points.filter(p=>p.id!==id);setPoints(next);setActive(Math.max(0,Math.min(active,next.length-1)))};
 const exportPDF=async()=>{const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:[215,330]});const W=330,H=215;
   for(let gi=0;gi<3;gi++){if(gi)pdf.addPage([215,330],'landscape');pdf.setFillColor(18,61,50);pdf.rect(0,0,W,25,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(15);pdf.text('LAPORAN OMZET KDMP TINGKAT KECAMATAN',10,10);pdf.setFontSize(11);pdf.text('KECAMATAN '+district.toUpperCase()+'  |  PERIODE: '+(period||'________________'),10,18);
   const group=groups[gi];const top=32;const cols=group.length;const left=8;const colW=(W-16)/cols;
   group.forEach((d,di)=>{const x=left+di*colW;pdf.setFillColor(232,241,237);pdf.rect(x,top,colW-2,10,'F');pdf.setTextColor(18,61,50);pdf.setFontSize(10);pdf.setFont('helvetica','bold');pdf.text(d.toUpperCase(),x+3,top+7)});
   const headerY=top+15;const rowH=Math.min(38,Math.max(22,(H-headerY-35)/Math.max(points.length,1)));
   points.forEach((p,pi)=>{const y=headerY+pi*rowH;if(y+rowH>H-25)return;pdf.setDrawColor(205,216,210);pdf.setFillColor(pi%2?250:255,pi%2?252:255,pi%2?250:255);pdf.rect(left,y,W-16,rowH,'FD');pdf.setTextColor(30,45,38);pdf.setFont('helvetica','bold');pdf.setFontSize(8);pdf.text((pi+1)+'. '+(p.name||'NAMA TITIK KDMP BELUM DIISI').toUpperCase(),left+2,y+5);
     group.forEach((d,di)=>{const x=left+di*colW;const e=p.days[d];const yy=y+9;pdf.setFont('helvetica','normal');pdf.setFontSize(7);pdf.text('Transfer: '+money(e.transfer),x+3,yy);pdf.text('Tunai: '+money(e.cash),x+3,yy+5);pdf.setFont('helvetica','bold');pdf.text('Total: '+money(e.transfer+e.cash),x+3,yy+10);pdf.setFont('helvetica','normal');pdf.text(e.status==='belum'?'BELUM OPERASIONAL':'OPERASIONAL',x+3,yy+15);
       const imgY=yy+17;const imgW=Math.min(23,(colW-10)/2);if(e.transferPhoto)try{pdf.addImage(e.transferPhoto,'JPEG',x+3,imgY,imgW,Math.min(13,rowH-19));}catch{}if(e.receiptPhoto)try{pdf.addImage(e.receiptPhoto,'JPEG',x+5+imgW,imgY,imgW,Math.min(13,rowH-19));}catch{}
     });
   });
   const sumY=H-19;pdf.setFillColor(18,61,50);pdf.rect(8,sumY,W-16,11,'F');let t=0,c=0;points.forEach(p=>group.forEach(d=>{if(p.days[d].status==='ops'){t+=p.days[d].transfer;c+=p.days[d].cash}}));pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(9);pdf.text('REKAP '+group.map(x=>x.toUpperCase()).join(' + ')+'     TRANSFER: '+money(t)+'     TUNAI: '+money(c)+'     TOTAL: '+money(t+c),12,sumY+7.2);
   }
   pdf.save('Laporan-Omzet-Kecamatan-'+district+'-'+(period||'Mingguan')+'.pdf');
 };
 const point=points[active];
 return <div className="app"><aside className="sidebar"><div className="brand"><div className="brandIcon">KD</div><div><b>KDMP TUKUM</b><small>PELAPORAN KECAMATAN</small></div></div><div className="sideLabel">MENU UTAMA</div><div className="nav active"><ClipboardList size={18}/> Input Laporan</div><div className="sideInfo"><span className="dot"/>{saved?'Tersimpan otomatis':'Menyimpan...'}</div><div className="sideBottom">Laporan Omzet<br/><b>Versi 1.0.0</b></div></aside>
 <main className="main"><header><div><div className="eyebrow">SISTEM PELAPORAN KDMP</div><h1>Laporan Omzet Kecamatan</h1><p>Input bukti dan nominal omzet seluruh titik KDMP desa dalam satu laporan.</p></div><button className="primary" onClick={exportPDF}><FileDown size={17}/> Unduh PDF F4</button></header>
 <section className="summary"><div className="sumCard"><div className="sumIcon"><MapPin/></div><div><small>JUMLAH TITIK KDMP</small><strong>{points.length} <em>titik</em></strong></div></div><div className="sumCard"><div className="sumIcon"><Landmark/></div><div><small>TOTAL TRANSFER / QRIS</small><strong>{money(totals.transfer)}</strong></div></div><div className="sumCard"><div className="sumIcon"><Wallet/></div><div><small>TOTAL OMZET TUNAI</small><strong>{money(totals.cash)}</strong></div></div></section>
 <section className="panel meta"><div className="sectionTitle"><div><span className="step">01</span><div><h2>Identitas laporan</h2><p>Tentukan wilayah dan periode laporan mingguan.</p></div></div></div><div className="metaFields"><label>KECAMATAN<input value={district} onChange={e=>setDistrict(e.target.value)} placeholder="Nama kecamatan"/></label><label>PERIODE MINGGUAN<div className="inputIcon"><CalendarDays size={16}/><input value={period} onChange={e=>setPeriod(e.target.value)} placeholder="Contoh: 23–29 November 2026"/></div></label></div></section>
 <section className="panel"><div className="sectionTitle"><div><span className="step">02</span><div><h2>Daftar titik KDMP desa</h2><p>Tambahkan seluruh desa yang dilaporkan dalam kecamatan ini.</p></div></div><button className="secondary" onClick={addPoint}><Plus size={16}/> Tambah titik</button></div>
 <div className="workspace"><div className="pointList">{points.map((p,i)=><button key={p.id} className={'pointTab '+(active===i?'selected':'')} onClick={()=>setActive(i)}><span className="pointNum">{String(i+1).padStart(2,'0')}</span><span>{p.name||'Titik KDMP baru'}</span><ChevronDown size={14}/></button>)}</div>
 {point&&<div className="pointEditor"><div className="pointHead"><div><small>SEDANG DIEDIT</small><h3>Titik KDMP {String(active+1).padStart(2,'0')}</h3></div>{points.length>1&&<button className="iconButton danger" onClick={()=>removePoint(point.id)} title="Hapus titik"><Trash2 size={17}/></button>}</div>
 <label className="fullLabel">NAMA TITIK / DESA<input value={point.name} onChange={e=>setPoints(old=>old.map(p=>p.id===point.id?{...p,name:e.target.value}:p))} placeholder="Contoh: KDMP Labruk Lor"/></label>
 <div className="dayTabs">{days.map((d,i)=><span key={d} className="dayPill">{['S','S','R','K','J','S','M'][i]}<small>{d.slice(0,3)}</small></span>)}</div>
 <div className="dayForms">{days.map((d,i)=>{const e=point.days[d];return <div className="dayCard" key={d}><div className="dayTitle"><b>{d.toUpperCase()}</b><label className="switchLabel"><input type="checkbox" checked={e.status==='belum'} onChange={ev=>patchEntry(point.id,d,{status:ev.target.checked?'belum':'ops',...(ev.target.checked?{transfer:0,cash:0}:{})})}/> Belum ops</label></div>
 <div className="amountGrid"><label>TRANSFER / QRIS (Rp)<input type="number" min="0" value={e.transfer||''} onChange={ev=>patchEntry(point.id,d,{transfer:Number(ev.target.value)})} placeholder="0" disabled={e.status==='belum'}/></label><label>OMZET TUNAI (Rp)<input type="number" min="0" value={e.cash||''} onChange={ev=>patchEntry(point.id,d,{cash:Number(ev.target.value)})} placeholder="0" disabled={e.status==='belum'}/></label></div>
 <div className="uploadGrid"><label className="uploadBox"><input type="file" accept="image/*" onChange={ev=>upload(point.id,d,'transferPhoto',ev.target.files?.[0])}/><ImagePlus size={17}/><span>{e.transferPhoto?'Bukti transfer terunggah':'Foto bukti transfer'}</span></label><label className="uploadBox"><input type="file" accept="image/*" onChange={ev=>upload(point.id,d,'receiptPhoto',ev.target.files?.[0])}/><Camera size={17}/><span>{e.receiptPhoto?'Foto struk terunggah':'Foto struk close shift'}</span></label></div>
 <div className="dayTotal">Total hari ini <b>{money(e.status==='ops'?e.transfer+e.cash:0)}</b></div></div>})}</div></div>}</div></section>
 <footer><span><CheckCircle2 size={15}/> Data tersimpan otomatis di perangkat ini</span><button className="primary" onClick={exportPDF}><FileDown size={17}/> Generate laporan PDF F4</button></footer>
 </main></div>
}
export default App;