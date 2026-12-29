import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Plus, Trash2, FileDown, MapPin, CalendarDays, ImagePlus, Wallet, Landmark, ClipboardList, CheckCircle2, Camera, ChevronDown, AlertTriangle } from 'lucide-react';

type DayKey='senin'|'selasa'|'rabu'|'kamis'|'jumat'|'sabtu'|'minggu';
type Entry={transfer:number;cash:number;transferPhoto:string;receiptPhoto:string;status:'ops'|'belum'};
type Point={id:string;name:string;days:Record<DayKey,Entry>};
const days:DayKey[]=['senin','selasa','rabu','kamis','jumat','sabtu','minggu'];
const groups:DayKey[][]=[['senin','selasa'],['rabu','kamis'],['jumat','sabtu','minggu']];
const emptyEntry=():Entry=>({transfer:0,cash:0,transferPhoto:'',receiptPhoto:'',status:'ops'});
const newPoint=(name=''):Point=>({id:crypto.randomUUID(),name,days:Object.fromEntries(days.map(d=>[d,emptyEntry()])) as Record<DayKey,Entry>});
const money=(n:number)=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(n||0);
const STORE='kdmp-omzet-kecamatan-v1';

// Foto dinormalisasi menjadi JPEG dan diperkecil agar ukuran penyimpanan lokal terkendali.
const compressImage=(file:File)=>new Promise<string>((resolve,reject)=>{
 const reader=new FileReader();
 reader.onerror=()=>reject(new Error('Foto gagal dibaca.'));
 reader.onload=()=>{
  const img=new Image();
  img.onerror=()=>reject(new Error('Format foto tidak dapat dibaca.'));
  img.onload=()=>{
   const scale=Math.min(1,1000/Math.max(img.width,img.height));
   const canvas=document.createElement('canvas');
   canvas.width=Math.max(1,Math.round(img.width*scale));canvas.height=Math.max(1,Math.round(img.height*scale));
   const ctx=canvas.getContext('2d');if(!ctx){reject(new Error('Pemrosesan foto tidak tersedia.'));return;}
   ctx.drawImage(img,0,0,canvas.width,canvas.height);
   resolve(canvas.toDataURL('image/jpeg',0.68));
  };
  img.src=String(reader.result);
 };
 reader.readAsDataURL(file);
});

