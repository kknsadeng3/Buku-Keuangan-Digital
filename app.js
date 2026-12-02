const lastOrgOnStartup=localStorage.getItem('bkd_last_org_id');
let STORE=lastOrgOnStartup?'bkd_local_org_'+lastOrgOnStartup:'bkd_local_roles_v2';
const roles={ketua:'Ketua',bendahara:'Bendahara',sekretaris:'Sekretaris',anggota:'Anggota'};
const defaults={settings:{org:'Organisasi Saya',treasurer:''},transactions:[],activities:[],budgets:[],audit:[],letters:[],accounts:[],user:null};
let db=load(),editingId=null,editingLetterId=null,editingActivityId=null;
const $=id=>document.getElementById(id),money=n=>new Intl.NumberFormat('id-ID',{style:'currency',currency:'IDR',maximumFractionDigits:0}).format(Number(n)||0),today=()=>new Date().toISOString().slice(0,10),uid=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+Math.random().toString(16).slice(2);
function load(){try{return {...structuredClone(defaults),...JSON.parse(localStorage.getItem(STORE)||'{}')}}catch{return structuredClone(defaults)}}
function persist(){localStorage.setItem(STORE,JSON.stringify(db));render()}
function audit(action,detail){db.audit.unshift({id:uid(),at:new Date().toISOString(),actor:db.user?.display||'Sistem',action,detail});db.audit=db.audit.slice(0,1000)}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),2600)}
function esc(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function sum(type,items=db.transactions){return items.filter(x=>x.type===type&&x.status==='approved').reduce((a,x)=>a+Number(x.amount),0)}
function txApproved(){return db.transactions.filter(x=>x.status==='approved')}
function can(permission){const map={ketua:['view','approve','activities','reports','audit','members','settings','lettersView'],bendahara:['view','transactions','activities','budgets','reports','audit','lettersView'],sekretaris:['view','letters','lettersView'],anggota:['view','reports','lettersView']};return !!db.user&&map[db.user.role]?.includes(permission)}
async function hashPassword(password,salt){const data=new TextEncoder().encode(password);const key=await crypto.subtle.importKey('raw',data,'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:new TextEncoder().encode(salt),iterations:120000,hash:'SHA-256'},key,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,'0')).join('')}
function showAuth(){const setup=!db.accounts.length;$('authTitle').textContent=setup?'Buat Akun Organisasi':'Login Pengurus';$('authIntro').textContent=setup?'Buat nama pengguna dan kata sandi untuk empat peran. Simpan kredensial dengan aman.':'Silakan masuk menggunakan akun yang telah dibuat.';$('setupFields').classList.toggle('hidden',!setup);$('loginFields').classList.toggle('hidden',setup);$('authSubmit').textContent=setup?'Simpan akun & mulai':'Masuk';$('authHint').textContent=setup?'Gunakan kata sandi minimal 8 karakter. Akun disimpan secara lokal di browser ini.':'Akses menu mengikuti peran akun.';if(setup){$('setupFields').innerHTML=Object.entries(roles).map(([r,n])=>'<div class="field"><label>'+n+' · Nama pengguna</label><input id="u_'+r+'" required minlength="3" placeholder="username_'+r+'"></div><div class="field"><label>'+n+' · Kata sandi</label><input id="p_'+r+'" type="password" required minlength="8" placeholder="Minimal 8 karakter"></div>').join('')}if(!$('authDialog').open)$('authDialog').showModal()}
$('authForm').onsubmit=async e=>{e.preventDefault();const submit=$('authSubmit');submit.disabled=true;submit.textContent='Memproses...';try{if(!db.accounts.length){const accounts=[];for(const [role,label] of Object.entries(roles)){const username=$('u_'+role).value.trim().toLowerCase(),password=$('p_'+role).value;if(username.length<3||password.length<8){toast('Username minimal 3 karakter dan password minimal 8 karakter.');return}if(accounts.some(a=>a.username===username)){toast('Nama pengguna setiap peran harus berbeda.');return}if(!window.crypto?.subtle)throw Error('Fitur keamanan browser tidak tersedia. Buka aplikasi melalui alamat HTTPS terbaru.');const salt=uid();accounts.push({role,label,username,salt,hash:await hashPassword(password,salt)})}db.accounts=accounts;db.user={role:accounts[0].role,display:accounts[0].label,username:accounts[0].username};audit('Inisialisasi akun','Empat akun peran dibuat');audit('Login','Masuk pertama sebagai Ketua');persist();$('authDialog').close();toast('Empat akun berhasil dibuat. Anda masuk sebagai Ketua.');return}const username=$('loginUsername').value.trim().toLowerCase(),password=$('loginPassword').value,account=db.accounts.find(a=>a.username===username);if(!account||await hashPassword(password,account.salt)!==account.hash){toast('Nama pengguna atau kata sandi salah.');return}db.user={role:account.role,display:account.label,username:account.username};audit('Login','Login sebagai '+account.label);persist();$('authDialog').close();$('loginPassword').value='';toast('Berhasil masuk sebagai '+account.label)}catch(err){console.error(err);toast(err?.message||'Akun gagal disimpan. Muat ulang halaman dan coba kembali.')}finally{submit.disabled=false;submit.textContent=db.accounts.length?'Masuk':'Simpan akun & mulai'}}
function showView(name){if(!db.user)return showAuth();if(name==='activities'&&!can('activities')||name==='transactions'&&!can('transactions')||name==='approvals'&&!can('approve')||name==='budgets'&&!can('budgets')||name==='audit'&&!can('audit')||name==='members'&&!can('members')||name==='settings'&&!can('settings')||name==='letters'&&!can('lettersView')){toast('Akses tidak tersedia untuk peran ini.');return}document.querySelectorAll('.view').forEach(v=>v.classList.toggle('active',v.id==='view-'+name));document.querySelectorAll('.nav').forEach(v=>v.classList.toggle('active',v.dataset.view===name));if(name==='reports')renderReport();if(name==='activities')renderActivities();if(name==='letters')renderLetters();if(name==='members')renderMembers()}
document.querySelectorAll('.nav').forEach(b=>b.onclick=()=>showView(b.dataset.view));document.querySelectorAll('[data-goto]').forEach(b=>b.onclick=()=>showView(b.dataset.goto));
function applyRole(){document.querySelectorAll('.nav').forEach(b=>{const v=b.dataset.view,allowed={dashboard:true,activities:can('activities'),transactions:can('transactions'),approvals:can('approve'),budgets:can('budgets'),reports:can('reports'),audit:can('audit'),letters:can('lettersView'),members:can('members'),settings:can('settings')};b.classList.toggle('hidden',!allowed[v])});$('quickAdd').classList.toggle('hidden',!can('transactions'));$('addTransaction').classList.toggle('hidden',!can('transactions'));$('addActivity').classList.toggle('hidden',!can('activities'));$('addBudget').classList.toggle('hidden',!can('budgets'));$('addLetter').classList.toggle('hidden',!can('letters'));$('currentUser').textContent=db.user?db.user.display+' · '+db.user.username:'Belum login';$('roleLabel').textContent=db.user?db.user.display+' · Mode lokal':'Silakan login'}
function render(){if(!$('mBalance'))return;let inc=sum('income'),out=sum('expense'),pending=db.transactions.filter(x=>x.status==='pending').length,approved=txApproved(),withProof=approved.filter(x=>x.proof).length,rate=approved.length?Math.round(withProof/approved.length*100):0;$('orgTitle').textContent=db.settings.org||'Organisasi Saya';$('mBalance').textContent=money(inc-out);$('mIncome').textContent=money(inc);$('mExpense').textContent=money(out);$('mPending').textContent=pending;$('pendingCount').textContent=pending;$('pendingLabel').textContent=pending;$('proofRate').textContent=rate+'%';$('proofProgress').style.width=rate+'%';$('auditCount').textContent=db.audit.length;renderTransactions();renderApprovals();renderActivities();renderBudgets();renderAudit();$('settingOrg').value=db.settings.org;$('settingTreasurer').value=db.settings.treasurer;applyRole();if(db.user&&!$('authDialog').open){}}
function renderTransactions(){let q=$('transactionSearch').value.toLowerCase(),type=$('transactionType').value,status=$('transactionStatus').value;let list=[...db.transactions].filter(x=>(!type||x.type===type)&&(!status||x.status===status)&&[x.description,x.party,x.category,activityName(x.activityId)].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date)||b.created.localeCompare(a.created));$('transactionRows').innerHTML=list.map(x=>'<tr><td>'+esc(x.date)+'</td><td><b>'+esc(x.description)+'</b><br><span class="muted">'+esc(x.party||'—')+'</span></td><td>'+esc(activityName(x.activityId))+'</td><td>'+esc(x.category)+'</td><td><span class="pill '+x.status+'">'+statusName(x.status)+'</span></td><td class="amount '+(x.type==='income'?'green':'red')+'">'+(x.type==='income'?'+':'−')+money(x.amount)+'</td><td><div class="row-actions"><button class="mini-btn" data-detail="'+x.id+'">Detail</button>'+(x.status==='pending'&&can('approve')?'<button class="mini-btn" data-approve="'+x.id+'">Setujui</button>':'')+(can('transactions')?'<button class="mini-btn" data-delete="'+x.id+'">Hapus</button>':'')+'</div></td></tr>').join('');$('transactionEmpty').classList.toggle('hidden',list.length>0);document.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>detail(b.dataset.detail));document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>approve(b.dataset.approve));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>removeTx(b.dataset.delete));let recent=[...db.transactions].sort((a,b)=>b.created.localeCompare(a.created)).slice(0,6);$('recentList').innerHTML=recent.length?recent.map(x=>'<div class="control-row"><span><b>'+esc(x.description)+'</b><br><small>'+esc(x.date)+' · '+statusName(x.status)+'</small></span><b class="'+(x.type==='income'?'green':'red')+'">'+(x.type==='income'?'+':'−')+money(x.amount)+'</b></div>').join(''):'<div class="list-empty">Belum ada transaksi.</div>'}
function statusName(s){return ({approved:'Disetujui',pending:'Menunggu',rejected:'Ditolak'})[s]||s}
function renderApprovals(){let list=db.transactions.filter(x=>x.status==='pending');$('approvalList').innerHTML=list.length?list.map(x=>'<div class="control-row"><span><b>'+esc(x.description)+'</b><br><small>'+esc(x.date)+' · '+esc(x.party||'—')+' · '+esc(x.category)+'</small><br><b>'+money(x.amount)+'</b></span><span class="row-actions"><button class="mini-btn" data-ok="'+x.id+'">Setujui</button><button class="mini-btn" data-no="'+x.id+'">Tolak</button></span></div>').join(''):'<div class="list-empty">Tidak ada transaksi menunggu persetujuan.</div>';document.querySelectorAll('[data-ok]').forEach(b=>b.onclick=()=>approve(b.dataset.ok));document.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>reject(b.dataset.no))}
function renderBudgets(){let el=$('budgetList');el.innerHTML=db.budgets.length?db.budgets.map(b=>{let used=db.transactions.filter(x=>x.budgetId===b.id&&x.type==='expense'&&x.status==='approved').reduce((s,x)=>s+x.amount,0),pct=Math.min(100,Math.round(used/b.amount*100));return '<article class="budget-card"><h3>'+esc(b.name)+'</h3><p>Realisasi '+money(used)+' dari '+money(b.amount)+'</p><strong>'+pct+'%</strong><div class="progress"><span style="width:'+pct+'%"></span></div><small class="muted">Batas: '+esc(b.due||'Tidak ditentukan')+' · Sisa '+money(b.amount-used)+'</small></article>'}).join(''):'<div class="panel list-empty">Belum ada anggaran kegiatan.</div>';let activityOpts='<option value="">Pilih kegiatan</option>'+db.activities.filter(a=>a.status==='active').map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');$('txActivity').innerHTML=activityOpts;let opts='<option value="">Tidak terkait anggaran</option>'+db.budgets.map(b=>'<option value="'+b.id+'">'+esc(b.name)+'</option>').join('');$('txBudget').innerHTML=opts}
function activityName(id){return db.activities.find(a=>a.id===id)?.name||(id?'Kegiatan dihapus':'Kas Organisasi')}
function activityTotals(id,items=txApproved()){const rows=items.filter(x=>x.activityId===id),income=rows.filter(x=>x.type==='income').reduce((s,x)=>s+Number(x.amount),0),expense=rows.filter(x=>x.type==='expense').reduce((s,x)=>s+Number(x.amount),0);return {income,expense,balance:income-expense,count:rows.length}}
function renderActivities(){const active=db.activities.filter(a=>a.status==='active'),all=txApproved().filter(x=>x.activityId),income=all.filter(x=>x.type==='income').reduce((s,x)=>s+Number(x.amount),0),expense=all.filter(x=>x.type==='expense').reduce((s,x)=>s+Number(x.amount),0);$('activityIncome').textContent=money(income);$('activityExpense').textContent=money(expense);$('activityBalance').textContent=money(income-expense);$('activityCount').textContent=active.length;const rows=[...db.activities].sort((a,b)=>a.name.localeCompare(b.name));$('activityList').innerHTML=rows.length?rows.map(a=>{const t=activityTotals(a.id),pending=db.transactions.filter(x=>x.activityId===a.id&&x.status==='pending').length;return '<article class="budget-card"><div class="panel-head"><h3>'+esc(a.name)+'</h3><span class="pill '+(a.status==='active'?'approved':'pending')+'">'+(a.status==='active'?'Aktif':'Selesai')+'</span></div><p>'+esc(a.description||'Tidak ada deskripsi')+'</p><div class="control-row"><span>Pemasukan</span><b class="green">'+money(t.income)+'</b></div><div class="control-row"><span>Pengeluaran</span><b class="red">'+money(t.expense)+'</b></div><div class="control-row"><span>Saldo kegiatan</span><b>'+money(t.balance)+'</b></div><div class="control-row"><span>Transaksi menunggu</span><b>'+pending+'</b></div><small class="muted">'+(a.startDate||'Tanggal mulai —')+' s.d. '+(a.endDate||'—')+'</small><div class="inline-actions" style="margin-top:12px"><button class="mini-btn" data-activity-edit="'+a.id+'">Ubah</button><button class="mini-btn" data-activity-filter="'+a.id+'">Lihat transaksi</button></div></article>'}).join(''):'<div class="panel list-empty">Belum ada kegiatan. Buat kegiatan terlebih dahulu sebelum mencatat transaksi.</div>';const opts='<option value="">Semua kegiatan</option>'+rows.map(a=>'<option value="'+a.id+'">'+esc(a.name)+'</option>').join('');$('reportActivity').innerHTML=opts;document.querySelectorAll('[data-activity-edit]').forEach(b=>b.onclick=()=>editActivity(b.dataset.activityEdit));document.querySelectorAll('[data-activity-filter]').forEach(b=>b.onclick=()=>{showView('transactions');$('transactionSearch').value=activityName(b.dataset.activityFilter);renderTransactions()});}
function editActivity(id){if(!can('activities'))return;const a=db.activities.find(x=>x.id===id);if(!a)return;editingActivityId=id;$('activityDialogTitle').textContent='Ubah kegiatan';$('activityName').value=a.name;$('activityDescription').value=a.description||'';$('activityStart').value=a.startDate||'';$('activityEnd').value=a.endDate||'';$('activityStatus').value=a.status;$('activityDialog').showModal()}
$('addActivity').onclick=()=>{if(!can('activities'))return toast('Akses ditolak.');editingActivityId=null;$('activityForm').reset();$('activityDialogTitle').textContent='Buat kegiatan';$('activityDialog').showModal()};
$('activityForm').onsubmit=e=>{e.preventDefault();if(!can('activities'))return toast('Akses ditolak.');const name=$('activityName').value.trim();if(db.activities.some(a=>a.name.toLowerCase()===name.toLowerCase()&&a.id!==editingActivityId))return toast('Nama kegiatan sudah digunakan.');const a={id:editingActivityId||uid(),name,description:$('activityDescription').value.trim(),startDate:$('activityStart').value,endDate:$('activityEnd').value,status:$('activityStatus').value,created:editingActivityId?(db.activities.find(x=>x.id===editingActivityId)?.created||new Date().toISOString()):new Date().toISOString()};if(a.startDate&&a.endDate&&a.endDate<a.startDate)return toast('Tanggal selesai tidak boleh sebelum tanggal mulai.');if(editingActivityId){db.activities=db.activities.map(x=>x.id===editingActivityId?a:x);audit('Ubah kegiatan',a.name)}else{db.activities.push(a);audit('Buat kegiatan',a.name)}editingActivityId=null;persist();$('activityDialog').close();toast('Data kegiatan tersimpan.')};
function renderAudit(){$('auditList').innerHTML=db.audit.length?[...db.audit].slice(0,250).map(x=>'<div class="control-row"><span><b>'+esc(x.action)+'</b><br><small>'+esc(x.detail)+' · '+esc(x.actor)+'</small></span><small>'+new Date(x.at).toLocaleString('id-ID')+'</small></div>').join(''):'<div class="list-empty">Belum ada aktivitas.</div>'}
function renderReport(){let m=$('reportMonth').value||today().slice(0,7),activityFilter=$('reportActivity').value,items=txApproved().filter(x=>x.date.startsWith(m)&&(!activityFilter||x.activityId===activityFilter)),a=items.filter(x=>x.type==='income').reduce((s,x)=>s+x.amount,0),b=items.filter(x=>x.type==='expense').reduce((s,x)=>s+x.amount,0);$('rIncome').textContent=money(a);$('rExpense').textContent=money(b);$('rNet').textContent=money(a-b);let c={};items.forEach(x=>{let k=(x.type==='income'?'Pemasukan · ':'Pengeluaran · ')+x.category;c[k]=(c[k]||0)+x.amount});const byActivity={};items.forEach(x=>{const key=activityName(x.activityId);if(!byActivity[key])byActivity[key]={income:0,expense:0};byActivity[key][x.type]+=Number(x.amount)});$('activityReport').innerHTML=Object.keys(byActivity).length?'<table><thead><tr><th>KEGIATAN</th><th>PEMASUKAN</th><th>PENGELUARAN</th><th>SALDO</th></tr></thead><tbody>'+Object.entries(byActivity).map(([k,v])=>'<tr><td><b>'+esc(k)+'</b></td><td class="green">'+money(v.income)+'</td><td class="red">'+money(v.expense)+'</td><td><b>'+money(v.income-v.expense)+'</b></td></tr>').join('')+'</tbody></table>':'<div class="list-empty">Tidak ada transaksi per kegiatan pada periode ini.</div>';$('categoryReport').innerHTML=Object.keys(c).length?'<table><thead><tr><th>KATEGORI</th><th>JUMLAH</th></tr></thead><tbody>'+Object.entries(c).map(([k,v])=>'<tr><td>'+esc(k)+'</td><td>'+money(v)+'</td></tr>').join('')+'</tbody></table>':'<div class="list-empty">Tidak ada transaksi disetujui pada periode ini.</div>'}
function updateTxScope(){const org=$('txScope').value==='organization';$('txActivityField').classList.toggle('hidden',org);$('txActivity').required=!org;if(org)$('txActivity').value='';$('txBudget').disabled=org;if(org)$('txBudget').value=''}$('txScope').onchange=updateTxScope;function openTx(){if(!can('transactions'))return toast('Hanya bendahara yang dapat mencatat transaksi.');$('transactionForm').reset();renderActivities();renderBudgets();$('txScope').value='activity';updateTxScope();$('txDate').value=today();$('transactionDialogTitle').textContent='Catat transaksi';$('transactionDialog').showModal()}
$('quickAdd').onclick=$('addTransaction').onclick=openTx;document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$('transactionForm').onsubmit=async e=>{e.preventDefault();if(!can('transactions'))return toast('Akses ditolak.');let file=$('txProof').files[0],proof=null;if(file){if(file.size>1024*1024)return toast('Lampiran maksimal 1 MB.');proof=await new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file)})}let type=$('txType').value,scope=$('txScope').value,activityId=scope==='activity'?$('txActivity').value:null;if(scope==='activity'&&(!activityId||!db.activities.some(a=>a.id===activityId&&a.status==='active')))return toast('Pilih kegiatan yang masih aktif.');let tx={id:uid(),type,scope,activityId,date:$('txDate').value,amount:Number($('txAmount').value),description:$('txDescription').value.trim(),category:$('txCategory').value,account:$('txAccount').value,party:$('txParty').value.trim(),budgetId:scope==='activity'?$('txBudget').value:'',note:$('txNote').value.trim(),proof,status:type==='expense'?'pending':'approved',created:new Date().toISOString(),updated:new Date().toISOString()};if(!tx.amount||tx.amount<=0)return toast('Nominal harus lebih dari nol.');db.transactions.push(tx);audit('Tambah transaksi',tx.description+' · '+money(tx.amount));persist();$('transactionDialog').close();toast('Transaksi tersimpan di perangkat.')}
function approve(id){if(!can('approve'))return toast('Hanya ketua yang dapat menyetujui transaksi.');let x=db.transactions.find(t=>t.id===id);if(!x||x.status!=='pending')return;x.status='approved';x.updated=new Date().toISOString();audit('Setujui transaksi',x.description+' · '+money(x.amount));persist();toast('Transaksi disetujui.')}
function reject(id){if(!can('approve'))return toast('Hanya ketua yang dapat menolak transaksi.');let x=db.transactions.find(t=>t.id===id);if(!x||x.status!=='pending')return;let reason=prompt('Alasan penolakan:');if(reason===null)return;x.status='rejected';x.note+=' | Alasan penolakan: '+reason;audit('Tolak transaksi',x.description+' · '+reason);persist()}
function removeTx(id){if(!can('transactions'))return toast('Akses ditolak.');let x=db.transactions.find(t=>t.id===id);if(!x||!confirm('Hapus transaksi '+x.description+'?'))return;db.transactions=db.transactions.filter(t=>t.id!==id);audit('Hapus transaksi',x.description+' · '+money(x.amount));persist();toast('Transaksi dihapus.')}
function detail(id){let x=db.transactions.find(t=>t.id===id);if(!x)return;alert('Kegiatan: '+activityName(x.activityId)+'\nUraian: '+x.description+'\nTanggal: '+x.date+'\nJenis: '+x.type+'\nNominal: '+money(x.amount)+'\nKategori: '+x.category+'\nStatus: '+statusName(x.status)+'\nPihak: '+(x.party||'-')+'\nCatatan: '+(x.note||'-')+'\nBukti: '+(x.proof?'Terlampir':'Tidak ada'))}
$('addBudget').onclick=()=>{if(!can('budgets'))return;$('budgetForm').reset();$('budgetDialog').showModal()};$('budgetForm').onsubmit=e=>{e.preventDefault();if(!can('budgets'))return;let b={id:uid(),name:$('budgetName').value.trim(),amount:Number($('budgetAmount').value),due:$('budgetDue').value,created:new Date().toISOString()};if(!b.amount||b.amount<=0)return toast('Nominal anggaran tidak valid.');db.budgets.push(b);audit('Buat anggaran',b.name+' · '+money(b.amount));persist();$('budgetDialog').close();toast('Anggaran dibuat.')};
function renderLetters(){const q=$('letterSearch').value.toLowerCase(),kind=$('letterType').value;const list=db.letters.filter(x=>(!kind||x.kind===kind)&&[x.number,x.party,x.subject].join(' ').toLowerCase().includes(q)).sort((a,b)=>b.date.localeCompare(a.date));$('letterRows').innerHTML=list.map(x=>'<tr><td>'+esc(x.date)+'</td><td><span class="pill '+(x.kind==='Masuk'?'approved':'pending')+'">'+(x.kind==='Masuk'?'Masuk':'Keluar')+'</span></td><td><b>'+esc(x.number)+'</b></td><td>'+esc(x.party)+'</td><td>'+esc(x.subject)+'</td><td><button class="mini-btn" data-letter="'+x.id+'">Detail</button>'+(can('letters')?'<button class="mini-btn" data-letterdel="'+x.id+'">Hapus</button>':'')+'</td></tr>').join('');$('letterEmpty').classList.toggle('hidden',list.length>0);document.querySelectorAll('[data-letter]').forEach(b=>b.onclick=()=>{let x=db.letters.find(z=>z.id===b.dataset.letter);alert('Jenis: Surat '+x.kind+'\nNomor: '+x.number+'\nTanggal: '+x.date+'\nPengirim/Penerima: '+x.party+'\nPerihal: '+x.subject+'\nKeterangan: '+(x.note||'-'))});document.querySelectorAll('[data-letteredit]').forEach(b=>b.onclick=()=>{if(!can('letters'))return;const x=db.letters.find(z=>z.id===b.dataset.letteredit);if(!x)return;editingLetterId=x.id;$('letterKind').value=x.kind;$('letterDate').value=x.date;$('letterNumber').value=x.number;$('letterParty').value=x.party;$('letterSubject').value=x.subject;$('letterNote').value=x.note||'';$('letterDialog').showModal()});document.querySelectorAll('[data-letterdel]').forEach(b=>b.onclick=()=>{if(!can('letters'))return;if(confirm('Hapus catatan surat ini?')){let x=db.letters.find(z=>z.id===b.dataset.letterdel);db.letters=db.letters.filter(z=>z.id!==x.id);audit('Hapus agenda surat',x.number+' · '+x.subject);persist()}})}
$('addLetter').onclick=()=>{if(!can('letters'))return toast('Hanya sekretaris yang dapat mencatat surat.');editingLetterId=null;$('letterForm').reset();$('letterDate').value=today();$('letterDialog').showModal()};$('letterForm').onsubmit=e=>{e.preventDefault();if(!can('letters'))return toast('Akses ditolak.');const x={id:editingLetterId||uid(),kind:$('letterKind').value,date:$('letterDate').value,number:$('letterNumber').value.trim(),party:$('letterParty').value.trim(),subject:$('letterSubject').value.trim(),note:$('letterNote').value.trim(),created:editingLetterId?(db.letters.find(z=>z.id===editingLetterId)?.created||new Date().toISOString()):new Date().toISOString()};if(editingLetterId){db.letters=db.letters.map(z=>z.id===editingLetterId?x:z);audit('Ubah agenda surat',x.number+' · '+x.subject)}else{db.letters.push(x);audit('Catat surat '+x.kind,x.number+' · '+x.subject)}editingLetterId=null;persist();$('letterDialog').close();toast('Agenda surat tersimpan.')};['letterSearch','letterType'].forEach(id=>$(id).addEventListener(id==='letterSearch'?'input':'change',renderLetters));
['transactionSearch','transactionType','transactionStatus'].forEach(id=>$(id).addEventListener(id==='transactionSearch'?'input':'change',renderTransactions));$('reportMonth').value=today().slice(0,7);$('reportMonth').onchange=renderReport;$('reportActivity').onchange=renderReport;$('printReport').onclick=()=>{showView('reports');window.print()};
function csv(){let m=$('reportMonth').value,activityFilter=$('reportActivity').value,items=txApproved().filter(x=>x.date.startsWith(m)&&(!activityFilter||x.activityId===activityFilter)),rows=[['Tanggal','Kegiatan','Jenis','Uraian','Kategori','Pihak','Akun','Status','Nominal','Catatan'],...items.map(x=>[x.date,activityName(x.activityId),x.type==='income'?'Pemasukan':'Pengeluaran',x.description,x.category,x.party,x.account,statusName(x.status),x.amount,x.note])];let s='\ufeff'+rows.map(r=>r.map(v=>'"'+String(v??'').replace(/"/g,'""')+'"').join(';')).join('\r\n'),a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/csv;charset=utf-8'}));a.download='laporan-keuangan-'+m+'.csv';a.click();URL.revokeObjectURL(a.href)}
$('exportCsv').onclick=csv;$('saveIdentity').onclick=()=>{if(!can('settings'))return;db.settings.org=$('settingOrg').value.trim()||'Organisasi Saya';db.settings.treasurer=$('settingTreasurer').value.trim();audit('Ubah identitas','Identitas organisasi diperbarui');persist();toast('Identitas disimpan.')};
function downloadBackup(){let blob=new Blob([JSON.stringify({...db,user:null},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='backup-buku-keuangan-'+today()+'.json';a.click();URL.revokeObjectURL(a.href)}
$('backupBtn').onclick=downloadBackup;$('downloadBackup').onclick=downloadBackup;$('restoreBackup').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let d=JSON.parse(await f.text());if(!Array.isArray(d.transactions)||!Array.isArray(d.budgets)||!d.settings)throw Error();if(!confirm('Pulihkan backup? Data lokal saat ini akan diganti.'))return;db={...structuredClone(defaults),...d,activities:Array.isArray(d.activities)?d.activities:[],user:null};audit('Pulihkan backup','Backup JSON dipulihkan');persist();$('authDialog').close();showAuth();toast('Backup dipulihkan.')}catch{toast('File backup tidak valid.')}e.target.value=''};
$('clearLocal').onclick=()=>{if(!can('settings'))return;if(confirm('Hapus seluruh data dan akun pada perangkat ini? Pastikan backup tersedia.')){localStorage.removeItem(STORE);db=structuredClone(defaults);persist();showAuth();toast('Data lokal dihapus.')}};
$('logoutBtn').onclick=()=>{if(!db.user)return;const who=db.user.display;db.user=null;audit('Logout','Keluar dari akun '+who);persist();$('currentUser').textContent='Belum login';showAuth()};
$('reportMonth').value=today().slice(0,7);render();

// Supabase account/workspace connection (data migration and cloud sync are a separate next step).
const cloudClient=window.supabase.createClient(window.BKD_SUPABASE_URL,window.BKD_SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storage:window.localStorage}});
let cloudMode='login',cloudUser=null,cloudMemberships=[],activeOrgId=null;
const $authMessage=()=>$(cloudMode==='signup'?'signupMessage':'authMessage');
function showAuth(){
  cloudMode='login';
  $authMessage().textContent='';$authMessage().classList.add('hidden');
  $('authTitle').textContent='Masuk ke akun organisasi';
  $('authIntro').textContent='Gunakan email dan kata sandi. Satu akun dapat menjadi anggota beberapa organisasi.';
  $('cloudFullName').classList.remove('required');
  $('cloudFullName').parentElement.classList.add('hidden');
  $('authSubmit').textContent='Masuk';
  $('switchAuthMode').textContent='Buat akun baru';
  $('authHint').textContent='Jika belum memiliki akun, pilih Buat akun baru.';
  $('resendConfirmation').classList.add('hidden');
  if(!$('authDialog').open)$('authDialog').showModal();
}
$('switchAuthMode').onclick=()=>{
  cloudMode=cloudMode==='login'?'signup':'login';
  const signup=cloudMode==='signup';
  $('authMessage').textContent='';$('authMessage').classList.add('hidden');
  $('signupMessage').textContent='';$('signupMessage').classList.add('hidden');
  $('authTitle').textContent=signup?'Daftar akun baru':'Masuk ke akun organisasi';
  $('authIntro').textContent=signup?'Buat akun email pribadi. Gunakan email aktif untuk verifikasi.':'Gunakan email dan kata sandi akun Anda.';
  $('cloudFullName').parentElement.classList.toggle('hidden',!signup);
  $('authSubmit').textContent=signup?'Daftar':'Masuk';
  $('switchAuthMode').textContent=signup?'Kembali ke login':'Buat akun baru';
  $('authHint').textContent=signup?'Setelah email terverifikasi, minta Ketua organisasi menambahkan email Anda.':'';
  $('resendConfirmation').classList.toggle('hidden',!signup);
};
async function openWorkspace(membership){
  activeOrgId=membership.organization_id;
  localStorage.setItem('bkd_last_org_id',activeOrgId);
  const orgName=membership.organizations?.name||'Organisasi';
  STORE='bkd_local_org_'+activeOrgId;
  db=load();
  db.settings.org=orgName;
  db.user={role:membership.role,display:roles[membership.role]||membership.role,username:cloudUser.email};
  persist();
  $('cloudOrgDialog').close();
  $('orgTitle').textContent=orgName;
  if($('memberOrgName'))$('memberOrgName').value=orgName;
  $('roleLabel').textContent=db.user.display+' · Akun online / data lokal sementara';
  $('authDialog').close();
  toast('Berhasil masuk ke '+orgName+'. Catatan: sinkronisasi data cloud belum diaktifkan.');
}
async function renderMembers(){
  const list=$('memberList');
  if(!activeOrgId||!can('members')){list.innerHTML='<div class="list-empty">Hanya Ketua yang dapat mengelola pengguna.</div>';return;}
  list.innerHTML='<div class="list-empty">Memuat daftar pengguna...</div>';
  try{
    const {data,error}=await cloudClient.rpc('list_org_members',{p_org_id:activeOrgId});
    if(error)throw error;
    const rows=data||[];
    list.innerHTML=rows.length?'<div class="table-wrap"><table><thead><tr><th>NAMA</th><th>EMAIL</th><th>PERAN</th></tr></thead><tbody>'+rows.map(m=>'<tr><td><b>'+esc(m.full_name||'—')+'</b></td><td>'+esc(m.email||'—')+'</td><td><span class="pill approved">'+esc(roles[m.member_role]||m.member_role)+'</span></td></tr>').join('')+'</tbody></table></div>':'<div class="list-empty">Belum ada pengguna.</div>';
  }catch(err){list.innerHTML='<div class="list-empty">Daftar belum dapat dimuat. Pastikan SQL fitur Pengguna & Peran sudah dijalankan di Supabase.</div>';console.error(err);}
}
$('memberForm').onsubmit=async e=>{
  e.preventDefault();
  if(!can('members')||!activeOrgId)return toast('Hanya Ketua yang dapat menambahkan pengguna.');
  const button=$('addMemberSubmit');button.disabled=true;button.textContent='Menambahkan...';
  try{
    const {data,error}=await cloudClient.rpc('assign_org_member',{p_org_id:activeOrgId,p_email:$('memberEmail').value.trim().toLowerCase(),p_role:$('memberRole').value});
    if(error)throw error;
    $('memberEmail').value='';
    await renderMembers();
    toast(data||'Pengguna berhasil ditambahkan.');
  }catch(err){toast(err.message||'Pengguna gagal ditambahkan.');}
  finally{button.disabled=false;button.textContent='Tambahkan ke organisasi';}
};
$('refreshMembers').onclick=renderMembers;
$('memberOrgForm').onsubmit=async e=>{
  e.preventDefault();
  if(!activeOrgId||!can('members'))return toast('Hanya Ketua yang dapat mengubah nama organisasi.');
  const name=$('memberOrgName').value.trim();
  if(name.length<2)return toast('Nama organisasi minimal 2 karakter.');
  const button=$('saveMemberOrg');button.disabled=true;button.textContent='Menyimpan...';
  try{
    const {error}=await cloudClient.from('organizations').update({name}).eq('id',activeOrgId);
    if(error)throw error;
    db.settings.org=name;persist();
    $('orgTitle').textContent=name;
    cloudMemberships.forEach(m=>{if(m.organization_id===activeOrgId&&m.organizations)m.organizations.name=name;});
    toast('Nama organisasi berhasil diperbarui.');
  }catch(err){toast(err.message||'Nama organisasi gagal diperbarui.');}
  finally{button.disabled=false;button.textContent='Simpan nama organisasi';}
};
async function refreshMemberships(){
  const {data,error}=await cloudClient.from('memberships').select('organization_id,role,organizations(name)').order('created_at');
  if(error)throw error;
  cloudMemberships=data||[];
  const hasMembership=cloudMemberships.length>0;
  const lastOrgId=localStorage.getItem('bkd_last_org_id');
  const remembered=cloudMemberships.find(m=>m.organization_id===lastOrgId);
  if(hasMembership && (remembered || cloudMemberships.length===1)){
    await openWorkspace(remembered || cloudMemberships[0]);
    return;
  }
  if(!hasMembership){
    $('cloudOrgSelect').innerHTML='<option value="">Belum ada organisasi yang ditetapkan</option>';
  }else{
    $('cloudOrgSelect').innerHTML=cloudMemberships.map((m,i)=>'<option value="'+i+'">'+esc(m.organizations?.name||'Organisasi')+' — '+esc(roles[m.role]||m.role)+'</option>').join('');
  }
  $('cloudOrgSelect').disabled=!hasMembership;
  $('openCloudOrg').disabled=!hasMembership;
  $('cloudNewOrg').parentElement.classList.add('hidden');
  $('createCloudOrg').classList.add('hidden');
  $('cloudOrgDialog').querySelector('.muted').textContent=hasMembership?'Pilih organisasi dan jabatan yang telah ditetapkan oleh Ketua.':'Akun Anda belum ditetapkan sebagai pengurus atau anggota oleh Ketua organisasi. Verifikasi email saja belum memberikan akses. Hubungi Ketua agar email Anda ditambahkan.';
  if(!$('cloudOrgDialog').open)$('cloudOrgDialog').showModal();
}
$('openCloudOrg').onclick=async e=>{
  e.preventDefault();
  const m=cloudMemberships[Number($('cloudOrgSelect').value)];
  if(!m)return toast('Akun ini belum ditetapkan oleh Ketua organisasi.');
  try{await openWorkspace(m)}catch(err){toast(err.message||'Gagal membuka organisasi.')}
};
$('createCloudOrg').onclick=async()=>{
  const name=$('cloudNewOrg').value.trim();
  if(name.length<2)return toast('Nama organisasi minimal 2 karakter.');
  try{
    const {data,error}=await cloudClient.rpc('create_organization',{org_name:name});
    if(error)throw error;
    await refreshMemberships();
    const membership=cloudMemberships.find(m=>m.organization_id===data);
    if(membership)await openWorkspace(membership);
    $('cloudNewOrg').value='';
  }catch(err){toast(err.message||'Gagal membuat organisasi.')}
};
$('authForm').onsubmit=async e=>{
  e.preventDefault();
  const submit=$('authSubmit');submit.disabled=true;submit.textContent='Memproses...';
  try{
    $authMessage().textContent='';$authMessage().classList.add('hidden');
    const email=$('cloudEmail').value.trim().toLowerCase(),password=$('cloudPassword').value;
    if(cloudMode==='signup'){
      const {data,error}=await cloudClient.auth.signUp({email,password,options:{data:{full_name:$('cloudFullName').value.trim()},emailRedirectTo:'https://kknsadeng3.github.io/Buku-Keuangan-Digital/'}});
      if(error)throw error;
      if(!data.session){$('resendConfirmation').classList.remove('hidden');$authMessage().textContent='Pendaftaran diterima. Email konfirmasi sedang dikirim. Periksa kotak masuk dan folder spam. Jika belum menerima, gunakan tombol Kirim ulang email konfirmasi.';$authMessage().classList.remove('hidden');$('authHint').textContent='Anda perlu mengonfirmasi email sebelum login.';return;}
      cloudUser=data.user;
      $('authDialog').close();
      await refreshMemberships();
    }else{
      const {data,error}=await cloudClient.auth.signInWithPassword({email,password});
      if(error)throw error;
      cloudUser=data.user;
      $('authDialog').close();
      await refreshMemberships();
    }
  }catch(err){
    const message=String(err?.message||'Tidak dapat menghubungkan akun.');
    const invalid=/invalid login credentials|invalid email or password|email not confirmed/i.test(message);
    const visibleMessage=/email not confirmed/i.test(message)
      ? 'Email belum dikonfirmasi. Periksa email untuk menyelesaikan verifikasi.'
      : invalid ? 'Email atau kata sandi salah. Periksa kembali lalu coba lagi.' : message;
    $authMessage().textContent=visibleMessage;
    $authMessage().classList.remove('hidden');
  }
  finally{submit.disabled=false;submit.textContent=cloudMode==='signup'?'Daftar':'Masuk';}
};
$('cloudOrgLogout').onclick=async()=>{try{await cloudClient.auth.signOut()}catch{}cloudUser=null;activeOrgId=null;$('cloudOrgDialog').close();showAuth();};
$('logoutBtn').onclick=async()=>{
  try{await cloudClient.auth.signOut()}catch{}
  activeOrgId=null;cloudUser=null;db.user=null;persist();showAuth();
};

