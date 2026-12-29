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
 const [previewUrl,setPreviewUrl]=useState('');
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
 const exportPDF=(preview=false)=>{
  const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:[215,330],compress:true});
  const W=215,H=330,left=7,right=7,usableW=W-left-right;
  const fmt=(n:number)=>money(n).replace(/\\s/g,' ');
  const drawImageFit=(data:string,x:number,y:number,w:number,h:number)=>{
   try{
    const prop=pdf.getImageProperties(data);
    const scale=Math.min(w/prop.width,h/prop.height);
    const iw=prop.width*scale,ih=prop.height*scale;
    pdf.addImage(data,'JPEG',x+(w-iw)/2,y+(h-ih)/2,iw,ih,undefined,'FAST');
   }catch{}
  };
  for(let gi=0;gi<3;gi++){
   if(gi)pdf.addPage([215,330],'portrait');
   const group=groups[gi];
   pdf.setFillColor(0,0,0);pdf.rect(0,0,W,23,'F');
   pdf.setTextColor(255,255,255);pdf.setFont('helvetica','bold');pdf.setFontSize(13);
   pdf.text('LAPORAN OMZET KDMP TINGKAT KECAMATAN',W/2,9,{align:'center'});
   pdf.setFontSize(10);pdf.text('KECAMATAN '+(district||'________________').toUpperCase(),W/2,17,{align:'center'});
   const top=27,bottom=8,blockH=(H-top-bottom)/Math.max(points.length,1);
   points.forEach((p,pi)=>{
    const y=top+pi*blockH;
    const titleH=Math.min(7,Math.max(4,blockH*.09));
    const headH=Math.min(8,Math.max(5,blockH*.10));
    const recapH=Math.min(18,Math.max(9,blockH*.22));
    const tableY=y+titleH;
    const bodyH=Math.max(8,blockH-titleH-headH-recapH);
    const labelW=31;
    const dayW=(usableW-labelW)/group.length;
    const row1H=bodyH*.56,row2H=bodyH-row1H;
    pdf.setDrawColor(40,40,40);pdf.setLineWidth(.25);
    pdf.setFillColor(235,235,235);pdf.rect(left,y,usableW,titleH,'FD');
    pdf.setTextColor(25,25,25);pdf.setFont('helvetica','bold');pdf.setFontSize(Math.min(8,Math.max(5,blockH*.075)));
    pdf.text((p.name||('TITIK KDMP '+(pi+1))).toUpperCase(),W/2,y+titleH*.68,{align:'center'});
    pdf.setFillColor(245,245,245);pdf.rect(left,tableY,labelW,headH,'FD');
    pdf.setFillColor(245,245,245);pdf.rect(left+labelW,tableY,usableW-labelW,headH,'FD');
    pdf.setTextColor(25,25,25);pdf.setFont('helvetica','bold');pdf.setFontSize(Math.min(7,Math.max(4,headH*.72)));
    pdf.text('KETERANGAN',left+1.5,tableY+headH*.68);
    pdf.text('TANGGAL',left+labelW+(usableW-labelW)/2,tableY+headH*.34,{align:'center'});
    group.forEach((d,di)=>{
     const x=left+labelW+di*dayW;
     pdf.setDrawColor(40,40,40);pdf.line(x,tableY,x,tableY+headH+bodyH);
     pdf.setFontSize(Math.min(6.5,Math.max(3.8,headH*.65)));
     const dateText=dayDates[d]?new Date(dayDates[d]+'T00:00:00').toLocaleDateString('id-ID',{day:'2-digit',month:'short',year:'numeric'}):'TANGGAL BELUM DIISI';
     pdf.text(d.toUpperCase()+', '+dateText.toUpperCase(),x+dayW/2,tableY+headH*.76,{align:'center',maxWidth:dayW-1});
    });
    pdf.setDrawColor(40,40,40);pdf.line(left,tableY+headH, W-right,tableY+headH);
    pdf.rect(left,tableY+headH,labelW,row1H);
    pdf.rect(left,tableY+headH+row1H,labelW,row2H);
    pdf.setFont('helvetica','bold');pdf.setFontSize(Math.min(7,Math.max(4,blockH*.07)));
    pdf.text(['BUKTI','TRANSFER','OMZET','TUNAI'],left+2,tableY+headH+Math.max(3,row1H*.18));
    pdf.text(['STRUK CLOSE','SHIFT'],left+2,tableY+headH+row1H+Math.max(3,row2H*.22));
    group.forEach((d,di)=>{
     const x=left+labelW+di*dayW,e=p.days[d];
     const cellY=tableY+headH;
     const pad=1.5,captionSize=Math.min(6,Math.max(3.5,blockH*.055));
     pdf.setFont('helvetica','bold');pdf.setFontSize(captionSize);pdf.setTextColor(35,35,35);
     if(e.status==='belum'){
      pdf.text('BELUM OPS',x+pad,cellY+Math.max(4,row1H*.18));
      pdf.text('BELUM OPS',x+pad,cellY+row1H+Math.max(4,row2H*.18));
     }else{
      const photoGap=3;
      const photoH=Math.max(0,row1H-photoGap-4);
      if(e.transferPhoto)drawImageFit(e.transferPhoto,x+pad,cellY+1,dayW-pad*2,photoH);
      else pdf.text('TIDAK ADA TRANSAKSI',x+pad,cellY+Math.max(4,row1H*.2),{maxWidth:dayW-3});
      pdf.setFont('helvetica','normal');pdf.setFontSize(captionSize);
      pdf.text('QRIS / TRANSFER: '+fmt(e.transfer),x+pad,cellY+row1H-1.2,{maxWidth:dayW-3});
      const y2=cellY+row1H;
      const photoH2=Math.max(0,row2H-photoGap-4);
      if(e.receiptPhoto)drawImageFit(e.receiptPhoto,x+pad,y2+1,dayW-pad*2,photoH2);
      else pdf.text('TIDAK ADA TRANSAKSI',x+pad,y2+Math.max(4,row2H*.2),{maxWidth:dayW-3});
      pdf.text('OMZET TUNAI: '+fmt(e.cash),x+pad,y2+row2H-1.2,{maxWidth:dayW-3});
     }
     pdf.setDrawColor(40,40,40);pdf.rect(x,cellY,dayW,bodyH);
    });
    const recapY=tableY+headH+bodyH;
    const sum=group.reduce((a,d)=>{const e=p.days[d];if(e.status==='ops'){a.transfer+=e.transfer||0;a.cash+=e.cash||0;}return a;},{transfer:0,cash:0});
    const lineH=recapH/3;
    pdf.setFont('helvetica','bold');pdf.setFontSize(Math.min(7,Math.max(4,blockH*.065)));pdf.setTextColor(25,25,25);
    [
     ['Total Omzet Tunai:',fmt(sum.cash)],
     ['Total Omzet QRIS:',fmt(sum.transfer)],
     ['Total Omzet Keseluruhan:',fmt(sum.cash+sum.transfer)]
    ].forEach((item,i)=>{
     const yy=recapY+i*lineH;
     pdf.setFillColor(i===2?235:255,i===2?235:255,i===2?235:255);
     pdf.rect(left,yy,usableW,lineH,'FD');
     pdf.text(item[0],left+2,yy+lineH*.68);
     pdf.text(item[1],W-right-2,yy+lineH*.68,{align:'right'});
    });
   });
   pdf.setTextColor(100,100,100);pdf.setFont('helvetica','normal');pdf.setFontSize(5);
   pdf.text('Halaman '+(gi+1)+' dari 3 | F4 Portrait',W-right,H-2,{align:'right'});
  }
  if(preview){const blobUrl=URL.createObjectURL(pdf.output('blob'));setPreviewUrl(old=>{if(old)URL.revokeObjectURL(old);return blobUrl;});}
  else pdf.save('Laporan-Omzet-Kecamatan-'+(district||'KDMP')+'.pdf');
 };
 const point=points[active];
 return <div className="app"><aside className="sidebar"><div className="brand"><div className="brandIcon">KD</div><div><b>KDMP TUKUM</b><small>PELAPORAN KECAMATAN</small></div></div><div className="sideLabel">MENU UTAMA</div><div className="nav active"><ClipboardList size={18}/> Input Laporan</div><div className="sideInfo"><span className="dot"/>{saved?'Tersimpan otomatis':'Penyimpanan perlu perhatian'}</div><div className="sideBottom">Laporan Omzet<br/><b>Versi 1.0.1</b></div></aside>
 <main className="main"><header><div><div className="eyebrow">SISTEM PELAPORAN KDMP</div><h1>Laporan Omzet Kecamatan</h1><p>Input bukti dan nominal omzet seluruh titik KDMP desa dalam satu laporan.</p></div><div className="headerActions"><button className="secondary" onClick={()=>exportPDF(true)}><ClipboardList size={17}/> Tinjau PDF</button><button className="primary" onClick={()=>exportPDF()}><FileDown size={17}/> Unduh PDF F4 Portrait</button></div></header>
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
 <footer><span><CheckCircle2 size={15}/> Data tersimpan otomatis di perangkat ini</span><div className="headerActions"><button className="secondary" onClick={()=>exportPDF(true)}><ClipboardList size={17}/> Tinjau laporan</button><button className="primary" onClick={()=>exportPDF()}><FileDown size={17}/> Unduh PDF F4 Portrait</button></div></footer>
 {previewUrl&&<div className="previewOverlay" role="dialog" aria-modal="true" aria-label="Tinjau laporan PDF"><div className="previewPanel"><div className="previewTop"><div><b>Tinjau Laporan Omzet</b><small>Pratinjau PDF F4 · 3 halaman</small></div><div className="headerActions"><button className="primary" onClick={()=>exportPDF()}><FileDown size={16}/> Unduh PDF</button><button className="iconButton" onClick={()=>{URL.revokeObjectURL(previewUrl);setPreviewUrl('')}} aria-label="Tutup tinjauan">✕</button></div></div><iframe title="Pratinjau laporan omzet" src={previewUrl}/></div></div>}
 </main></div>
}
export default App;
