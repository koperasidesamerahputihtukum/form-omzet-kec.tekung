import { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import { Plus, Trash2, FileDown, MapPin, CalendarDays, ImagePlus, Wallet, Landmark, ClipboardList, CheckCircle2, Camera, ChevronDown, AlertTriangle } from 'lucide-react';

type DayKey='senin'|'selasa'|'rabu'|'kamis'|'jumat'|'sabtu'|'minggu';
type Entry={transfer:number;cash:number;transferPhoto:string;receiptPhoto:string;status:'ops'|'belum'|'belum_operasional';includeInPdf:boolean};
type Point={id:string;name:string;days:Record<DayKey,Entry>};
const FIXED_POINTS=['KDKMP TUKUM','KDKMP TEKUNG','KDKMP KARANGBENDO','KDKMP WONOGRIYO'];
const days:DayKey[]=['senin','selasa','rabu','kamis','jumat','sabtu','minggu'];
const transactionSlots:DayKey[]=['senin','selasa','rabu'];
const emptyEntry=(includeInPdf=false):Entry=>({transfer:0,cash:0,transferPhoto:'',receiptPhoto:'',status:'ops',includeInPdf});
const newPoint=(name=''):Point=>({id:crypto.randomUUID(),name,days:Object.fromEntries(days.map(d=>[d,emptyEntry(transactionSlots.indexOf(d)<2)])) as Record<DayKey,Entry>});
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
 const [points,setPoints]=useState<Point[]>(FIXED_POINTS.map(name=>newPoint(name)));
 const [dayDates,setDayDates]=useState<Record<DayKey,string>>({senin:'',selasa:'',rabu:'',kamis:'',jumat:'',sabtu:'',minggu:''});
 const [active,setActive]=useState(0);
 const [selectedPointIds,setSelectedPointIds]=useState<string[]>([]);
 const [saved,setSaved]=useState(true);
 const [notice,setNotice]=useState('');
 const [previewUrl,setPreviewUrl]=useState('');
 useEffect(()=>{const raw=localStorage.getItem(STORE);if(raw){try{const x=JSON.parse(raw);setDistrict(x.district||'Tekung');setDayDates({...{senin:'',selasa:'',rabu:'',kamis:'',jumat:'',sabtu:'',minggu:''},...(x.dayDates||{})});setPoints(FIXED_POINTS.map((name,i)=>{const oldPoint=x.points?.find((p:Point)=>p.name?.toUpperCase()===name)||x.points?.[i];return {...newPoint(name),days:Object.fromEntries(days.map(d=>[d,{...emptyEntry(transactionSlots.indexOf(d)<2),...oldPoint?.days?.[d],includeInPdf:oldPoint?.days?.[d]?.includeInPdf??(transactionSlots.indexOf(d)<2)}])) as Record<DayKey,Entry>};}));}catch{setNotice('Data tersimpan sebelumnya tidak dapat dibaca.')}}},[]);
 useEffect(()=>{
  try{const pointsForStorage=points.map(p=>({...p,days:Object.fromEntries(days.map(d=>{const e=p.days[d];return [d,{...e,transferPhoto:'',receiptPhoto:''}]})) as Record<DayKey,Entry>}));localStorage.setItem(STORE,JSON.stringify({district,dayDates,points:pointsForStorage}));setSaved(true);}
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
  const exportPDF=(preview=false)=>{
  const chosenPoints=points.filter(p=>selectedPointIds.includes(p.id));
  if(!chosenPoints.length){setNotice('Centang minimal satu titik KDKMP yang ingin dibuat PDF.');return;}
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
  if(chosenPoints.some(p=>!transactionSlots.some(d=>p.days[d].includeInPdf))){setNotice('Pilih minimal satu transaksi untuk PDF pada setiap KDKMP yang dicentang.');return;}
  chosenPoints.forEach((p,pi)=>{
   const group=transactionSlots.filter(d=>p.days[d].includeInPdf);
   if(pi)pdf.addPage([215,330],'portrait');
   pdf.setFillColor(255,255,255);pdf.rect(0,0,W,23,'F');
   pdf.setTextColor(0,0,0);pdf.setFont('helvetica','bold');pdf.setFontSize(10);
   pdf.text('REKAP OMZET KDKMP (KOPERASI DESA/KELURAHAN MERAH PUTIH)',W/2,10,{align:'center',maxWidth:usableW});
   pdf.setFontSize(9);
   pdf.text('TINGKAT KECAMATAN TEKUNG',W/2,17,{align:'center'});
   const top=27,bottom=8,blockH=H-top-bottom;
   {
    const y=top;
    const titleH=6;
    const headH=7;
    const recapH=14;
    const tableY=y+titleH;
    const tableH=blockH-titleH-recapH;
    const bodyH=tableH-headH;
    const labelW=34;
    const dayW=(usableW-labelW)/group.length;
    const rowH=bodyH/2;
    pdf.setDrawColor(35,35,35);pdf.setLineWidth(.25);
    pdf.setFillColor(235,235,235);pdf.rect(left,y,usableW,titleH,'FD');
    pdf.setTextColor(0,0,0);pdf.setFont('helvetica','bold');pdf.setFontSize(8);
    pdf.text((p.name||'TITIK KDMP').toUpperCase(),W/2,y+4.2,{align:'center'});
    pdf.setFillColor(240,240,240);pdf.rect(left,tableY,labelW,headH,'FD');
    pdf.setFont('helvetica','bold');pdf.setFontSize(6.5);
    pdf.text('KETERANGAN',left+2,tableY+4.6);
    group.forEach((d,di)=>{
     const x=left+labelW+di*dayW;
     pdf.setFillColor(240,240,240);pdf.rect(x,tableY,dayW,headH,'FD');
     pdf.setFont('helvetica','bold');pdf.setFontSize(5.5);
     pdf.text((dayDates[d]||'HARI / TANGGAL').toUpperCase(),x+dayW/2,tableY+4.6,{align:'center',maxWidth:dayW-1});
    });
    const rowLabels=['BUKTI TRANSFER SETORAN','BUKTI CLOSE SHIFT'];
    rowLabels.forEach((label,ri)=>{
     const ry=tableY+headH+ri*rowH;
     pdf.setFillColor(248,248,248);pdf.rect(left,ry,labelW,rowH,'FD');
     pdf.setFont('helvetica','bold');pdf.setFontSize(5.5);
     pdf.text(label,left+1.5,ry+rowH/2+1,{maxWidth:labelW-3});
     group.forEach((d,di)=>{
      const e=p.days[d],x=left+labelW+di*dayW;
      const photo=ri===0?e.transferPhoto:e.receiptPhoto;
      if(e.status!=='ops'||!photo){
       pdf.setFont('helvetica','bold');pdf.setFontSize(5.2);pdf.setTextColor(0,0,0);
       pdf.text(e.status==='belum_operasional'?'BELUM OPERASIONAL':'TIDAK ADA TRANSAKSI',x+dayW/2,ry+rowH/2+1,{align:'center',maxWidth:dayW-2});
      }else{
       drawImageFit(photo,x+1,ry+1,dayW-2,rowH-2);
      }
      pdf.setDrawColor(60,60,60);pdf.rect(x,ry,dayW,rowH);
     });
    });
    pdf.rect(left,tableY,usableW,tableH);
    const recapY=tableY+tableH;
    const sum=group.reduce((a,d)=>{const e=p.days[d];if(e.status==='ops'){a.transfer+=e.transfer||0;a.cash+=e.cash||0;}return a;},{transfer:0,cash:0});
    const lineH=recapH/3;
    pdf.setFont('helvetica','bold');pdf.setFontSize(6.5);pdf.setTextColor(0,0,0);
    [
     ['Total Omzet Tunai:',fmt(sum.cash)],
     ['Total Omzet Non Tunai:',fmt(sum.transfer)],
     ['Total Omzet Keseluruhan:',fmt(sum.cash+sum.transfer)]
    ].forEach((item,i)=>{
     const yy=recapY+i*lineH;
     pdf.setFillColor(i===2?235:255,i===2?235:255,i===2?235:255);
     pdf.rect(left,yy,usableW,lineH,'FD');
     pdf.text(item[0],left+2,yy+lineH*.68);
     pdf.text(item[1],W-right-2,yy+lineH*.68,{align:'right'});
    });
   }
  });
  if(preview){const blobUrl=URL.createObjectURL(pdf.output('blob'));setPreviewUrl(old=>{if(old)URL.revokeObjectURL(old);return blobUrl;});}
  else pdf.save('Laporan-Omzet-Kecamatan-KDMP.pdf');
 };
 const point=points[active];
 return <div className="app"><aside className="sidebar"><div className="brand"><div className="brandIcon">KD</div><div><b>KDMP TUKUM</b><small>PELAPORAN KECAMATAN</small></div></div><div className="sideLabel">MENU UTAMA</div><div className="nav active"><ClipboardList size={18}/> Input Laporan</div><div className="sideInfo"><span className="dot"/>{saved?'Tersimpan otomatis':'Penyimpanan perlu perhatian'}</div><div className="sideBottom">Laporan Omzet<br/><b>Versi 1.0.1</b></div></aside>
 <main className="main"><header><div><div className="eyebrow">SISTEM PELAPORAN KDMP</div><h1>Laporan Omzet Kecamatan</h1><p>Pilih titik KDMP, isi transaksi, centang yang akan dimasukkan PDF, lalu pilih KDKMP.</p></div><div className="headerActions"><button className="secondary" onClick={()=>exportPDF(true)}><ClipboardList size={17}/> Tinjau PDF ({selectedPointIds.length})</button><button className="primary" onClick={()=>exportPDF()}><FileDown size={17}/> Unduh PDF F4 Portrait ({selectedPointIds.length})</button></div></header>
 {notice&&<div className="notice"><AlertTriangle size={16}/><span>{notice}</span><button onClick={()=>setNotice('')} aria-label="Tutup">×</button></div>}
 <section className="panel"><div className="sectionTitle"><div><span className="step">02</span><div><h2>Daftar titik KDMP desa</h2><p>Centang transaksi yang ingin dimasukkan ke PDF (default dua transaksi), lalu pilih KDKMP yang akan dibuat PDF.</p></div></div></div>
 <div className="workspace"><div className="pointList">{points.map((p,i)=><div className="pointSelectRow" key={p.id}><button type="button" className={'pointTab '+(active===i?'selected':'')} onClick={()=>setActive(i)}><span className="pointNum">{String(i+1).padStart(2,'0')}</span><span>{p.name}</span><ChevronDown size={14}/></button><label className="generateCheck"><input type="checkbox" checked={selectedPointIds.includes(p.id)} onChange={ev=>setSelectedPointIds(old=>ev.target.checked?[...old,p.id]:old.filter(id=>id!==p.id))}/> PDF</label></div>)}</div>
 {point&&<div className="pointEditor"><div className="pointHead"><div><small>SEDANG DIEDIT</small><h3>{point.name}</h3></div></div>
 
 <div className="dayForms">{transactionSlots.map((d,i)=>{const e=point.days[d];return <div className="dayCard" key={d}><div className="dayTitle"><b>TRANSAKSI {i+1}</b><label className="switchLabel"><input type="checkbox" checked={e.includeInPdf} onChange={ev=>patchEntry(point.id,d,{includeInPdf:ev.target.checked})}/> Masukkan PDF</label><label className="switchLabel"><input type="checkbox" checked={e.status==='belum'} onChange={ev=>patchEntry(point.id,d,{status:ev.target.checked?'belum':'ops',...(ev.target.checked?{transfer:0,cash:0}:{})})}/> Tidak ada transaksi</label><label className="switchLabel"><input type="checkbox" checked={e.status==='belum_operasional'} onChange={ev=>patchEntry(point.id,d,{status:ev.target.checked?'belum_operasional':'ops',...(ev.target.checked?{transfer:0,cash:0}:{})})}/> Belum operasional</label></div>
 <label className="transactionDate">HARI / TANGGAL<input type="text" value={dayDates[d]} onChange={ev=>setDayDates(old=>({...old,[d]:ev.target.value}))} placeholder="Masukkan hari / tanggal"/></label><div className="amountGrid"><label>NON TUNAI (QRIS / TRANSFER) (Rp)<input type="number" min="0" value={e.transfer||''} onChange={ev=>patchEntry(point.id,d,{transfer:Math.max(0,Number(ev.target.value))})} placeholder="0" disabled={e.status!=='ops'}/></label><label>TUNAI (Rp)<input type="number" min="0" value={e.cash||''} onChange={ev=>patchEntry(point.id,d,{cash:Math.max(0,Number(ev.target.value))})} placeholder="0" disabled={e.status!=='ops'}/></label></div>
 <div className="uploadGrid"><label className="uploadBox"><input type="file" accept="image/*" disabled={e.status!=='ops'} onChange={ev=>upload(point.id,d,'transferPhoto',ev.target.files?.[0])}/><ImagePlus size={17}/><span>{e.transferPhoto?'Bukti transfer terunggah':'Bukti Transfer Setoran'}</span></label><label className="uploadBox"><input type="file" accept="image/*" disabled={e.status==='belum'} onChange={ev=>upload(point.id,d,'receiptPhoto',ev.target.files?.[0])}/><Camera size={17}/><span>{e.receiptPhoto?'Bukti close shift terunggah':'Bukti Close Shift'}</span></label></div>
 <div className="dayTotal">Total hari ini <b>{money(e.status==='ops'?e.transfer+e.cash:0)}</b></div></div>})}</div></div>}</div></section>
 <footer><span><CheckCircle2 size={15}/> Data tersimpan otomatis di perangkat ini</span><div className="headerActions"><button className="secondary" onClick={()=>exportPDF(true)}><ClipboardList size={17}/> Tinjau laporan</button><button className="primary" onClick={()=>exportPDF()}><FileDown size={17}/> Unduh PDF F4 Portrait</button></div></footer>
 {previewUrl&&<div className="previewOverlay" role="dialog" aria-modal="true" aria-label="Tinjau laporan PDF"><div className="previewPanel"><div className="previewTop"><div><b>Tinjau Laporan Omzet</b><small>Pratinjau PDF F4 · {selectedPointIds.length} halaman</small></div><div className="headerActions"><button className="primary" onClick={()=>exportPDF()}><FileDown size={16}/> Unduh PDF</button><button className="iconButton" onClick={()=>{URL.revokeObjectURL(previewUrl);setPreviewUrl('')}} aria-label="Tutup tinjauan">✕</button></div></div><iframe title="Pratinjau laporan omzet" src={previewUrl}/></div></div>}
 </main></div>
}
export default App;