function App(){
 const [district,setDistrict]=useState('Tekung');
 const [points,setPoints]=useState<Point[]>([newPoint('')]);
 const [dayDates,setDayDates]=useState<Record<DayKey,string>>({senin:'',selasa:'',rabu:'',kamis:'',jumat:'',sabtu:'',minggu:''});
 const [active,setActive]=useState(0);
 const [saved,setSaved]=useState(true);
 const [notice,setNotice]=useState('');
 useEffect(()=>{const raw=localStorage.getItem(STORE);if(raw){try{const x=JSON.parse(raw);setDistrict(x.district||'Tekung');setDayDates({...{senin:'',selasa:'',rabu:'',kamis:'',jumat:'',sabtu:'',minggu:''},...(x.dayDates||{})});setPoints(x.points?.length?x.points.map((p:Point)=>({...p,days:Object.fromEntries(days.map(d=>[d,{...emptyEntry(),...p.days?.[d]}])) as Record<DayKey,Entry>})):[newPoint('')]);}catch{setNotice('Data tersimpan sebelumnya tidak dapat dibaca.')}}},[]);
 useEffect(()=>{
  try{localStorage.setItem(STORE,JSON.stringify({district,dayDates,points}));setSaved(true);}
  catch{setSaved(false);setNotice('Penyimpanan browser penuh. Hapus beberapa foto atau ekspor PDF sebagai cadangan.');}
 },[district,dayDates,points]);
 const totals=useMemo(()=>points.reduce((a,p)=>{days.forEach(d=>{if(p.days[d].status==='ops'){a.transfer+=p.days[d].transfer||0;a.cash+=p.days[d].cash||0}});return a},{transfer:0,cash:0}),[points]);
 const patchEntry=(pointId:string,day:DayKey,patch:Partial<Entry>)=>setPoints(old=>old.map(p=>p.id===pointId?{...p,days:{...p.days,[day]:{...p.days[day],...patch}}}:p));
 const upload=async(pointId:string,day:DayKey,field:'transferPhoto'|'receiptPhoto',file?:File)=>{
  if(!file)return;
  if(!file.type.startsWith('image/')){setNotice('File harus berupa gambar.');return;}
  try{const data=await compressImage(file);patchEntry(pointId,day,{[field]:data});setNotice('Foto berhasil diunggah dan dioptimalkan.');}
  catch{setNotice('Foto gagal diproses. Coba gunakan file gambar lain.');}
 };
 const addPoint=()=>{setPoints(p=>[...p,newPoint('')]);setActive(points.length)};
 const removePoint=(id:string)=>{if(points.length===1)return;const next=points.filter(p=>p.id!==id);setPoints(next);setActive(Math.max(0,Math.min(active,next.length-1)))};
 const exportPDF=()=>{
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:[215,330],compress:true});
  const W=215,H=330,left=7,right=7,footerY=H-17;
  for(let gi=0;gi<3;gi++){
   if(gi)pdf.addPage([215,330],'portrait');
   pdf.setFillColor(18,61,50);pdf.rect(0,0,W,25,'F');
   pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(15);
   pdf.text('LAPORAN OMZET KDMP TINGKAT KECAMATAN',10,10);
   pdf.setFontSize(10);pdf.text('KECAMATAN '+(district||'________________').toUpperCase(),10,18);
   const group=groups[gi],top=30,cols=group.length,colW=(W-left-right)/cols;
   group.forEach((d,di)=>{const x=left+di*colW;pdf.setFillColor(232,241,237);pdf.rect(x,top,colW-1,9,'F');pdf.setTextColor(18,61,50);pdf.setFontSize(9);pdf.setFont('helvetica','bold');pdf.text(d.toUpperCase()+'  '+(dayDates[d]||'__/__/____'),x+2,top+6.2)});
   const headerY=top+12,available=Math.max(8,footerY-headerY-3),rowH=available/Math.max(points.length,1);
   // Semua titik dirender; tinggi baris menyesuaikan jumlah titik, tanpa melewati batas halaman.
   points.forEach((p,pi)=>{
    const y=headerY+pi*rowH;
    pdf.setDrawColor(205,216,210);pdf.setFillColor(pi%2?248:255,pi%2?251:255,pi%2?249:255);pdf.rect(left,y,W-left-right,rowH,'FD');
    const compact=rowH<12, titleSize=compact?5.2:Math.min(8,rowH<18?6:8);
    pdf.setTextColor(30,45,38);pdf.setFont('helvetica','bold');pdf.setFontSize(titleSize);
    const name=(pi+1)+'. '+(p.name||'NAMA TITIK KDMP BELUM DIISI').toUpperCase();
    pdf.text(pdf.splitTextToSize(name,Math.max(25,cols===3?35:70)).slice(0,2),left+2,y+Math.min(4.5,rowH*.45));
    group.forEach((d,di)=>{
     const x=left+di*colW,e=p.days[d],pad=2;
     const textSize=compact?4.5:rowH<18?5.3:6.3;
     pdf.setFont('helvetica','normal');pdf.setFontSize(textSize);pdf.setTextColor(45,60,51);
     const base=y+(compact?2.8:6.5);
     const lineGap=compact?2.2:3.2;
     pdf.text('Transfer '+money(e.status==='ops'?e.transfer:0),x+pad,base);
     if(rowH>=7)pdf.text('Tunai '+money(e.status==='ops'?e.cash:0),x+pad,base+lineGap);
     if(rowH>=10)pdf.text('Total '+money(e.status==='ops'?e.transfer+e.cash:0),x+pad,base+lineGap*2);
     if(rowH>=13){pdf.setFont('helvetica','bold');pdf.text(e.status==='belum'?'BELUM OPS':'OPERASIONAL',x+pad,base+lineGap*3);}
     // Bukti tetap disertakan sebagai thumbnail bila ruang baris mencukupi.
     if(rowH>=17){
      const imgY=y+rowH-6.5,imgW=Math.min(12,(colW-7)/2),imgH=5.5;
      if(e.transferPhoto)try{pdf.addImage(e.transferPhoto,'JPEG',x+pad,imgY,imgW,imgH,undefined,'FAST');}catch{}
      if(e.receiptPhoto)try{pdf.addImage(e.receiptPhoto,'JPEG',x+pad+imgW+1,imgY,imgW,imgH,undefined,'FAST');}catch{}
     }else if(rowH>=14&&(e.transferPhoto||e.receiptPhoto)){
      pdf.setFontSize(4.5);pdf.text('Bukti foto tersedia',x+pad,y+rowH-1.5);
     }
    });
   });
   const sumY=H-14;let t=0,c=0;
   points.forEach(p=>group.forEach(d=>{if(p.days[d].status==='ops'){t+=p.days[d].transfer;c+=p.days[d].cash}}));
   pdf.setFillColor(18,61,50);pdf.rect(left,sumY,W-left-right,10,'F');pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(8);
   pdf.text('REKAP '+group.map(x=>x.toUpperCase()).join(' + ')+'   TRANSFER: '+money(t)+'   TUNAI: '+money(c)+'   TOTAL: '+money(t+c),left+3,sumY+6.5);
   pdf.setTextColor(90,105,96);pdf.setFontSize(5);pdf.setFont('helvetica','normal');pdf.text('Halaman '+(gi+1)+' dari 3  |  F4 Portrait',W-right, H-1,{align:'right'});
  }
  pdf.save('Laporan-Omzet-Kecamatan-'+(district||'KDMP')+'.pdf');
 };
 const point=points[active];
 return <div className="app"><aside className="sidebar"><div className="brand"><div className="brandIcon">KD</div><div><b>KDMP TUKUM</b><small>PELAPORAN KECAMATAN</small></div></div><div className="sideLabel">MENU UTAMA</div><div className="nav active"><ClipboardList size={18}/> Input Laporan</div><div className="sideInfo"><span className="dot"/>{saved?'Tersimpan otomatis':'Penyimpanan perlu perhatian'}</div><div className="sideBottom">Laporan Omzet<br/><b>Versi 1.0.1</b></div></aside>
 <main className="main"><header><div><div className="eyebrow">SISTEM PELAPORAN KDMP</div><h1>Laporan Omzet Kecamatan</h1><p>Input bukti dan nominal omzet seluruh titik KDMP desa dalam satu laporan.</p></div><button className="primary" onClick={exportPDF}><FileDown size={17}/> Unduh PDF F4 Portrait</button></header>
 {notice&&<div className="notice"><AlertTriangle size={16}/><span>{notice}</span><button onClick={()=>setNotice('')} aria-label="Tutup">×</button></div>}
 <section className="summary"><div className="sumCard"><div className="sumIcon"><MapPin/></div><div><small>JUMLAH TITIK KDMP</small><strong>{points.length} <em>titik</em></strong></div></div><div className="sumCard"><div className="sumIcon"><Landmark/></div><div><small>TOTAL TRANSFER / QRIS</small><strong>{money(totals.transfer)}</strong></div></div><div className="sumCard"><div className="sumIcon"><Wallet/></div><div><small>TOTAL OMZET TUNAI</small><strong>{money(totals.cash)}</strong></div></div></section>
 <section className="panel meta"><div className="sectionTitle"><div><span className="step">01</span><div><h2>Identitas laporan</h2><p>Tentukan wilayah kecamatan. Tanggal diisi pada masing-masing hari.</p></div></div></div><div className="metaFields"><label>KECAMATAN<input value={district} onChange={e=>setDistrict(e.target.value)} placeholder="Nama kecamatan"/></label></div><div className="dateGrid">{days.map(d=><label key={d}>{d.toUpperCase()}<input type="date" value={dayDates[d]} onChange={e=>setDayDates(old=>({...old,[d]:e.target.value}))}/></label>)}</div></section>
 <section className="panel"><div className="sectionTitle"><div><span className="step">02</span><div><h2>Daftar titik KDMP desa</h2><p>Tambahkan seluruh desa yang dilaporkan dalam kecamatan ini.</p></div></div><button className="secondary" onClick={addPoint}><Plus size={16}/> Tambah titik</button></div>
 <div className="workspace"><div className="pointList">{points.map((p,i)=><button key={p.id} className={'pointTab '+(active===i?'selected':'')} onClick={()=>setActive(i)}><span className="pointNum">{String(i+1).padStart(2,'0')}</span><span>{p.name||'Titik KDMP baru'}</span><ChevronDown size={14}/></button>)}</div>
 {point&&<div className="pointEditor"><div className="pointHead"><div><small>SEDANG DIEDIT</small><h3>Titik KDMP {String(active+1).padStart(2,'0')}</h3></div>{points.length>1&&<button className="iconButton danger" onClick={()=>removePoint(point.id)} title="Hapus titik"><Trash2 size={17}/></button>}</div>
 <label className="fullLabel">NAMA TITIK / DESA<input value={point.name} onChange={e=>setPoints(old=>old.map(p=>p.id===point.id?{...p,name:e.target.value}:p))} placeholder="Contoh: KDMP Labruk Lor"/></label>
 <div className="dayTabs">{days.map((d,i)=><span key={d} className="dayPill">{['S','S','R','K','J','S','M'][i]}<small>{d.slice(0,3)}</small></span>)}</div>
 <div className="dayForms">{days.map(d=>{const e=point.days[d];return <div className="dayCard" key={d}><div className="dayTitle"><b>{d.toUpperCase()}</b><label className="switchLabel"><input type="checkbox" checked={e.status==='belum'} onChange={ev=>patchEntry(point.id,d,{status:ev.target.checked?'belum':'ops',...(ev.target.checked?{transfer:0,cash:0}:{})})}/> Belum ops</label></div>
 <div className="amountGrid"><label>TRANSFER / QRIS (Rp)<input type="number" min="0" value={e.transfer||''} onChange={ev=>patchEntry(point.id,d,{transfer:Math.max(0,Number(ev.target.value))})} placeholder="0" disabled={e.status==='belum'}/></label><label>OMZET TUNAI (Rp)<input type="number" min="0" value={e.cash||''} onChange={ev=>patchEntry(point.id,d,{cash:Math.max(0,Number(ev.target.value))})} placeholder="0" disabled={e.status==='belum'}/></label></div>
 <div className="uploadGrid"><label className="uploadBox"><input type="file" accept="image/*" onChange={ev=>upload(point.id,d,'transferPhoto',ev.target.files?.[0])}/><ImagePlus size={17}/><span>{e.transferPhoto?'Bukti transfer terunggah':'Foto bukti transfer'}</span></label><label className="uploadBox"><input type="file" accept="image/*" onChange={ev=>upload(point.id,d,'receiptPhoto',ev.target.files?.[0])}/><Camera size={17}/><span>{e.receiptPhoto?'Foto struk terunggah':'Foto struk close shift'}</span></label></div>
 <div className="dayTotal">Total hari ini <b>{money(e.status==='ops'?e.transfer+e.cash:0)}</b></div></div>})}</div></div>}</div></section>
 <footer><span><CheckCircle2 size={15}/> Data tersimpan otomatis di perangkat ini</span><button className="primary" onClick={exportPDF}><FileDown size={17}/> Generate laporan PDF F4 Portrait</button></footer>
 </main></div>
}
export default App;