$('resendConfirmation').onclick=async()=>{
  const email=$('cloudEmail').value.trim().toLowerCase();
  if(!email){toast('Masukkan email yang digunakan saat pendaftaran.');return;}
  const button=$('resendConfirmation');button.disabled=true;button.textContent='Mengirim...';
  try{
    const {error}=await cloudClient.auth.resend({type:'signup',email,options:{emailRedirectTo:'https://kknsadeng3.github.io/Buku-Keuangan-Digital/'}});
    if(error)throw error;
    $authMessage().textContent='Permintaan kirim ulang berhasil. Periksa kotak masuk dan folder spam.';$authMessage().classList.remove('hidden');
  }catch(err){$authMessage().textContent=err.message||'Email konfirmasi belum dapat dikirim ulang. Coba beberapa saat lagi.';$authMessage().classList.remove('hidden');}
  finally{button.disabled=false;button.textContent='Kirim ulang email konfirmasi';}
};
let cloudBootStarted=false;
async function cloudBoot(){
  if(cloudBootStarted)return;
  cloudBootStarted=true;
  $('roleLabel').textContent='Memulihkan sesi akun...';
  try{
    // Biarkan Supabase menyelesaikan pemulihan token dari localStorage.
    const {data,error}=await cloudClient.auth.getSession();
    if(error)throw error;
    const session=data?.session;
    if(!session){
      cloudUser=null;
      showAuth();
      return;
    }
    cloudUser=session.user;
    $('authDialog').close();
    await refreshMemberships();
  }catch(err){
    console.error('Pemulihan sesi gagal:',err);
    // Jangan menghapus sesi atau melakukan signOut saat terjadi gangguan jaringan.
    let session=null;
    try{
      const result=await cloudClient.auth.getSession();
      session=result?.data?.session||null;
    }catch(retryError){console.error('Pemeriksaan sesi ulang gagal:',retryError);}
    if(session){
      cloudUser=session.user;
      $('authDialog').close();
      $('roleLabel').textContent='Akun aktif · organisasi belum termuat';
      toast('Akun tetap aktif. Organisasi belum dapat dimuat karena gangguan koneksi atau akses.');
      return;
    }
    toast('Sesi belum tersedia. Silakan masuk kembali.');
    showAuth();
  }
}
$('roleLabel').textContent='Menghubungkan ke akun online...';
cloudClient.auth.onAuthStateChange((event,session)=>{
  // Callback auth hanya memperbarui state lokal. Jangan menjalankan query Supabase
  // dari dalam callback ini karena dapat menahan lock proses pemulihan sesi.
  // cloudBoot() dan handler login masing-masing memuat organisasi setelah sesi siap.
  if(session){
    cloudUser=session.user;
  }else if(event==='SIGNED_OUT'){
    cloudUser=null;
    activeOrgId=null;
  }
});
cloudBoot();
