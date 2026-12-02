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
$('authForm').onsubmit=async e=>{
  e.preventDefault();
  const submit=$('authSubmit');
  submit.disabled=true;
  submit.textContent=cloudMode==='signup'?'Mendaftar...':'Memeriksa akun...';
  try{
    $('authMessage').textContent='';
    $('authMessage').classList.add('hidden');
    $('signupMessage').textContent='';
    $('signupMessage').classList.add('hidden');
    const email=$('cloudEmail').value.trim().toLowerCase();
    const password=$('cloudPassword').value;
    if(!email||!password)throw new Error('Masukkan email dan kata sandi.');
    if(cloudMode==='signup'){
      const {data,error}=await cloudClient.auth.signUp({
        email,
        password,
        options:{
          data:{full_name:$('cloudFullName').value.trim()},
          emailRedirectTo:'https://kknsadeng3.github.io/Buku-Keuangan-Digital/'
        }
      });
      if(error)throw error;
      if(!data.session){
        $('resendConfirmation').classList.remove('hidden');
        $('authMessage').textContent='Pendaftaran diterima. Silakan konfirmasi email sebelum login. Periksa kotak masuk dan folder spam.';
        $('authMessage').classList.remove('hidden');
        $('authHint').textContent='Setelah email dikonfirmasi, kembali ke halaman ini dan masuk menggunakan akun Anda.';
        return;
      }
      cloudUser=data.user;
    }else{
      const {data,error}=await cloudClient.auth.signInWithPassword({email,password});
      if(error)throw error;
      cloudUser=data.user;
    }
    // Dashboard tetap terkunci sampai daftar keanggotaan berhasil diperiksa.
    await refreshMemberships();
  }catch(err){
    console.error('Proses login:',err);
    const message=String(err?.message||'Tidak dapat memproses akun.');
    const invalid=/invalid login credentials|invalid email or password/i.test(message);
    const visibleMessage=/email not confirmed/i.test(message)
      ? 'Email belum dikonfirmasi. Periksa email untuk menyelesaikan verifikasi.'
      : invalid ? 'Email atau kata sandi salah. Periksa kembali lalu coba lagi.' : message;
    $authMessage().textContent=visibleMessage;
    $authMessage().classList.remove('hidden');
  }finally{
    submit.disabled=false;
    submit.textContent=cloudMode==='signup'?'Daftar':'Masuk';
  }
};
$('cloudOrgLogout').onclick=async()=>{try{await cloudClient.auth.signOut()}catch{}cloudUser=null;activeOrgId=null;document.body.classList.remove('bkd-authenticated');$('cloudOrgDialog').close();showAuth();};
$('logoutBtn').onclick=async()=>{
  try{await cloudClient.auth.signOut()}catch{}
  activeOrgId=null;cloudUser=null;db.user=null;
  document.body.classList.remove('bkd-authenticated');
  persist();showAuth();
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
  // Alur wajib: setiap pembukaan tautan dimulai dari login.
  // Sesi lama di Supabase tidak boleh membuka dashboard tanpa login eksplisit.
  cloudUser=null;
  activeOrgId=null;
  document.body.classList.remove('bkd-authenticated');
  $('roleLabel').textContent='Silakan login untuk melanjutkan';
  showAuth();
}
$('roleLabel').textContent='Menghubungkan ke akun online...';
cloudClient.auth.onAuthStateChange((event,session)=>{
  // Jangan menganggap sesi yang dipulihkan otomatis sebagai login baru.
  // Pengguna harus mengisi form login sebelum ruang organisasi dibuka.
  if(event==='SIGNED_IN'&&session){
    cloudUser=session.user;
  }else if(event==='SIGNED_OUT'){
    cloudUser=null;
    activeOrgId=null;
    document.body.classList.remove('bkd-authenticated');
  }
});
cloudBoot();
