'use strict';
const SB = 'https://qieauxaywwapmmgnihih.supabase.co';
const KEY = 'sb_publishable_OuIXX5yXgJUy0UmrfTkoDw_vV4PrAup';
const AUTO = { email: 'mohamedkamalapi@gmail.com', password: 'Ward-2c5e092eec3a208d690b61b0d85f' };
const TENANT = '067b7aa1-aac1-4255-9e4c-aa865b88bda3';
const $app = document.getElementById('app');

/* ---------- helpers ---------- */
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => window.__fd || ymd(new Date());
const AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const n2a = n => String(n).replace(/\d/g, d => AR[d]);
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const CATS = { obligations: 'الفرائض', worship: 'العبادات', dhikr: 'الأذكار', quran: 'القرآن' };
const CAT_EMO = { obligations: '🕌', worship: '🌙', dhikr: '📿', quran: '📖' };
const CATEGORY = { member: 'عضو', father: 'أب', mother: 'أم', boy: 'ولد', girl: 'بنت', sheikh: 'شيخ' };
let toastT;
function toast(m) { const t = document.getElementById('toast'); t.textContent = m; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 2800); }

/* ---------- auth + api ---------- */
let S = null; try { S = JSON.parse(localStorage.getItem('ward_s') || 'null'); } catch (e) { }
let me = null; // profile
function saveS(s) { S = s; if (s) localStorage.setItem('ward_s', JSON.stringify(s)); else { localStorage.removeItem('ward_s'); localStorage.removeItem('ward_me'); } }
function setSession(j) { saveS({ at: j.access_token, rt: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000 - 60000, uid: j.user && j.user.id || (S && S.uid), email: j.user && j.user.email || (S && S.email) }); }
async function refresh() {
  if (!S || !S.rt) return false;
  const r = await fetch(SB + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: S.rt }) });
  if (!r.ok) { saveS(null); return false; }
  setSession(await r.json()); return true;
}
async function autoLogin() {
  try {
    const r = await fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: AUTO.email, password: AUTO.password }) });
    if (!r.ok) return false;
    setSession(await r.json()); me = null; return true;
  } catch (e) { return false; }
}
async function api(path, o = {}) {
  if (S && Date.now() > S.exp) await refresh();
  const h = { apikey: KEY, 'Content-Type': 'application/json', ...(o.headers || {}) };
  if (S) h.Authorization = 'Bearer ' + S.at;
  const r = await fetch(SB + path, { method: o.method || 'GET', headers: h, body: o.body ? JSON.stringify(o.body) : undefined });
  const txt = await r.text(); let j = null; try { j = txt ? JSON.parse(txt) : null; } catch (e) { }
  if (!r.ok) { const e = new Error((j && (j.message || j.msg || j.error_description || j.error)) || ('HTTP ' + r.status)); e.status = r.status; e.body = j; throw e; }
  return j;
}
const q = (t, params) => api('/rest/v1/' + t + (params ? '?' + params : ''));
const ins = (t, row, extra) => api('/rest/v1/' + t, { method: 'POST', body: row, headers: { Prefer: 'return=representation' + (extra || '') } });
const upd = (t, filter, row) => api('/rest/v1/' + t + '?' + filter, { method: 'PATCH', body: row, headers: { Prefer: 'return=representation' } });
const del = (t, filter) => api('/rest/v1/' + t + '?' + filter, { method: 'DELETE' });
const rpc = (f, a) => api('/rest/v1/rpc/' + f, { method: 'POST', body: a || {} });
function errAr(e) {
  const m = (e && e.message) || '';
  if (/Invalid login/i.test(m)) return 'البريد أو كلمة المرور غير صحيحة';
  if (/Email not confirmed/i.test(m)) return 'لازم تفعّل بريدك أولًا من الرسالة اللي وصلتك';
  if (/already registered|already been registered/i.test(m)) return 'البريد مسجل من قبل، جرّب تسجيل الدخول';
  if (/Password should be/i.test(m)) return 'كلمة المرور قصيرة (٦ حروف على الأقل)';
  if (/rate limit|too many/i.test(m)) return 'محاولات كثيرة، استنى شوية وجرّب تاني';
  if (/sheikh_exists/.test(m)) return 'يوجد شيخ مفعّل بالفعل';
  if (/email_not_confirmed/.test(m)) return 'فعّل بريدك أولًا';
  return m || 'حدث خطأ';
}

/* ---------- routing ---------- */
let route = '/', ctx = {};
function go(p) { location.hash = '#' + p; }
window.addEventListener('hashchange', render);
function isStaff() { return me && (me.role === 'sheikh' || me.role === 'supervisor' || me.role === 'super_admin'); }

/* ---------- reminders (web push) ---------- */
const VAPID_PUB = 'BBZJdy5-CMO6V7L4qrQ9gmdPncigkz_2uki4aENfG8pK2qztLzZ3ztme6Y6iNhhCwPJenTHFDYIKPUgo7h42DPo';
const u8 = b => { const p = '='.repeat((4 - b.length % 4) % 4), s = atob((b + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...s].map(c => c.charCodeAt(0))); };
const RKEYS = [['wird', 'ri-book-open-line', 'تذكير ورد اليوم', 'كل يوم الساعة ٨:٣٠ مساءً'], ['prayers', 'ri-time-line', 'أذكار بعد كل صلاة', 'بعد الأذان بـ١٠ دقائق، من حصن المسلم (توقيت القاهرة)'], ['monthu', 'ri-moon-line', 'صيام الاثنين والخميس', 'تنبيه الليلة السابقة الساعة ٩ مساءً'], ['whitedays', 'ri-contrast-2-line', 'الأيام البيض', '١٣ و١٤ و١٥ من كل شهر هجري']];
function pushState() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent), standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) return ios && !standalone ? 'ios-install' : 'unsupported';
  return Notification.permission;
}
async function viewReminders() {
  let prefs = { wird: true, prayers: true, monthu: true, whitedays: true }; let sub = null;
  try { const r = await q('reminder_prefs', 'select=*&user_id=eq.' + S.uid); if (r[0]) prefs = r[0]; } catch (e) { }
  try { const reg = await navigator.serviceWorker.ready; sub = await reg.pushManager.getSubscription(); } catch (e) { }
  const st = pushState(), on = !!sub && st === 'granted';
  const msg = st === 'ios-install' ? 'على الآيفون: افتح الموقع في Safari، اضغط مشاركة ثم "إضافة إلى الشاشة الرئيسية"، وافتح التطبيق من الأيقونة، ثم فعّل الإشعارات.' : st === 'unsupported' ? 'هذا المتصفح لا يدعم الإشعارات.' : st === 'denied' ? 'الإشعارات محظورة لهذا الموقع. فعّلها من إعدادات المتصفح أو الهاتف.' : '';
  const row = ([k, ic, t, s]) => `<li class="flex items-center gap-3 px-4 py-3"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary-50 text-primary-700"><i class="${ic} text-[14px]"></i></span><span class="min-w-0 flex-1"><span class="block text-[12.5px] font-medium text-foreground-800">${t}</span><span class="block text-[10.5px] text-foreground-500">${s}</span></span><button data-k="${k}" role="switch" aria-checked="${!!prefs[k]}" style="position:relative;width:44px;height:24px;border-radius:9999px;border:0;flex-shrink:0;transition:background .2s;background:${prefs[k] ? '#0B7A5A' : '#E2E8F0'}"><span style="position:absolute;top:2px;width:20px;height:20px;border-radius:9999px;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.3);transition:all .2s;${prefs[k] ? 'right:2px' : 'right:22px'}"></span></button></li>`;
  $app.innerHTML = shell(`<div class="space-y-4 md:space-y-5"><div><h2 class="font-heading text-2xl font-semibold text-foreground-900">الإشعارات والتذكيرات</h2><p class="mt-1 text-[12px] text-foreground-600">تصلك على هاتفك كإشعارات حقيقية.</p></div>
  <div class="rounded-xl border border-background-300 bg-white p-4"><div class="flex items-center justify-between gap-3"><div><p class="text-[13px] font-semibold text-foreground-800">إشعارات هذا الجهاز</p><p class="text-[11px] text-foreground-500">${on ? 'مفعّلة' : 'غير مفعّلة'}</p></div><button id="pushb" style="border-radius:10px;padding:8px 18px;font-size:12px;font-weight:500;${on ? 'background:#fff;border:1px solid #E2E8F0;color:#333' : 'background:#0B7A5A;border:0;color:#fff'}">${on ? 'إيقاف' : 'تفعيل'}</button></div>${msg ? `<p style="margin-top:12px;border-radius:10px;background:#eef4f3;padding:12px;font-size:11px;line-height:1.8;color:#095C44">${msg}</p>` : ''}${on ? '<button id="pusht" class="mt-3 text-[11.5px] font-medium text-primary-700 underline">أرسل إشعار تجربة</button>' : ''}</div>
  <ul class="divide-y divide-background-200 overflow-hidden rounded-xl border border-background-300 bg-white">${RKEYS.map(row).join('')}</ul>
  <p class="text-[10.5px] leading-6 text-foreground-500">المواقيت من خدمة Aladhan المجانية (القاهرة، الهيئة المصرية). الوصول بأفضل جهد وقد يتأخر قليلًا، خاصة مع توفير البطارية في أندرويد.</p></div>`);
  document.getElementById('pushb').onclick = async () => {
    try {
      if (on) { await sub.unsubscribe(); await api('/rest/v1/push_subs?endpoint=eq.' + encodeURIComponent(sub.endpoint), { method: 'DELETE' }); toast('تم الإيقاف'); return render(); }
      if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') { toast('لم يتم السماح بالإشعارات'); return render(); }
      const reg = await navigator.serviceWorker.ready;
      const s = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: u8(VAPID_PUB) });
      const j = s.toJSON();
      await api('/rest/v1/push_subs?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { user_id: S.uid, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth } });
      await api('/rest/v1/reminder_prefs?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { user_id: S.uid, ...prefs } });
      toast('تم التفعيل'); render();
    } catch (e) { toast('تعذّر التفعيل: ' + e.message); }
  };
  const tb = document.getElementById('pusht'); if (tb) tb.onclick = async () => { const reg = await navigator.serviceWorker.ready; reg.showNotification('تجربة التذكير', { body: 'الإشعارات تعمل على هذا الجهاز.', icon: 'icon-192-v3.png', dir: 'rtl', lang: 'ar' }); };
  document.querySelectorAll('[data-k]').forEach(b => b.onclick = async () => {
    prefs[b.dataset.k] = !prefs[b.dataset.k];
    try { await api('/rest/v1/reminder_prefs?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { user_id: S.uid, wird: prefs.wird, prayers: prefs.prayers, monthu: prefs.monthu, whitedays: prefs.whitedays } }); } catch (e) { toast('تعذّر الحفظ'); }
    b.setAttribute('aria-checked', prefs[b.dataset.k]); b.style.background = prefs[b.dataset.k] ? '#0B7A5A' : '#E2E8F0'; const d = b.firstElementChild; d.style.right = prefs[b.dataset.k] ? '2px' : '22px';
  });
}

function tabs() { return ''; }

async function boot() {
  // email-confirmation / magic link returns tokens in the hash
  if (location.hash.includes('access_token=')) {
    const p = new URLSearchParams(location.hash.slice(1));
    if (p.get('type') === 'recovery') window.__recovery = true;
    if (p.get('access_token')) {
      saveS({ at: p.get('access_token'), rt: p.get('refresh_token'), exp: Date.now() + (+p.get('expires_in') || 3600) * 1000 - 60000 });
      history.replaceState(null, '', location.pathname);
      try { const u = await api('/auth/v1/user'); S.uid = u.id; S.email = u.email; saveS(S); } catch (e) { saveS(null); }
    }
  } else if (location.hash.includes('error_description')) {
    history.replaceState(null, '', location.pathname);
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => { });
  if (window.__recovery && S) return viewNewPassword();
  render();
}

async function loadMe() {
  if (!S) { me = null; return; }
  if (!S.uid) { try { const u = await api('/auth/v1/user'); S.uid = u.id; S.email = u.email; saveS(S); } catch (e) { saveS(null); me = null; return; } }
  try {
    let r, fromCache = false;
    try { const c = JSON.parse(localStorage.getItem('ward_me') || 'null'); if (c && c.id === S.uid && c.status === 'active') { r = [c]; fromCache = true; } } catch (e) { }
    const fresh = q('profiles', 'select=*&id=eq.' + S.uid);
    if (fromCache) fresh.then(x => { if (x[0]) { try { localStorage.setItem('ward_me', JSON.stringify(x[0])); } catch (e) { } const o = me; if (o && x[0].id === o.id) { const keep = { role: o.role, real_role: o.real_role, group_name: o.group_name, sheikh_name: o.sheikh_name }; Object.keys(o).forEach(k => delete o[k]); Object.assign(o, x[0]); Object.keys(keep).forEach(k => { if (keep[k] !== undefined) o[k] = keep[k]; }); if (!keep.real_role && (x[0].role !== keep.role)) o.role = x[0].role; } } }).catch(() => { });
    else r = await fresh;
    me = r[0] || null;
    if (me && !fromCache) { try { localStorage.setItem('ward_me', JSON.stringify(me)); } catch (e) { } }
    if (me && (me.role === 'sheikh' || me.role === 'super_admin')) { me.real_role = me.role; const pv = localStorage.getItem('prev_role'); if (pv === 'sheikh' || pv === 'supervisor' || pv === 'member') me.role = pv; }
    if (me) rpc('touch_last_active').catch(() => { });
  } catch (e) { if (e.status === 401) { saveS(null); } me = null; }
}

function previewChip() { const el = document.getElementById('pvc'); if (el) el.remove(); }
const ROLE_AR = { sheikh: 'شيخ', supervisor: 'مشرف', member: 'عضو', super_admin: 'مدير' };
function setPreview(v) { if (v) localStorage.setItem('prev_role', v); else localStorage.removeItem('prev_role'); me = null; go('/'); render(); }
function roleBadge() {
  if (!me) return '';
  if (!me.real_role) return `<span class="inline-flex items-center gap-1.5 rounded-full border border-primary-300 bg-primary-50 px-3 py-1.5 text-[12px] font-semibold text-primary-800"><i class="ri-user-3-line text-[13px]"></i>${ROLE_AR[me.role] || 'عضو'}</span>`;
  const prev = localStorage.getItem('prev_role') || '', opt = (v, t, ic) => `<button type="button" data-pv="${v}" style="display:flex;width:100%;align-items:center;gap:10px;padding:10px 12px;border:0;background:${prev === v ? '#EAF6F0' : 'transparent'};border-radius:10px;font:inherit;font-size:12.5px;font-weight:${prev === v ? 700 : 500};color:#0F172A;cursor:pointer;text-align:right"><i class="${ic}" style="font-size:15px;color:#0B7A5A"></i><span style="flex:1">${t}</span>${prev === v ? '<i class="ri-check-line" style="color:#0B7A5A"></i>' : ''}</button>`;
  return `<div class="relative"><button type="button" id="rb" style="display:flex;align-items:center;gap:6px;border:1px solid #CBD5E1;background:#f0f8f2;color:#095C44;border-radius:999px;padding:6px 12px;font:inherit;font-size:12px;font-weight:500;cursor:pointer"><i class="ri-user-star-line" style="font-size:13px"></i><span>${ROLE_AR[me.role]}${prev ? ' (معاينة)' : ''}</span><i class="ri-arrow-down-s-line" style="font-size:13px"></i></button><div id="rbp" style="display:none;position:absolute;left:0;top:calc(100% + 8px);width:230px;background:#fff;border:1px solid #E2E8F0;border-radius:14px;box-shadow:0 12px 30px rgba(15,60,35,.18);padding:6px;z-index:70"><p style="margin:6px 10px 4px;font-size:12px;color:#4b5b50;font-weight:500">عرض التطبيق كـ</p>${opt('', 'حسابي (' + ROLE_AR[me.real_role] + ')', 'ri-shield-user-line')}${opt('sheikh', 'شيخ', 'ri-user-star-line')}${opt('supervisor', 'مشرف', 'ri-user-settings-line')}${opt('member', 'عضو', 'ri-user-line')}<p style="margin:6px 10px 6px;font-size:11.5px;color:#5b6b60;line-height:1.6">المعاينة تغيّر شكل الشاشات فقط، وصلاحياتك الفعلية لا تتغيّر.</p></div></div>`;
}
document.addEventListener('click', e => {
  const p = document.getElementById('rbp'); if (!p) return;
  const o = e.target.closest && e.target.closest('[data-pv]'); if (o) { p.style.display = 'none'; return setPreview(o.dataset.pv); }
  if (e.target.closest && e.target.closest('#rb')) { p.style.display = p.style.display === 'block' ? 'none' : 'block'; return; }
  p.style.display = 'none';
});
async function render() { document.documentElement.classList.add('navbusy'); try { return await render0(); } finally { document.documentElement.classList.remove('navbusy'); } }
async function render0() {
  const p = (location.hash.slice(1) || '/');
  route = p.split('?')[0];
  if (route !== '/friday') { window.__fri = false; window.__fd = null; }
  if (!S) { if (!(await autoLogin())) return (route === '/register') ? viewRegister() : (route === '/login') ? viewLogin() : viewWelcome(); }
  if (!me) { await loadMe(); }
  if (!S) { if (!(await autoLogin())) return viewWelcome(); await loadMe(); }
  if (!me) return viewComplete();
  previewChip();
  if (me.status !== 'active') return viewPending();
  try {
    if (isStaff()) {
      const adm = me.role === 'super_admin'; window.__home = false;
      if (route === '/') { window.__home = true; return await viewSheikh(); }
      if (['/ward', '/progress', '/group', '/seasons'].includes(route) && !(route === '/ward' && (adm || window.__wardFor))) return go('/');
      if (!adm && (route === '/sheikh' || /^\/sheikh\/(stages|wird|members|roster|requests|promotions)$/.test(route))) return go('/');
    }
    if (route === '/') return await viewHome();
    if (route === '/ward') return await viewWard();
    if (route === '/friday') return await viewFriday();
    if (route === '/compete') return await viewCompete();
    if (route === '/ward/history') return await viewHistory();
    if (route === '/more') return await viewMore();
    if (route === '/settings') return await viewSettings();
    if (route === '/quran') return go('/ward');
    if (route === '/progress') return await viewProgress2();
    if (route === '/seasons') return await viewStatic('seasons');
    if (route.startsWith('/seasons/')) return await viewStatic('season');
    if (route === '/group') return await viewRosterGroup();
    if (route === '/install') return await viewInstall();
    if (route === '/reminders') return await viewReminders();
    if (isStaff()) {
      if (route === '/sheikh') return await viewSheikh();
      if (route === '/sheikh/members') return await viewMembers();
      if (route.startsWith('/sheikh/member/')) return await viewMember(route.split('/')[3]);
      if (route === '/sheikh/roster') return await viewSheikhRoster();
      if (route === '/sheikh/reports') return await viewReports();
      if (route === '/sheikh/requests') return await viewRequests();
      if (route === '/sheikh/promotions') return await viewPromotions();
      if (route === '/sheikh/stages') return await viewStages();
      if (route === '/sheikh/wird') return me.role === 'supervisor' ? go('/sheikh') : await viewWirdMgmt();
    }
    return go('/');
  } catch (e) {
    if (e.status === 401) { saveS(null); return render(); }
    $app.innerHTML = `<div class="lg"><div class="page"><div class="card center"><p>تعذّر تحميل الصفحة</p><p class="err">${esc(errAr(e))}</p><button class="btn" onclick="render()">إعادة المحاولة</button></div></div></div>`;
  }
}

/* ---------- auth views ---------- */
const RA_CSS = `<style>
.ra{min-height:100vh;background:oklch(var(--background-100));display:flex;flex-direction:column;align-items:center;padding:28px 18px 40px;font-family:var(--font-body)}
.ra .brand{width:64px;height:64px;border-radius:18px;background:oklch(var(--primary-800));color:oklch(var(--accent-300));display:flex;align-items:center;justify-content:center;font-family:var(--font-heading);font-size:23px;font-weight:500;margin-top:18px;box-shadow:0 6px 18px oklch(var(--primary-800)/.25)}
.ra h2{font-family:var(--font-heading);font-size:18.5px;margin:14px 0 4px;color:oklch(var(--primary-900))}
.ra .sub{font-size:12px;opacity:.7;margin:0 0 18px;text-align:center}
.ra .box{width:100%;max-width:420px}
.ra .card,.ra form.card{background:oklch(var(--background-50));border:1px solid oklch(var(--background-300));border-radius:16px;padding:18px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.ra label{display:block;font-size:12px;font-weight:500;margin:12px 0 5px;color:oklch(var(--primary-900))}
.ra input,.ra select,.ra textarea{width:100%;box-sizing:border-box;font:inherit;font-size:13px;padding:11px 12px;border-radius:12px;border:1px solid oklch(var(--background-300));background:#fff}
.ra input:focus,.ra select:focus,.ra textarea:focus{outline:2px solid oklch(var(--primary-400));border-color:transparent}
.ra .btn{display:block;width:100%;box-sizing:border-box;margin-top:16px;padding:12px;border:0;border-radius:12px;font:inherit;font-weight:500;font-size:13px;background:oklch(var(--primary-700));color:#fff;text-align:center;text-decoration:none;cursor:pointer}
.ra .btn.sec{background:transparent;color:oklch(var(--primary-800));border:1px solid oklch(var(--primary-300))}
.ra .err{color:#b0524c;font-size:12px;margin-top:8px;min-height:1px}
.ra .muted{opacity:.7}.ra .small{font-size:12px}.ra .center{text-align:center}
.ra .lnk{color:oklch(var(--primary-700));font-weight:500;text-decoration:none}
.ra p.center{font-size:12px;margin-top:14px}
.ra .feat{display:flex;gap:12px;align-items:center;padding:12px 14px;border:1px solid oklch(var(--background-300));border-radius:14px;background:oklch(var(--background-50));margin-bottom:10px;font-size:12.5px}
.ra .feat i{width:36px;height:36px;border-radius:10px;background:oklch(var(--primary-100));color:oklch(var(--primary-700));display:flex;align-items:center;justify-content:center;font-size:16px;flex:none}
</style>`;
function authShell(inner, head) { return `${RA_CSS}<div class="ra"><div class="box"><div style="display:flex;flex-direction:column;align-items:center"><div class="brand">م</div><h2>مُتَرَبِّي</h2><p class="sub">${head || 'منصة متابعة الورد والتربية الإيمانية'}</p></div>${inner}</div></div>`; }
function viewWelcome() {
  $app.innerHTML = authShell(`<div style="margin-top:6px"><div class="feat"><i class="ri-checkbox-circle-line"></i><div><b>ورد يومي منظّم</b><div class="muted small">سجّل أورادك كل يوم في ثوانٍ</div></div></div><div class="feat"><i class="ri-notification-3-line"></i><div><b>تذكيرات على الفون</b><div class="muted small">الورد، أذكار بعد الصلاة، وصيام الاثنين والخميس والأيام البيض</div></div></div><div class="feat"><i class="ri-group-line"></i><div><b>مجموعتك ومتابعة الشيخ</b><div class="muted small">تقدّمك وترتيبك وسط إخوانك</div></div></div></div><a class="btn" href="#/login">تسجيل الدخول</a><a class="btn sec" href="#/register">إنشاء حساب جديد</a>`, 'أهلًا بك. السلام عليكم ورحمة الله');
}
function viewLogin() {
  $app.innerHTML = authShell(`<form class="card" id="f"><label>البريد الإلكتروني</label><input name="email" type="email" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" required dir="ltr"><label>كلمة المرور</label><input name="password" type="password" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required dir="ltr"><div class="err" id="e"></div><button class="btn block">تسجيل الدخول</button><p class="center" style="margin:12px 0 0"><a class="lnk" href="#" id="fp">نسيت كلمة المرور؟</a></p></form><p class="center">ما عندكش حساب؟ <a class="lnk" href="#/register">إنشاء حساب</a></p>`);
  document.getElementById('fp').onclick = async ev => {
    ev.preventDefault(); const em = (document.querySelector('[name=email]').value || '').trim(), e = document.getElementById('e');
    if (!em) { e.textContent = 'اكتب بريدك أولًا ثم اضغط نسيت كلمة المرور'; return; }
    try { await fetch(SB + '/auth/v1/recover?redirect_to=' + encodeURIComponent(location.origin + location.pathname), { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em }) }); e.style.color = '#0B7A5A'; e.textContent = 'لو البريد مسجّل هتوصلك رسالة لتغيير كلمة المرور.'; } catch (x) { e.textContent = errAr(x); }
  };
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const f = new FormData(ev.target), b = ev.target.querySelector('button'); b.disabled = true; document.getElementById('e').textContent = '';
    try {
      const em = f.get('email').trim(), pw0 = f.get('password'), a2e = x => x.replace(/[٠-٩]/g, c => String(c.charCodeAt(0) - 1632)).replace(/[۰-۹]/g, c => String(c.charCodeAt(0) - 1776));
      const flip = x => x ? (x[0] === x[0].toUpperCase() ? x[0].toLowerCase() : x[0].toUpperCase()) + x.slice(1) : x;
      const tries = [...new Set([pw0, pw0.trim(), a2e(pw0), a2e(pw0.trim()), flip(pw0.trim())])];
      let r, j;
      for (const pw of tries) { r = await fetch(SB + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, password: pw }) }); j = await r.json(); if (r.ok) break; if (r.status !== 400) break; }
      if (!r.ok) throw new Error(j.msg || j.error_description || j.error || 'error');
      setSession(j); me = null; go('/'); render();
    } catch (e) { document.getElementById('e').textContent = errAr(e); b.disabled = false; }
  };
}
async function groupsOptions() { try { const g = await q('tarbiyah_groups', 'select=id,name&order=name'); return g; } catch (e) { return []; } }
async function viewRegister() {
  const groups = await groupsOptions();
  $app.innerHTML = authShell(`<form class="card" id="f"><label>الاسم الكامل</label><input name="name" required>
<label>البريد الإلكتروني</label><input name="email" type="email" required dir="ltr"><label>كلمة المرور (٦ حروف على الأقل)</label><input name="password" type="password" minlength="6" required dir="ltr" autocomplete="new-password">
<label>النوع</label><select name="gender"><option value="male">ذكر</option><option value="female">أنثى</option></select>
<label>الفئة</label><select name="category">${['member', 'father', 'mother', 'boy', 'girl'].map(c => `<option value="${c}">${CATEGORY[c]}</option>`).join('')}</select>
<label>الحلقة</label><select name="group"><option value="">— اختر —</option>${groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('')}</select>
<label>ملاحظة (اختياري)</label><textarea name="note" rows="2"></textarea><div class="err" id="e"></div><button class="btn block">إنشاء الحساب</button></form><p class="center">عندك حساب؟ <a class="lnk" href="#/login">دخول</a></p>`);
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const f = new FormData(ev.target), b = ev.target.querySelector('button'); b.disabled = true; const e = document.getElementById('e'); e.textContent = '';
    const reg = { name: f.get('name').trim(), gender: f.get('gender'), category: f.get('category'), group: f.get('group') || null, note: f.get('note').trim() };
    try {
      const redirect = location.origin + location.pathname;
      const r = await fetch(SB + '/auth/v1/signup?redirect_to=' + encodeURIComponent(redirect), { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: f.get('email').trim(), password: f.get('password') }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.msg || j.error_description || j.error || 'error');
      localStorage.setItem('ward_reg_' + f.get('email').trim().toLowerCase(), JSON.stringify(reg));
      if (j.access_token) { setSession(j); me = null; go('/'); render(); return; }
      $app.innerHTML = authShell(`<div class="card center"><h3>تم إنشاء الحساب</h3><p>أرسلنا رسالة تفعيل إلى <b dir="ltr">${esc(f.get('email'))}</b>. افتح الرسالة واضغط الرابط، ثم سجّل الدخول.</p><p class="muted small">لو الرسالة ما وصلتش، شوف مجلد الرسائل غير المرغوبة.</p><a class="btn block" href="#/">تسجيل الدخول</a></div>`);
    } catch (er) { e.textContent = errAr(er); b.disabled = false; }
  };
}
async function viewComplete() {
  const groups = await groupsOptions();
  let saved = {}; try { saved = JSON.parse(localStorage.getItem('ward_reg_' + (S.email || '').toLowerCase()) || '{}'); } catch (e) { }
  $app.innerHTML = authShell(`<form class="card" id="f"><h3>إكمال التسجيل</h3><p class="muted">بياناتك هتتراجع من الشيخ قبل التفعيل.</p>
<label>الاسم الكامل</label><input name="name" required value="${esc(saved.name || '')}">
<label>النوع</label><select name="gender"><option value="male" ${saved.gender === 'male' ? 'selected' : ''}>ذكر</option><option value="female" ${saved.gender === 'female' ? 'selected' : ''}>أنثى</option></select>
<label>الفئة</label><select name="category">${['member', 'father', 'mother', 'boy', 'girl'].map(c => `<option value="${c}" ${saved.category === c ? 'selected' : ''}>${CATEGORY[c]}</option>`).join('')}</select>
<label>الحلقة</label><select name="group"><option value="">— اختر —</option>${groups.map(g => `<option value="${g.id}" ${saved.group === g.id ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select>
<label>ملاحظة (اختياري)</label><textarea name="note" rows="2">${esc(saved.note || '')}</textarea><div class="err" id="e"></div><button class="btn block">إرسال الطلب</button><button type="button" class="btn sec block" style="margin-top:8px" id="lo">تسجيل الخروج</button></form>`);
  document.getElementById('lo').onclick = logout;
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const f = new FormData(ev.target), b = ev.target.querySelector('button'); b.disabled = true; const e = document.getElementById('e'); e.textContent = '';
    try {
      const gid = f.get('group') || null; const gname = gid ? (groups.find(g => g.id === gid) || {}).name : null;
      await ins('profiles', { id: S.uid, tenant_id: TENANT, full_name: f.get('name').trim(), email: S.email, gender: f.get('gender'), category: f.get('category'), group_id: gid, status: 'pending', role: 'member' });
      await ins('membership_requests', { tenant_id: TENANT, user_id: S.uid, full_name: f.get('name').trim(), email: S.email, gender: f.get('gender'), category: f.get('category'), group_id: gid, group_name: gname, note: f.get('note').trim() || null, status: 'pending' });
      me = null; render();
    } catch (er) { e.textContent = errAr(er); b.disabled = false; }
  };
}
async function logout() { saveS(null); me = null; go('/'); render(); }
async function viewPending() {
  const rejected = me.status === 'archived' || me.status === 'suspended';
  $app.innerHTML = authShell(`<div class="card center"><h3>${rejected ? 'الحساب غير مفعّل' : 'طلبك قيد المراجعة'}</h3><p>${rejected ? 'تواصل مع الشيخ للمراجعة.' : 'أهلًا ' + esc(me.full_name) + '، الشيخ هيراجع طلبك ويفعّل حسابك قريبًا.'}</p>
<button class="btn block" id="rf">تحديث الحالة</button>
<details style="margin-top:14px"><summary class="muted">أنا الشيخ المسؤول (تفعيل أول مرة)</summary><p class="muted small">يعمل مرة واحدة فقط لو لا يوجد شيخ مفعّل بعد.</p><button class="btn sec block" id="cs">تفعيل صلاحية الشيخ</button><div class="err" id="e"></div></details>
<button class="btn sec block" style="margin-top:14px" id="lo">تسجيل الخروج</button></div>`);
  document.getElementById('rf').onclick = async () => { me = null; await loadMe(); render(); };
  document.getElementById('lo').onclick = logout;
  document.getElementById('cs').onclick = async () => { try { await rpc('claim_sheikh_role'); me = null; await loadMe(); toast('تم تفعيل صلاحية الشيخ'); go('/sheikh'); render(); } catch (e) { document.getElementById('e').textContent = errAr(e); } };
}

const THEMES = [['green', 'أخضر هادئ', 0], ['blue', 'أزرق هادئ', 62], ['lav', 'بنفسجي هادئ', 125], ['sand', 'رملي دافئ', -95]];
function applyTheme() { const t = THEMES.find(x => x[0] === localStorage.getItem('theme')) || THEMES[0]; document.documentElement.style.filter = t[2] ? `hue-rotate(${t[2]}deg) saturate(.92)` : ''; }
function _applyThemeOld() { const t = THEMES.find(x => x[0] === localStorage.getItem('theme')) || THEMES[0]; document.documentElement.style.filter = t[2] ? `hue-rotate(${t[2]}deg) saturate(.92)` : ''; }
applyTheme();
const FONTS = [['noto', 'Noto Sans Arabic', 'نوتو سانس · واضح ومريح'], ['almarai', 'Almarai', 'المرعي · حديث وبسيط'], ['tajawal', 'Tajawal', 'تجوّل · خفيف ومرتب'], ['plex', 'IBM Plex Sans Arabic', 'آي بي إم · رسمي وواضح']];
function fontStack(k) { const f = FONTS.find(x => x[0] === k) || FONTS[0]; return `"${f[1]}", "Noto Sans Arabic", system-ui, sans-serif`; }
function applyFont() { const k = localStorage.getItem('font2') || 'plex'; if (k !== 'plex' && !document.getElementById('xfonts')) { const l = document.createElement('link'); l.id = 'xfonts'; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&family=Noto+Sans+Arabic:wght@400;500;600;700;800&family=Almarai:wght@400;700;800&display=swap'; document.head.appendChild(l); } const st = fontStack(k); const r = document.documentElement.style; r.setProperty('--font-body', st); r.setProperty('--font-heading', st); r.setProperty('--font-label', st); }
applyFont();
const SIZES = [['s', 'صغير', .92, .96], ['m', 'متوسط', 1, 1], ['l', 'كبير', 1.15, 1.12]];
function applySize() { const k = localStorage.getItem('fsize2') || 'm'; const z = SIZES.find(x => x[0] === k) || SIZES[0]; const f = window.innerWidth >= 1024 ? z[2] : z[3]; const r = document.documentElement; r.style.zoom = f === 1 ? '' : f; r.style.setProperty('--z', f); }
applySize(); window.addEventListener('resize', applySize);
(function () { const st = document.createElement('style'); st.textContent = `
body{font-size:14px;line-height:1.65}
.text-foreground-400,.text-foreground-500,.text-foreground-600{color:oklch(var(--foreground-800))!important}
.text-foreground-700,.text-foreground-800{color:oklch(var(--foreground-950))!important}
[class*="text-[9"],[class*="text-[10"]{font-size:12px!important}
[class*="text-[11"]{font-size:12.5px!important}
[class*="text-[12"]{font-size:13px!important}
[class*="text-[13"]{font-size:13.5px!important}
[class*="text-[14"],[class*="text-[15"]{font-size:15px!important}

body{background:#f4f6f7!important}
.bg-primary-800{background-color:#3d6656!important}.bg-primary-700{background-color:#456f5e!important}.bg-primary-600,.bg-primary-500{background-color:#55806c!important}
.border-primary-800{border-color:#3d6656!important}
.pattern-emerald{background-image:none!important;background:linear-gradient(160deg,#3f6a59,#355b4c)!important}
.text-primary-700,.text-primary-800{color:#2f5646!important}
.bg-accent-50,.bg-accent-100{background-color:#eef4f3!important}
.border-accent-300,.border-accent-200{border-color:#E2E8F0!important}
.na{background:#eef0ea!important}td.no{background:#f7e9e7!important;color:#b0524c!important}td.ok{background:#e7f0e8!important;color:#3f7a5a!important}

.rp{font-size:12.5px!important}
.rp th{background:#dce8e0!important;color:#0F172A!important;border-left:2px solid #fff!important;border-top:0!important;padding:11px 8px!important;font-size:13px!important;font-weight:500!important}
.rp thead tr:nth-child(2) th{background:#e8f0ea!important}
.rp th.g{background:#cbdcd1!important}
.rp th:first-child{background:#cbdcd1!important;color:#0F172A!important}
.rp td{padding:10px 6px!important;font-size:13.5px!important;border-bottom:1px solid #F1F5F9!important;border-left:1px solid #f4f6f7!important}
.rp tr:nth-child(even) td{background:#f7f9fa}
.rp td:first-child{background:#f1f5ef!important;color:#0F172A!important;border-left:2px solid #dbe6dc!important;font-size:13px!important}
.rp td.fr{box-shadow:inset 0 0 0 99px rgba(196,170,98,.10)}
.rv,.rv .panel{border-radius:16px}

.rp td{background:#fff!important}.rp tr:nth-child(even) td{background:#f7f9fa!important}
td.no{background:#fff!important;color:#d2b3af!important;font-size:13px!important;font-weight:400!important}
td.ok{background:#e4f0e7!important;color:#3a7a56!important;font-weight:500!important;font-size:16px!important}
td.na{background:#f1f1ec!important}
.rp td:first-child{background:#f1f5ef!important}
.hubw{background:#eef4f3!important;border:1.5px solid #E2E8F0!important;border-radius:18px!important;padding:16px!important}
.hubw h2{color:#095C44!important}.hubw .mt{color:#0F172A!important}
.hubw a{border-color:#E2E8F0!important}
.hubw a span:first-child{background:#dcebe8!important;color:#095C44!important}

aside.sticky{background:#2f4f43!important;border-left:0!important;box-shadow:-6px 0 24px rgba(30,50,42,.18)}
aside.sticky,aside.sticky *{color:#eef4f0!important}
aside.sticky .text-foreground-400,aside.sticky p{color:#cfe0d6!important}
aside.sticky nav a{font-size:14.5px!important;font-weight:500!important;background:transparent!important}
aside.sticky nav a:hover{background:rgba(255,255,255,.10)!important}
aside.sticky nav a[class*="bg-primary-50"]{background:rgba(255,255,255,.20)!important}
aside.sticky nav a span.flex{background:rgba(255,255,255,.12)!important}
aside.sticky nav a[class*="bg-primary-50"] span.flex{background:rgba(255,255,255,.26)!important}
aside.sticky a>span.bg-primary-700{background:#e9f1ec!important}aside.sticky a>span.bg-primary-700{color:#2f4f43!important}
aside.sticky .rounded-lg.border{background:rgba(255,255,255,.10)!important;border-color:rgba(255,255,255,.22)!important}
main h1{font-size:clamp(24px,5.2vw,34px)!important;font-weight:500!important;line-height:1.35!important}
main h2{font-size:17.5px!important;font-weight:500!important}
main h3{font-size:15px!important;font-weight:500!important}
.sp header h1{font-size:23px!important}.sp h3{font-size:15px!important}
.mt,.sp .mt,.rv .mt{opacity:1!important;color:#334155!important;font-size:12.5px!important}
body{background:#eef1f2!important}
.bg-primary-800{background-color:#0f5a43!important}.bg-primary-700{background-color:#146b50!important}.bg-primary-600,.bg-primary-500{background-color:#1a7a5a!important}
.border-primary-800{border-color:#0f5a43!important}
.pattern-emerald{background:linear-gradient(160deg,#0f6a4e,#0a4a37)!important}
.text-primary-700,.text-primary-800{color:#0b4a37!important}
.bg-accent-50,.bg-accent-100{background-color:#e3eeec!important}
.border-accent-300,.border-accent-200{border-color:#E2E8F0!important}
main .rounded-2xl,main .rounded-xl,main .rounded-lg{border-color:#c9d6cc!important}
main .bg-white{border-color:#c4d3c8!important}
main svg{stroke-width:2.2}
td.ok{background:#bfe8cb!important;color:#0b6b35!important}
td.no{background:#fbd9d6!important;color:#b3261e!important;font-weight:500!important}
td.na{background:#e6e6de!important}
.rp th{background:#bcd6c6!important;color:#0b3d2e!important}.rp th.g,.rp th:first-child{background:#9fc4ae!important}
.rp thead tr:nth-child(2) th{background:#d3e6da!important}
.rp td:first-child{background:#dfece3!important;color:#0b3d2e!important}
.hubw{background:#e3eeec!important;border:2px solid #E2E8F0!important}
.hubw h2{color:#095C44!important}.hubw a span:first-child{background:#c9e6e1!important;color:#095C44!important}
.mt,.sp .mt,.rv .mt{color:#1f2f27!important}
aside.sticky{background:#095C44!important}
aside.sticky,aside.sticky *{color:#ffffff!important}
aside.sticky .text-foreground-400,aside.sticky p{color:#e3f1ea!important}
aside.sticky nav a{font-size:15.5px!important;font-weight:500!important}
aside.sticky nav a[class*="bg-primary-50"]{background:#8fd3c6!important}
aside.sticky nav a[class*="bg-primary-50"],aside.sticky nav a[class*="bg-primary-50"] *{color:#1b2a22!important}
aside.sticky nav a[class*="bg-primary-50"] span.flex{background:rgba(0,0,0,.12)!important}
aside.sticky nav a span.flex{background:rgba(255,255,255,.18)!important}
html{font-size:13.5px}
main h1{font-size:clamp(22px,5vw,29px)!important}
main h2{font-size:16px!important}main h3{font-size:14px!important}
.rp td{font-size:13px!important}.rp th{font-size:12.5px!important}
@media(min-width:1024px){
html{font-size:12.5px}
main h1{font-size:22px!important}main h2{font-size:14.5px!important}main h3{font-size:13px!important}
.sp header h1{font-size:19.5px!important}.sp h3{font-size:13px!important}
.mt,.sp .mt,.rv .mt{font-size:12px!important}
aside.sticky nav a{font-size:13px!important}
.rp{font-size:12px!important}.rp td{font-size:12.5px!important}.rp th{font-size:12px!important}
td.ok{font-size:14px!important}
}
html{--z:1}.min-h-\\[100dvh\\]{min-height:calc(100dvh / var(--z))!important}aside.sticky{height:calc(100vh / var(--z))!important}
nav.fixed li{min-width:0!important;flex:1 1 0!important}
nav.fixed li a{padding-left:1px!important;padding-right:1px!important}
nav.fixed li a>span:last-child{font-size:10.5px!important;line-height:1.2!important;text-align:center!important;white-space:normal!important}
.ra .muted{opacity:1;color:#334155}
.sp .l,.sp p{opacity:1!important}
input,select,textarea{font-size:14px}
.no-scrollbar::-webkit-scrollbar{display:none}.no-scrollbar{scrollbar-width:none}
`; document.head.appendChild(st); })();
/* ---------- data shared ---------- */
async function loadActivities() { return await q('wird_activities', 'select=*&is_active=eq.true&order=order_index.asc,created_at.asc'); }
async function loadMyActs() {
  const _swP = me.stage_id ? q('stage_wird', 'select=*&stage_id=eq.' + me.stage_id + '&limit=500') : null; if (_swP) _swP.catch(() => { });
  const acts0 = await loadActivities(); window.__friHas = acts0.some(a => a.day_rule === 'fri'); const FM = !!window.__fri, fl = l => l.filter(a => FM ? a.day_rule === 'fri' : a.day_rule !== 'fri'); if (!me.stage_id) return fl(acts0);
  const sw = await _swP; if (!sw.length) return fl(acts0);
  const m = {}; sw.forEach(r => m[r.activity_id] = r); const now = new Date(), w = now.getDay(), hd = hjDay(now), out = [];
  acts0.forEach(a => {
    const r = m[a.id]; if (!r || !r.enabled) return; const rl = a.day_rule || 'daily', c = Object.assign({}, a);
    if (FM ? rl !== 'fri' : rl === 'fri') return;
    if (rl === 'fast') { const qt = r.per_week || r.per_month; if (!qt) { if (!(w === 1 || w === 4 || (hd >= 13 && hd <= 15))) return; } else { c.description = (r.note ? r.note + ' · ' : '') + (r.per_week ? 'المطلوب ' + n2a(r.per_week) + ' في الأسبوع' : '') + (r.per_month ? ' · ' + n2a(r.per_month) + ' أيام في الشهر' : ''); } }
    if (r.target_count != null) { if (a.type === 'quran') { if (r.target_count < 1) { c.quran_parts = 1; c._half = true; } else c.quran_parts = Math.round(r.target_count); } else c.target_count = r.target_count; }
    if (r.max_val != null) c.max_val = r.max_val;
    if (r.monthly_juz) c.monthly_juz = r.monthly_juz;
    out.push(c);
  });
  return out;
}
async function loadDay(uid, date) {
  const [logs, parts] = await Promise.all([q('wird_logs', `select=*&member_id=eq.${uid}&log_date=eq.${date}`), q('wird_part_logs', `select=*&member_id=eq.${uid}&log_date=eq.${date}&completed=eq.true`)]);
  return { logs, parts };
}
function actState(a, day) {
  const log = day.logs.find(l => l.activity_id === a.id);
  if (a.type === 'toggle') return { done: !!(log && log.completed), val: 0, total: 1 };
  if (a.type === 'counter' && a.max_val != null) { const v = log ? +log.counter_value : 0; return { done: v > 0 && v <= a.max_val && (a.min_val == null || v >= a.min_val), val: v, total: a.max_val, sleep: true }; }
  if (a.type === 'counter' && (a.target_count || 0) >= 100) { const v = log ? +log.counter_value : 0, t = a.target_count; return { done: v >= t, val: v, total: t, typed: true }; }
  if (a.type === 'counter') { const v = log ? log.counter_value : 0, t = a.target_count || 1; return { done: v >= t, val: v, total: t }; }
  const n = a.quran_parts || 1, got = day.parts.filter(p => p.activity_id === a.id).map(p => p.part_index); return { done: got.length >= n, val: got.length, total: n, got };
}
async function setLog(a, completed, counter) {
  return api('/rest/v1/wird_logs?on_conflict=member_id,activity_id,log_date', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { tenant_id: TENANT, member_id: me.id, activity_id: a.id, log_date: today(), completed, counter_value: counter, recorded_at: new Date().toISOString() } });
}

/* ---------- Readdy-style shell & member views ---------- */
function navItems() {
  const b = [['/', 'ri-home-4-line', 'الرئيسية'], ['/ward', 'ri-checkbox-circle-line', 'وردي'], ['/progress', 'ri-line-chart-line', 'تقدمي'], ['/seasons', 'ri-calendar-line', 'المواسم'], ['/group', 'ri-group-line', 'مجموعتي']];
  const st = isStaff() ? [['/sheikh/reports', 'ri-table-line', 'التقارير'], ['/sheikh', 'ri-tools-line', 'الإدارة والبناء']] : [];
  return b.concat(st, [['/settings', 'ri-settings-3-line', 'الإعدادات']]);
}
const navOn = (r, p) => p === '/' ? r === '/' : p === '/sheikh' ? (r.startsWith('/sheikh') && !r.startsWith('/sheikh/reports')) : p === '/settings' ? ['/settings', '/more', '/reminders', '/install'].includes(r) : (r === p || r.startsWith(p + '/') || (p === '/ward' && r === '/ward/history') || (p === '/sheikh/members' && r.startsWith('/sheikh/member/')));
const fG = new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fH = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
const fW = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' });
let lastStreak = 0, bellOpen = false;
const NOTIFS = [['ri-trophy-line', 'bg-accent-100 text-accent-800', 'أنت مؤهل للانتقال إلى المرحلة الأولى', 'استوفيت شروط المرحلة التمهيدية، وبانتظار اعتماد الشيخ.', 'قبل ساعة', 1], ['ri-calendar-line', 'bg-primary-100 text-primary-800', 'بقي ٩ أيام على انتهاء موسم الست من شوال', 'أكملت ٤ أيام من ٦، وترتيبك الرابع في المجموعة.', 'قبل ٣ ساعات', 1], ['ri-notification-3-line', 'bg-secondary-100 text-secondary-800', 'إعلان جديد من شيخك', 'مجلس التربية الأسبوعي مساء الخميس بعد العشاء.', 'أمس', 1], ['ri-time-line', 'bg-background-200 text-foreground-700', 'تذكير بورد اليوم', 'لم تُسجّل أذكار المساء بعد. الورد بانتظارك.', 'أمس', 0]];
function shell(inner, opts = {}) {
  const r = route, d = new Date(), init = esc((me.full_name || 'م').trim()[0] || 'م');
  const nl = (c) => navItems().map(([p, i, l]) => c(p, i, l, navOn(r, p)));
  const side = nl((p, i, l, on) => `<li><a class="flex cursor-pointer items-center gap-3 rounded-md px-3 py-2.5 text-sm transition-colors duration-smooth ${on ? 'bg-primary-50 font-medium text-primary-800' : 'text-foreground-700 hover:bg-background-100 hover:text-foreground-900'}" href="#${p}"><span class="flex h-8 w-8 items-center justify-center rounded-md ${on ? 'bg-primary-100 text-primary-700' : 'bg-background-100 text-foreground-500'}"><i class="${i} text-base"></i></span><span class="whitespace-nowrap">${l}</span>${on ? '<span class="mr-auto h-1.5 w-1.5 rounded-full bg-accent-500"></span>' : ''}</a></li>`).join('');
  const bot = nl((p, i, l, on) => `<li class="min-w-[68px] flex-1 shrink-0"><a class="group flex cursor-pointer flex-col items-center gap-0.5 rounded-md px-1 py-1.5 transition-colors duration-smooth ${on ? 'text-primary-700' : 'text-foreground-500 hover:text-primary-600'}" href="#${p}"><span class="flex h-8 w-8 items-center justify-center rounded-md transition-colors duration-smooth ${on ? 'bg-primary-100' : 'bg-transparent group-hover:bg-background-200'}"><i class="${i} text-[17px] leading-none"></i></span><span class="whitespace-nowrap text-[11px] font-semibold leading-tight">${l}</span></a></li>`).join('');
  const notes = NOTIFS.map(([ic, cl, t, s, w, u]) => `<li class="flex gap-3 px-4 py-3 transition-colors duration-smooth hover:bg-background-100"><span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${cl}"><i class="${ic} text-sm"></i></span><div class="min-w-0 flex-1"><div class="flex items-start justify-between gap-2"><p class="text-[13px] font-medium leading-snug text-foreground-900">${t}</p>${u ? '<span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary-500"></span>' : ''}</div><p class="mt-0.5 text-[11px] leading-relaxed text-foreground-600">${s}</p><p class="mt-1 text-[10px] text-foreground-400">${w}</p></div></li>`).join('');
  const sub = (me.group_name || 'بدون حلقة');
  return `<div class="min-h-[100dvh] w-full overflow-x-clip bg-background-100"><div class="mx-auto flex w-full max-w-[1600px]">
<aside class="sticky top-0 hidden h-screen w-[272px] shrink-0 flex-col border-l border-background-200 bg-background-50 lg:flex"><div class="px-5 pb-5 pt-6"><a class="flex cursor-pointer items-center gap-3" href="#/"><span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-primary-700 font-heading text-[15px] font-semibold text-accent-200">م</span><span class="min-w-0"><span class="block font-heading text-[15px] font-semibold text-foreground-950">مُتَرَبِّي</span><span class="block truncate text-[11px] text-foreground-500">منصة التربية والورد اليومي</span></span></a></div>
<nav class="flex-1 overflow-y-auto px-3 no-scrollbar"><p class="px-3 pb-2 text-[11px] font-medium tracking-wide text-foreground-400">القائمة الرئيسية</p><ul class="space-y-1">${side}</ul></nav>
<div class="space-y-3 px-4 pb-5">${lastStreak > 0 ? `<div class="rounded-lg border border-accent-200/80 bg-accent-50 p-3.5"><div class="flex items-center gap-2 text-accent-800"><span class="flex h-6 w-6 items-center justify-center"><i class="ri-fire-line text-base"></i></span><p class="text-xs font-semibold">${lastStreak} يومًا متتاليًا</p></div><p class="mt-1.5 text-[11px] leading-relaxed text-accent-900/80">استمر على وردك اليومي، فالقليل الدائم خير من الكثير المنقطع.</p></div>` : ''}
<a class="flex cursor-pointer items-center gap-3 rounded-lg border border-background-200 bg-background-50 p-3 transition-colors duration-smooth hover:bg-background-100" href="#/more"><span class="flex h-9 w-9 items-center justify-center rounded-full bg-primary-100 font-heading text-sm font-semibold text-primary-800">${init}</span><span class="min-w-0 flex-1"><span class="block truncate text-[13px] font-medium text-foreground-900">${esc(me.full_name)}</span><span class="block truncate text-[11px] text-foreground-500">${esc(sub)}</span></span><span class="flex h-6 w-6 items-center justify-center text-foreground-400"><i class="ri-arrow-left-s-line text-base"></i></span></a></div></aside>
<div class="flex min-h-[100dvh] w-full min-w-0 flex-1 flex-col"><header class="sticky top-0 z-30 border-b border-background-200 bg-background-100/90 backdrop-blur-md"><div class="mx-auto flex w-full max-w-[1180px] items-center justify-between gap-3 px-4 py-3 md:px-8"><div class="flex min-w-0 items-center gap-2.5"><a class="flex cursor-pointer items-center gap-2 lg:hidden" href="#/"><span class="flex h-8 w-8 items-center justify-center rounded-md bg-primary-700 font-heading text-[11px] font-semibold text-accent-200">م</span><span class="font-heading text-[13px] font-semibold text-foreground-950">مُتَرَبِّي</span></a><div class="hidden min-w-0 lg:block"><p class="font-heading text-[13px] font-semibold text-foreground-900">${fW.format(d)} · ${fH.format(d)}</p><p class="text-[11px] text-foreground-500">${fG.format(d)}</p></div></div>
<div class="flex items-center gap-2">${roleBadge()}
<div class="relative"><button type="button" id="bellb" class="relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-md border border-background-200 bg-background-50 text-foreground-700 transition-colors duration-smooth hover:bg-background-200" aria-label="الإشعارات"><i class="ri-notification-3-line text-base"></i><span class="absolute -top-1 -left-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[9px] font-semibold text-accent-950">3</span></button>
<div id="bellp" style="display:none"><div id="bello" class="fixed inset-0 z-40"></div><div class="fixed inset-x-3 top-[68px] z-50 overflow-hidden rounded-lg border border-background-200 bg-background-50 md:absolute md:inset-x-auto md:left-0 md:top-full md:mt-2 md:w-[370px]"><div class="flex items-center justify-between border-b border-background-200 px-4 py-3"><div><p class="font-heading text-sm font-semibold text-foreground-950">الإشعارات</p><p class="text-[11px] text-foreground-500">آخر التحديثات على وردك ومرحلتك</p></div><button type="button" id="bellc" class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-foreground-500 hover:bg-background-100" aria-label="إغلاق الإشعارات"><i class="ri-close-line text-base"></i></button></div><ul class="max-h-[60vh] divide-y divide-background-200 overflow-y-auto no-scrollbar">${notes}</ul><div class="border-t border-background-200 bg-background-100 px-4 py-2.5 text-center"><p class="text-[11px] text-foreground-500">عيّنة توضيحية: الإشعارات الحقيقية تأتي مع تفعيل التذكيرات</p></div></div></div></div>
<a class="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-primary-100 font-heading text-[13px] font-semibold text-primary-800 transition-colors duration-smooth hover:bg-primary-200" aria-label="حسابي" href="#/more">${init}</a></div></div></header>
<main class="mx-auto w-full max-w-[1180px] flex-1 px-4 pb-28 pt-5 md:px-8 md:pt-7 lg:pb-14">${inner}</main></div></div>
<nav class="fixed inset-x-0 bottom-0 z-40 border-t border-background-200 bg-background-50/95 backdrop-blur-md lg:hidden"><ul class="no-scrollbar mx-auto flex max-w-full items-stretch overflow-x-auto px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] pt-1.5">${bot}</ul></nav>`;
}
function draw(inner) {
  $app.innerHTML = shell(inner); window.scrollTo(0, 0);
  try { const a = $app.querySelector('nav.fixed li a.text-primary-700'); if (a) a.scrollIntoView({ inline: 'center', block: 'nearest' }); } catch (e) { }
  bellOpen = false;
}
function addBack() {
  const r = (location.hash.replace(/^#/, '') || '/').split('?')[0], m = document.querySelector('main'); if (!m || document.getElementById('bk')) return;
  const inner = ['/more', '/reminders', '/install', '/ward/history'].includes(r) || (r.startsWith('/sheikh/') && r !== '/sheikh/reports') || (r === '/sheikh/reports');
  if (!inner) return;
  const up = r === '/more' || r === '/reminders' || r === '/install' ? '/settings' : r === '/ward/history' ? '/ward' : r.startsWith('/sheikh/member/') ? '/sheikh/members' : '/sheikh';
  const b = document.createElement('button'); b.id = 'bk'; b.type = 'button'; b.innerHTML = '<i class="ri-arrow-right-line" style="font-size:19.5px"></i><span>رجوع</span>';
  b.style.cssText = 'display:inline-flex;align-items:center;gap:6px;margin:0 0 10px;padding:9px 16px;border:1.5px solid #cddfd3;background:#fff;color:#0F172A;border-radius:999px;font:inherit;font-size:14px;font-weight:500;cursor:pointer';
  b.onclick = () => { go(up); render(); };
  m.insertBefore(b, m.firstChild);
}
new MutationObserver(() => addBack()).observe(document.getElementById('app') || document.body, { childList: true, subtree: false });
document.addEventListener('click', e => {
  const p = document.getElementById('bellp'); if (!p) return;
  const hit = id => e.target.closest && e.target.closest('#' + id);
  if (hit('bellb')) { bellOpen = !bellOpen; p.style.display = bellOpen ? 'block' : 'none'; }
  else if ((hit('bello') || hit('bellc')) && bellOpen) { bellOpen = false; p.style.display = 'none'; }
});
const wrapS = inner => `<div class="space-y-4 md:space-y-5">${inner}</div>`;
const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
const UNIT = a => a.target_unit || 'مرة';
const stepOf = a => /ركع/.test(a.target_unit || '') || /رواتب|ركعة|الضحى|القيام/.test(a.title || '') ? 2 : 1;
function iconFor(a) { const t = a.title || ''; if (/قرآن/.test(t) || a.type === 'quran') return 'ri-book-open-line'; if (/صباح|مساء/.test(t)) return 'ri-sun-line'; if (/استغفار/.test(t)) return 'ri-heart-3-line'; if (/النبي/.test(t)) return 'ri-heart-line'; if (/صلوات|فرائض|جماعة/.test(t) || a.category === 'obligations') return 'ri-star-line'; if (a.category === 'worship') return 'ri-moon-line'; return 'ri-heart-line'; }
const CAT_SUB = { obligations: 'أساس الورد اليومي', quran: 'وردك اليومي من الكتاب', dhikr: 'حصن اليوم', worship: 'صلة يومك بالله' };
const CAT_ORDER = ['obligations', 'quran', 'dhikr', 'worship'];
function meta(a) { if (a.type === 'counter' && a.max_val != null) return `حتى ${n2a(a.max_val)} ساعات`; if (a.type === 'counter') return `الهدف ${n2a(a.target_count || 1)} ${esc(UNIT(a))}`; if (a.type === 'quran') return `الهدف ${n2a(a.quran_parts || 1)} ${a.quran_unit === 'pages' ? 'صفحات' : 'أجزاء'}`; return 'إتمام مرة واحدة'; }
async function loadMeCtx() {
  if (me.group_name === undefined) { me.group_name = ''; try { if (me.group_id) { const g = await q('tarbiyah_groups', 'select=name,sheikh_name&id=eq.' + me.group_id); me.group_name = g[0] ? g[0].name : ''; me.sheikh_name = g[0] ? g[0].sheikh_name : ''; } } catch (e) { } }
}
async function stats(acts) {
  const from = new Date(); from.setDate(from.getDate() - 60);
  const logs = await q('wird_logs', `select=log_date,completed,activity_id&member_id=eq.${me.id}&completed=eq.true&log_date=gte.${ymd(from)}&limit=2000`);
  const per = {}; logs.forEach(l => per[l.log_date] = (per[l.log_date] || 0) + 1);
  const tot = acts.length; let streak = 0; const d = new Date(); if (!(tot && per[ymd(d)] >= tot)) d.setDate(d.getDate() - 1);
  while (tot && per[ymd(d)] >= tot) { streak++; d.setDate(d.getDate() - 1); }
  let week = 0; for (let i = 0; i < 7; i++) { const x = new Date(); x.setDate(x.getDate() - i); week += tot ? Math.min(1, (per[ymd(x)] || 0) / tot) : 0; }
  let qual = 0; for (let i = 0; i < 30; i++) { const x = new Date(); x.setDate(x.getDate() - i); if (tot && (per[ymd(x)] || 0) / tot >= .8) qual++; }
  lastStreak = streak; return { per, streak, week: Math.round(week / 7 * 100), qual };
}
function sample(t) { return `<span class="inline-flex items-center rounded-full border border-accent-300 bg-accent-100 px-1.5 py-0.5 text-[9px] font-medium text-accent-900">${t || 'عيّنة'}</span>`; }

async function activeCount() { try { const r = await q('profiles', 'select=id&status=eq.active&limit=2000'); return r.length; } catch (e) { return 0; } }
const fGD = new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' });
const fHD = new Intl.DateTimeFormat('ar-SA-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' });
const fDN = new Intl.DateTimeFormat('ar-EG', { weekday: 'long' });
function dateCard() { const d = new Date(); return `<section class="rounded-lg border border-primary-200 bg-background-50 p-4 md:p-5" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap"><div><p style="margin:0;font-size:28px;font-weight:500;color:#0F172A;line-height:1.2">${fDN.format(d)}</p><p style="margin:4px 0 0;font-size:19.5px;font-weight:500;color:#0B7A5A">${fHD.format(d).replace(/\u200f?\s?هـ?$/, '')} هـ</p></div><div style="text-align:left"><p style="margin:0;font-size:12px;color:#334155;font-weight:500">التاريخ الميلادي</p><p style="margin:2px 0 0;font-size:17.5px;font-weight:500;color:#0F172A">${fGD.format(d)}</p></div></section>`; }
async function viewHome() {
  await loadMeCtx();
  const [acts, day] = await Promise.all([loadMyActs(), loadDay(me.id, today())]);
  const [st, active] = await Promise.all([stats(acts), activeCount()]);
  const states = acts.map(a => [a, actState(a, day)]), total = acts.length, done = states.filter(s => s[1].done).length, left = states.filter(s => !s[1].done), P = pct(done, total);
  const nm = (me.full_name || '').trim().split(/\s+/).slice(0, 2).join(' ');
  const card = (t, v, ic) => `<div class="rounded-lg border border-background-300 bg-background-50 p-4" style="text-align:center"><i class="${ic}" style="font-size:21px;color:#0B7A5A"></i><p class="num" style="margin:6px 0 0;font-size:26.5px;font-weight:500;color:#0F172A;line-height:1.1">${v}</p><p style="margin:4px 0 0;font-size:12.5px;font-weight:500;color:#334155">${t}</p></div>`;
  draw(wrapS(whiteBanner() + dateCard() + `
<section class="overflow-hidden rounded-lg border border-primary-800 bg-primary-800"><div class="pattern-emerald"><div class="flex flex-col gap-5 p-5 md:flex-row md:items-center md:justify-between md:p-7"><div class="min-w-0"><p style="margin:0;font-size:15px;font-weight:500;color:#D3EFE2">السلام عليكم ورحمة الله وبركاته</p><h1 style="margin:4px 0 0;color:#fff">${esc(nm)}</h1>
<p style="margin:10px 0 0;font-size:15px;line-height:1.7;color:#ecfdf3;max-width:460px">${total ? (left.length ? `المطلوب منك اليوم: ${n2a(left.length)} من ${n2a(total)} أوراد. اضغط الزر وسجّل ما أتممته.` : 'ما شاء الله، أتممت ورد اليوم كله. ثبّتك الله.') : 'لا توجد أوراد لمرحلتك بعد.'}</p>
<a href="#/ward" style="margin-top:16px;display:flex;align-items:center;justify-content:center;gap:8px;background:#fff;color:#0F172A;border-radius:14px;padding:14px 22px;font-size:16.5px;font-weight:500;text-decoration:none;max-width:360px"><i class="ri-checkbox-circle-line" style="font-size:19.5px"></i>سجّل ورد اليوم</a></div>
<div class="shrink-0" style="align-self:center"><div class="relative rounded-full" role="img" aria-label="${n2a(done)} من ${n2a(total)}" style="width:150px;height:150px;background:conic-gradient(#fff ${P}%, rgba(255,255,255,.22) ${P}% 100%)"><div class="absolute flex flex-col items-center justify-center rounded-full bg-primary-800" style="inset:10px"><span class="num" style="font-size:30px;font-weight:500;color:#fff;line-height:1">${n2a(done)}<span style="font-size:16.5px;color:#D3EFE2">/${n2a(total)}</span></span><span style="margin-top:4px;font-size:12.5px;color:#D3EFE2;font-weight:500">تم اليوم</span></div></div></div></div></div></section>
<div class="grid grid-cols-3 gap-3">${card('أيام متتالية', n2a(st.streak), 'ri-fire-line')}${card('أوراد اليوم', n2a(done) + '/' + n2a(total), 'ri-checkbox-circle-line')}${card('عدد النشطين', n2a(active), 'ri-group-line')}</div>
${left.length ? `<section class="rounded-lg border border-background-300 bg-background-50 p-4 md:p-5"><h2 style="margin:0 0 10px;color:#0F172A">المتبقي من وردك</h2><ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${left.slice(0, 6).map(([a]) => `<li><a href="#/ward" style="display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid #E2E8F0;border-radius:12px;text-decoration:none;color:#0F172A;font-size:14px;font-weight:500"><span style="width:20px;height:20px;border-radius:50%;border:2px solid #B7E1CE;flex:none"></span><span style="flex:1">${esc(a.title)}</span><i class="ri-arrow-left-s-line" style="color:#0B7A5A"></i></a></li>`).join('')}</ul>${left.length > 6 ? `<p style="margin:10px 0 0;font-size:12.5px;color:#334155">و${n2a(left.length - 6)} أوراد أخرى في صفحة وردي.</p>` : ''}</section>` : ''}`));
}

/* ward */
let syncT;
function setSync(s) {
  const el = document.getElementById('sync'); if (!el) return; clearTimeout(syncT);
  const M = { idle: ['ri-save-3-line', 'يُحفظ تلقائيًا', 'border-primary-200 bg-primary-50 text-primary-800'], saving: ['ri-loader-4-line animate-spin', 'جارٍ الحفظ…', 'border-accent-200 bg-accent-50 text-accent-900'], ok: ['ri-check-line', 'تم الحفظ', 'border-primary-300 bg-primary-100 text-primary-800'], err: ['ri-error-warning-line', 'تعذّر الحفظ', 'border-background-300 bg-secondary-100 text-secondary-900'] }[s];
  el.className = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2.5 py-1 text-[10px] ' + M[2]; el.innerHTML = `<i class="${M[0]} text-[11px]"></i>${M[1]}`;
  if (s === 'ok') syncT = setTimeout(() => setSync('idle'), 2000);
}
function juzBlock(a) {
  if (!a.monthly_juz) return ''; const l = ctx.day.logs.find(x => x.activity_id === a.id), td = l && l.qiyam_juz ? +l.qiyam_juz : 0, tot = ctx.juzOther + td, P = Math.min(100, pct(tot, a.monthly_juz));
  return `<div class="mt-2.5 rounded-md border border-accent-200 bg-accent-50 p-2.5"><div class="flex items-center justify-between gap-3"><label for="jz" class="text-[11.5px] text-foreground-800">كم جزءًا قرأت في قيامك اليوم؟</label><input id="jz" data-j="${a.id}" type="number" inputmode="decimal" min="0" max="30" step="0.5" value="${td || ''}" placeholder="٠" style="width:78px;height:36px;text-align:center;border:1px solid #cfd9cc;border-radius:8px;font:inherit;font-size:13px;background:#fff"></div><p class="mt-2 text-[11px] text-foreground-700">ختمة القيام هذا الشهر: <b class="num">${n2a(tot)}</b> من ${n2a(a.monthly_juz)} جزءًا${tot >= a.monthly_juz ? ' · ما شاء الله، تمّت الختمة' : ''}</p><div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-background-200"><div class="h-full rounded-full bg-accent-500" style="width:${P}%"></div></div></div>`;
}
function whiteBanner() {
  const q0 = new URLSearchParams(location.search).get('hj'), hd = q0 ? +q0 : hjDay(new Date()); let t = '', s = '';
  if (hd === 11 || hd === 12) { t = 'الأيام البيض تبدأ ' + (hd === 12 ? 'غدًا' : 'بعد غدٍ'); s = 'الثالث عشر والرابع عشر والخامس عشر من الشهر الهجري. نوِ الصيام من الآن.'; }
  else if (hd >= 13 && hd <= 15) { t = 'اليوم من الأيام البيض (' + n2a(hd) + ' هجري)'; s = 'صيام ثلاثة أيام من كل شهر سنّة مؤكدة. سجّل صيامك في ورد اليوم.'; }
  else return '';
  return `<div class="animate-rise flex items-start gap-3 rounded-lg border border-accent-300 bg-accent-50 p-3.5" role="status"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent-100 text-accent-800"><i class="ri-moon-line text-base"></i></span><div><p class="text-[13px] font-semibold text-accent-900">${t}</p><p class="mt-0.5 text-[11px] leading-relaxed text-accent-900/80">${s}</p></div></div>`;
}
function wardArticle(a) {
  const st = actState(a, ctx.day), done = st.done, ic = iconFor(a);
  const badge = { toggle: 'إتمام بسيط', counter: 'عدّاد', quran: 'ورد قرآن' }[a.type];
  const head = `<div class="flex items-start gap-3"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${done ? 'bg-primary-100 text-primary-700' : 'bg-background-100 text-foreground-500'}"><i class="${ic} text-base"></i></span><div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-1"><h3 class="text-[13px] font-medium leading-snug ${done ? 'text-foreground-600' : 'text-foreground-950'}">${esc(a.title)}</h3><span class="rounded-full border border-background-300 bg-background-100 px-2 py-0.5 text-[10px] text-foreground-500">${badge}</span>${done ? '<span class="inline-flex items-center gap-0.5 rounded-full bg-primary-100 px-2 py-0.5 text-[10px] text-primary-800"><i class="ri-check-double-line text-[11px]"></i>مكتمل</span>' : ''}</div>${a.description ? `<p class="mt-1 text-[11px] leading-relaxed text-foreground-500">${esc(a.description)}</p>` : ''}<p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] text-foreground-500"><span class="num">${meta(a)}</span></p></div>`;
  const wrap = body => `<article class="rounded-lg border p-3.5 transition-colors duration-smooth ${done ? 'border-primary-200 bg-primary-50' : 'border-background-200 bg-background-50'}">${body}</article>`;
  if (a.type === 'toggle') return wrap(head + `<button type="button" data-a="${a.id}" data-k="t" aria-pressed="${done}" aria-label="${done ? 'إلغاء تسجيل ' : 'تسجيل '}${esc(a.title)}" style="width:46px;height:46px;border-radius:50%;flex:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border:2.5px solid ${done ? '#0B7A5A' : '#9bb8a5'};background:${done ? '#0B7A5A' : '#fff'};color:#fff;font-size:21px;line-height:1"><i class="ri-check-line" style="opacity:${done ? 1 : 0}"></i></button></div>`);
  if (st.typed) return wrap(head + `</div><div class="mt-3 flex items-center justify-between gap-3 rounded-md border border-background-200 bg-background-100/70 p-2.5"><label for="nv${a.id.slice(0, 4)}" class="text-[13px] font-semibold text-foreground-900">اكتب العدد الذي ذكرته <span style="font-weight:500">(الهدف ${n2a(st.total)})</span></label><input id="nv${a.id.slice(0, 4)}" data-nv="${a.id}" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${st.val || ''}" placeholder="٠" style="width:110px;height:44px;text-align:center;border:1.5px solid #B7E1CE;border-radius:10px;font:inherit;font-size:17.5px;font-weight:500;background:#fff"></div>`);
  if (st.sleep) return wrap(head + `</div><div class="mt-3 flex items-center justify-between gap-3 rounded-md border border-background-200 bg-background-100/70 p-2.5"><label for="sl" class="text-[11.5px] text-foreground-700">كم ساعة نمت؟ <span class="text-foreground-400">(الحد الأقصى ${n2a(st.total)})</span></label><input id="sl" data-h="${a.id}" type="number" inputmode="decimal" min="0" max="24" step="0.5" value="${st.val || ''}" placeholder="٠" style="width:84px;height:38px;text-align:center;border:1px solid #cfd9cc;border-radius:8px;font:inherit;font-size:13px;background:#fff"></div>`);
  if (a.type === 'counter') { const stp = stepOf(a); return wrap(head + `</div><div class="mt-3 rounded-md border border-background-200 bg-background-100/70 p-2.5"><div style="display:flex;align-items:center;gap:12px"><button type="button" data-a="${a.id}" data-k="p" aria-label="تسجيل ${esc(a.title)}" style="width:64px;height:64px;border-radius:50%;flex:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border:3px solid ${done ? '#0B7A5A' : '#B7E1CE'};background:${done ? '#0B7A5A' : '#fff'};color:${done ? '#fff' : '#0F172A'};font:inherit;font-size:21px;font-weight:500">${n2a(st.val)}</button><div style="flex:1;min-width:0"><p style="margin:0;font-size:14px;font-weight:500;color:#0F172A">${n2a(st.val)} من ${n2a(st.total)} ${esc(UNIT(a))}</p><p style="margin:2px 0 0;font-size:12.5px;color:#334155">اضغط الدائرة لتسجيل ${n2a(stp)} ${esc(UNIT(a))}</p></div><button type="button" data-a="${a.id}" data-k="m" ${st.val <= 0 ? 'disabled' : ''} aria-label="تراجع" style="border:1px solid #CBD5E1;background:#fff;color:#095C44;border-radius:12px;padding:8px 10px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer;opacity:${st.val <= 0 ? .4 : 1}"><i class="ri-arrow-go-back-line"></i> تراجع</button></div><div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-background-200"><div class="h-full rounded-full bg-primary-500" style="width:${Math.min(100, pct(st.val, st.total))}%"></div></div></div></div>`); }
  const lbl = a._half ? 'نصف جزء' : a.quran_unit === 'pages' ? 'الصفحة' : 'الجزء';
  return wrap(head + `</div><div class="mt-3"><p class="num text-[10.5px] text-foreground-500">سجّلت ${n2a(st.val)} من ${n2a(st.total)}</p>${ctx.qr ? (a === ctx.acts.find(x => x.type === 'quran') ? '' : '') : `<div class="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">${Array.from({ length: st.total }, (_, i) => { const on = st.got.includes(i); return `<button type="button" data-a="${a.id}" data-k="q" data-i="${i}" aria-pressed="${on}" class="flex cursor-pointer items-center justify-between gap-1.5 rounded-md border px-2.5 py-2 text-[11px] transition-colors duration-smooth ${on ? 'border-primary-300 bg-primary-100 text-primary-800' : 'border-background-300 bg-background-50 text-foreground-600 hover:border-primary-300 hover:bg-background-100'}"><span class="whitespace-nowrap">${a._half ? lbl : lbl + ' ' + n2a(i + 1)}</span><span class="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${on ? 'border-primary-600 bg-primary-600 text-background-50' : 'border-background-300 text-transparent'}"><i class="ri-check-line text-[10px]"></i></span></button>`; }).join('')}</div>`}<div class="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-background-200"><div class="h-full rounded-full bg-primary-500 transition-all duration-smooth" style="width:${pct(st.val, st.total)}%"></div></div></div>${ctx.qr && a === ctx.acts.find(x => x.type === 'quran') ? '<div id="qp" class="mt-3"></div>' : ''}`);
}
function wardPicker() {
  if (!isStaff() || !ctx.pm) return '';
  return `<div class="rounded-lg border border-accent-300 bg-accent-50 p-3" style="display:grid;gap:6px"><label for="wp" style="font-size:13px;font-weight:500;color:#1f3d38">اختر العضو لعرض وِرده:</label><select id="wp" style="height:46px;border:1.5px solid #E2E8F0;border-radius:12px;background:#fff;font:inherit;font-size:15px;font-weight:500;padding:0 10px;color:#0F172A"><option value="">أنا (حسابي)</option>${ctx.pm.map(m => `<option value="${m.id}" ${window.__wardFor === m.id ? 'selected' : ''}>${esc(m.full_name)}</option>`).join('')}</select></div>`;
}
function bindPicker() { const e = document.getElementById('wp'); if (e) e.onchange = () => { window.__wardFor = e.value || null; render(); }; }
async function loadPicker() { ctx.pm = null; if (isStaff()) { try { ctx.pm = (await q('profiles', 'select=id,full_name,role&status=eq.active&order=full_name')).filter(m => m.id !== me.id); } catch (e) { } } }
async function viewWardOf(uid) {
  const [pr] = await q('profiles', 'select=id,full_name,stage_id&id=eq.' + uid);
  if (!pr) { window.__wardFor = null; return viewWard(); }
  const real = me; me = Object.assign({}, real, { stage_id: pr.stage_id }); let acts; try { acts = await loadMyActs(); } finally { me = real; }
  const [day, reads] = await Promise.all([loadDay(uid, today()), q('quran_reads', `select=*&member_id=eq.${uid}&read_date=eq.${today()}&order=created_at.asc`)]);
  const sts = acts.map(a => [a, actState(a, day)]), dn = sts.filter(x => x[1].done).length;
  const row = ([a, st]) => `<li style="display:flex;align-items:center;gap:10px;padding:11px 12px;border:1px solid ${st.done ? '#B7E1CE' : '#E2E8F0'};background:${st.done ? '#EAF6F0' : '#fff'};border-radius:12px;font-size:14px;font-weight:500;color:#0F172A"><span style="flex:1">${esc(a.title)}</span><span style="font-weight:500;color:${st.done ? '#0B7A5A' : '#b0524c'}">${st.done ? '✓' : '–'}${st.val > 0 && !st.done ? ' ' + n2a(st.val) + '/' + n2a(st.total) : (st.typed || st.sleep) && st.val ? ' ' + n2a(st.val) : ''}</span></li>`;
  draw(wrapS(wardPicker() + `<div style="display:grid;gap:12px;margin-top:12px"><div><h1 style="margin:0;color:#0F172A">ورد ${esc(pr.full_name)}</h1><p style="margin:4px 0 0;font-size:14px;color:#334155">عرض فقط لليوم: ${n2a(dn)} من ${n2a(acts.length)} أوراد.</p></div><ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${sts.map(row).join('') || '<li style="font-size:14px">لا توجد أوراد لمرحلته.</li>'}</ul>
<section class="rounded-lg border border-background-300 bg-background-50 p-4"><h2 style="margin:0 0 8px;color:#0F172A">قراءة القرآن اليوم</h2>${reads.length ? `<ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${reads.map(r => `<li style="padding:9px 12px;border:1px solid #E2E8F0;border-radius:12px;font-size:14px;font-weight:500;color:#0F172A;background:#fff">${esc(SURAH[r.surah - 1][0])} · من ${n2a(r.from_ayah)} إلى ${n2a(r.to_ayah)} · ${qPages(r)}</li>`).join('')}</ul>` : '<p style="margin:0;font-size:13px;color:#334155">لم يسجّل قراءة اليوم.</p>'}</section></div>`));
  bindPicker();
}
async function viewWard() {
  await loadPicker();
  if (isStaff() && window.__wardFor && ctx.pm && ctx.pm.some(m => m.id === window.__wardFor)) return await viewWardOf(window.__wardFor);
  window.__wardFor = null;
  const [acts, day] = await Promise.all([loadMyActs(), loadDay(me.id, today())]);
  ctx.acts = acts; ctx.day = day; ctx.juzOther = 0; ctx.wardFast = false; ctx.qr = null; if (acts.some(a => a.type === 'quran')) { try { await qpLoad(); } catch (e) { } }
  if (acts.some(a => a.monthly_juz)) { try { const t0 = new Date(); t0.setDate(t0.getDate() - (hjDay(t0) - 1)); const rows = await q('wird_logs', `select=log_date,qiyam_juz&member_id=eq.${me.id}&log_date=gte.${ymd(t0)}&log_date=lt.${today()}&qiyam_juz=gt.0`); ctx.juzOther = rows.reduce((a, r) => a + (+r.qiyam_juz || 0), 0); } catch (e) { } }
  const paint = () => {
    const sts = acts.map(a => actState(a, ctx.day)), done = sts.filter(s => s.done).length, partial = sts.filter(s => !s.done && s.val > 0).length, total = acts.length, P = pct(done, total), rem = total - done, d = new Date();
    const sec = CAT_ORDER.map(c => { const l = acts.filter(a => a.category === c); if (!l.length) return ''; const dn = l.filter(a => actState(a, ctx.day).done).length; return `<section class="animate-fade"><div class="mb-2 flex items-end justify-between gap-2 px-1"><div><h2 class="font-heading text-[13.5px] font-semibold text-foreground-950">${CATS[c]}</h2><p class="text-[10.5px] text-foreground-400">${CAT_SUB[c]}</p></div><p class="num shrink-0 text-[11px] text-foreground-500">${n2a(dn)}/${n2a(l.length)}</p></div><div class="space-y-2">${l.map(wardArticle).join('')}</div></section>`; }).join('');
    const y = window.scrollY;
    const HTML = (wardPicker() + whiteBanner() + `<div class="animate-rise rounded-lg border border-background-200 bg-background-50"><div class="flex items-center justify-between gap-2 border-b border-background-200 px-3 py-2.5"><div class="flex items-center gap-1.5 text-[11.5px] text-foreground-500"><i class="ri-calendar-event-line text-[13px]"></i>${fG.format(d)}</div><div class="flex items-center gap-1.5"><a class="inline-flex cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-background-300 bg-background-50 px-2.5 py-1 text-[10px] text-foreground-700 transition-colors duration-smooth hover:bg-background-200" href="#/ward/history"><i class="ri-calendar-2-line text-[11px]"></i>سجل الشهر</a><span id="sync"></span></div></div>
<div class="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between md:p-5"><div class="flex items-center gap-4"><div class="relative shrink-0 rounded-full" role="img" aria-label="نسبة الإنجاز ${P} بالمئة" style="width:92px;height:92px;background:conic-gradient(oklch(var(--primary-500)) ${P}%, oklch(var(--background-200)) ${P}% 100%)"><div class="absolute flex flex-col items-center justify-center rounded-full bg-background-50" style="inset:7px"><span class="num text-[19px] font-semibold leading-none text-foreground-950">${n2a(done)}<span class="text-[12px] text-foreground-400">/${n2a(total)}</span></span><span class="mt-1 text-[9px] text-foreground-400">مكتمل</span></div></div><div><p class="text-[11.5px] text-foreground-500">${esc(me.full_name)}</p><h1 class="mt-0.5 font-heading text-lg font-semibold text-foreground-950">ورد اليوم</h1><p class="mt-1 text-[11.5px] text-foreground-500">بقي ${n2a(rem)} أوراد</p><p class="mt-0.5 text-[10.5px] text-foreground-400">${fH.format(d)}</p></div></div>
<div class="grid w-full grid-cols-3 gap-2 sm:w-auto sm:min-w-[260px]"><div class="rounded-md border border-primary-200 bg-primary-50 px-2 py-2 text-center"><p class="num text-[15px] font-semibold leading-none text-primary-800">${n2a(done)}</p><p class="mt-1 text-[9.5px] text-primary-700">مكتمل</p></div><div class="rounded-md border border-secondary-200 bg-secondary-50 px-2 py-2 text-center"><p class="num text-[15px] font-semibold leading-none text-secondary-900">${n2a(partial)}</p><p class="mt-1 text-[9.5px] text-secondary-800">قيد الإنجاز</p></div><div class="rounded-md border border-background-300 bg-background-100 px-2 py-2 text-center"><p class="num text-[15px] font-semibold leading-none text-foreground-800">${n2a(total - done - partial)}</p><p class="mt-1 text-[9.5px] text-foreground-500">لم يبدأ</p></div></div></div>
<div class="border-t border-background-200 bg-background-100 px-4 py-2.5"><p class="flex items-start gap-1.5 text-[10.5px] leading-relaxed text-foreground-500"><i class="ri-lock-line mt-0.5 text-[12px]"></i>القالب معتمد من شيخك ولا يمكن تعديله. الورد غير المسجل يبقى غير مسجل ولا يُحتسب تلقائيًا، وسجل اليوم يُغلق بعد منتصف الليل.</p></div></div>
${sec || '<div class="rounded-lg border border-background-200 bg-background-50 p-6 text-center text-[12px] text-foreground-500">لا توجد أوراد بعد. سيضيفها الشيخ.</div>'}`);
    const wr = document.getElementById('wr'); if (ctx.wardFast && wr) { wr.innerHTML = HTML; wr.querySelectorAll('[class*=animate-]').forEach(e => e.classList.remove('animate-rise', 'animate-fade')); } else { draw(wrapS('<div id="wr" class="space-y-4 md:space-y-5">' + HTML + '</div>')); window.scrollTo(0, y); }
    ctx.wardFast = true; setSync(ctx.syncState || 'idle'); bindWard(paint);
  };
  paint();
}
function bindWard(paint) {
  ctx.wardPaint = paint; qpPaint(); bindPicker();
  $app.querySelectorAll('[data-nv]').forEach(el => el.onchange = async () => {
    const a = ctx.acts.find(x => x.id === el.dataset.nv), day = ctx.day, prev = JSON.stringify(day); let v = Math.round(parseFloat(el.value)); if (!(v >= 0)) v = 0; v = Math.min(100000, v);
    const c = v >= (a.target_count || 1), l = day.logs.find(l => l.activity_id === a.id); if (l) { l.completed = c; l.counter_value = v; } else day.logs.push({ activity_id: a.id, completed: c, counter_value: v });
    try { paint(); setSync('saving'); await setLog(a, c, v); setSync('ok'); } catch (e) { ctx.day = JSON.parse(prev); paint(); toast('تعذّر الحفظ: ' + errAr(e)); }
  });
  $app.querySelectorAll('[data-j]').forEach(el => el.onchange = async () => {
    const a = ctx.acts.find(x => x.id === el.dataset.j), day = ctx.day, prev = JSON.stringify(day); let v = parseFloat(el.value); if (!(v >= 0)) v = 0; v = Math.min(30, Math.round(v * 2) / 2);
    let l = day.logs.find(l => l.activity_id === a.id); if (!l) { l = { activity_id: a.id, completed: false, counter_value: 0 }; day.logs.push(l); } l.qiyam_juz = v;
    try { ctx.syncState = 'saving'; paint(); await api('/rest/v1/wird_logs?on_conflict=member_id,activity_id,log_date', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { tenant_id: TENANT, member_id: me.id, activity_id: a.id, log_date: today(), completed: !!l.completed, counter_value: l.counter_value || 0, qiyam_juz: v, recorded_at: new Date().toISOString() } }); ctx.syncState = 'ok'; setSync('ok'); ctx.syncState = 'idle'; } catch (e) { ctx.day = JSON.parse(prev); ctx.syncState = 'err'; paint(); toast('تعذّر الحفظ: ' + errAr(e)); ctx.syncState = 'idle'; }
  });
  $app.querySelectorAll('[data-h]').forEach(el => el.onchange = async () => {
    const a = ctx.acts.find(x => x.id === el.dataset.h), day = ctx.day, prev = JSON.stringify(day); let v = parseFloat(el.value); if (!(v >= 0)) v = 0; v = Math.min(24, Math.round(v * 2) / 2);
    const c = v > 0 && v <= a.max_val; const l = day.logs.find(l => l.activity_id === a.id); if (l) { l.completed = c; l.counter_value = v; } else day.logs.push({ activity_id: a.id, completed: c, counter_value: v });
    try { ctx.syncState = 'saving'; paint(); await setLog(a, c, v); ctx.syncState = 'ok'; setSync('ok'); ctx.syncState = 'idle'; } catch (e) { ctx.day = JSON.parse(prev); ctx.syncState = 'err'; paint(); toast('تعذّر الحفظ: ' + errAr(e)); ctx.syncState = 'idle'; }
  });
  $app.querySelectorAll('[data-a]').forEach(el => el.onclick = async () => {
    const a = ctx.acts.find(x => x.id === el.dataset.a), k = el.dataset.k, day = ctx.day, prev = JSON.stringify(day);
    const log = day.logs.find(l => l.activity_id === a.id);
    const put = (completed, counter) => { const l = day.logs.find(l => l.activity_id === a.id); if (l) { l.completed = completed; l.counter_value = counter; } else day.logs.push({ activity_id: a.id, completed, counter_value: counter }); };
    try {
      ctx.syncState = 'saving';
      if (k === 't') { const c = !(log && log.completed); put(c, 0); paint(); await setLog(a, c, 0); }
      else if (k === 's') { const tg = a.target_count || 1, c = !(log && log.completed); put(c, c ? tg : 0); paint(); await setLog(a, c, c ? tg : 0); }
      else if (k === 'p' || k === 'm') { const v = Math.max(0, (log ? +log.counter_value : 0) + (k === 'p' ? stepOf(a) : -stepOf(a))); const c = v >= (a.target_count || 1); put(c, v); paint(); await setLog(a, c, v); }
      else {
        const i = +el.dataset.i, has = day.parts.find(p => p.activity_id === a.id && p.part_index === i);
        if (has) { day.parts = day.parts.filter(p => p !== has); paint(); await del('wird_part_logs', `member_id=eq.${me.id}&activity_id=eq.${a.id}&log_date=eq.${today()}&part_index=eq.${i}`); }
        else { day.parts.push({ activity_id: a.id, part_index: i, completed: true }); paint(); await api('/rest/v1/wird_part_logs?on_conflict=member_id,activity_id,log_date,part_index', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { tenant_id: TENANT, member_id: me.id, activity_id: a.id, log_date: today(), part_index: i, completed: true } }); }
        const st = actState(a, day); put(st.done, 0); await setLog(a, st.done, 0);
      }
      ctx.syncState = 'ok'; setSync('ok'); ctx.syncState = 'idle';
    } catch (e) { ctx.day = JSON.parse(prev); ctx.syncState = 'err'; paint(); toast('تعذّر الحفظ: ' + errAr(e)); ctx.syncState = 'idle'; }
  });
}

/* history */
async function viewHistory() {
  const acts = await loadActivities(), st = ctx.hist || (ctx.hist = { y: new Date().getFullYear(), m: new Date().getMonth(), sel: today() });
  const first = new Date(st.y, st.m, 1), nd = new Date(st.y, st.m + 1, 0).getDate(), a = ymd(first), b = ymd(new Date(st.y, st.m, nd));
  const [logs, parts] = await Promise.all([q('wird_logs', `select=log_date,activity_id,completed,counter_value&member_id=eq.${me.id}&log_date=gte.${a}&log_date=lte.${b}&limit=2000`), q('wird_part_logs', `select=log_date,activity_id,part_index&member_id=eq.${me.id}&completed=eq.true&log_date=gte.${a}&log_date=lte.${b}&limit=3000`)]);
  const tot = acts.length, dayState = date => { const l = logs.filter(x => x.log_date === date), p = parts.filter(x => x.log_date === date); const r = acts.map(ac => actState(ac, { logs: l, parts: p })); return { done: r.filter(x => x.done).length, any: r.filter(x => x.done || x.val > 0).length, r }; };
  const t = today(), days = []; for (let d = 1; d <= nd; d++) { const date = st.y + '-' + pad(st.m + 1) + '-' + pad(d); days.push({ d, date, ...(date <= t ? dayState(date) : { done: 0, any: 0, r: [] }) }); }
  const past = days.filter(x => x.date <= t), full = past.filter(x => tot && x.done >= tot).length, recd = past.filter(x => x.any).length, avg = past.length && tot ? Math.round(past.reduce((s, x) => s + x.done / tot, 0) / past.length * 100) : 0;
  let best = 0, run = 0; past.forEach(x => { if (tot && x.done >= tot) { run++; best = Math.max(best, run); } else run = 0; });
  const lead = first.getDay(); // week starts Sunday
  const cell = x => { const f = tot && x.done >= tot, any = x.any > 0, fut = x.date > t, ratio = tot ? x.done / tot : 0; const cl = fut ? 'border-background-200 bg-background-50 text-foreground-300' : f ? 'border-primary-600 bg-primary-600 text-background-50' : ratio >= .5 ? 'border-primary-300 bg-primary-300 text-primary-950' : any ? 'border-primary-200 bg-primary-100 text-primary-900' : x.date === t ? 'border-background-300 bg-background-100 text-foreground-600' : 'border-background-200 bg-background-100 text-foreground-500'; return `<button type="button" data-date="${x.date}" ${fut ? 'disabled' : ''} aria-pressed="${x.date === st.sel}" class="flex h-12 cursor-pointer flex-col items-center justify-center rounded-md border transition-colors duration-smooth ${cl} ${x.date === st.sel ? 'ring-2 ring-accent-500' : ''} disabled:cursor-default"><span class="num text-[12px] font-semibold leading-none ${x.date === t ? 'underline' : ''}">${n2a(x.d)}</span><span class="num mt-1 text-[8.5px] leading-none opacity-80">${fut ? '—' : n2a(x.done) + '/' + n2a(tot)}</span></button>`; };
  const sd = days.find(x => x.date === st.sel) || days[0], sdP = tot ? Math.round(sd.done / tot * 100) : 0;
  const chip = sd.date > t ? ['bg-background-100 text-foreground-500', 'ri-time-line', 'قادم'] : tot && sd.done >= tot ? ['bg-primary-100 text-primary-800', 'ri-check-double-line', 'مكتمل'] : sd.any ? ['bg-accent-100 text-accent-900', 'ri-progress-3-line', 'جزئي'] : ['bg-secondary-100 text-secondary-900', 'ri-close-circle-line', 'لم يُسجل'];
  const sc = (t_, v, ic, cl) => `<div class="rounded-lg border border-background-200 bg-background-50 p-3"><div class="flex items-center justify-between gap-2"><p class="text-[10.5px] text-foreground-500">${t_}</p><span class="flex h-7 w-7 items-center justify-center rounded-md ${cl}"><i class="${ic} text-[13px]"></i></span></div><p class="num mt-1.5 text-[19px] font-semibold leading-none text-foreground-950">${v}</p></div>`;
  const nb = 'flex h-8 w-8 cursor-pointer items-center justify-center rounded-md border border-background-300 bg-background-50 text-foreground-600 transition-colors duration-smooth hover:bg-background-200';
  const isNow = st.y === new Date().getFullYear() && st.m === new Date().getMonth();
  draw(wrapS(`<header class="animate-rise flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div><div class="flex items-center gap-2"><a class="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-background-300 bg-background-50 text-foreground-600 transition-colors duration-smooth hover:bg-background-200" aria-label="العودة إلى ورد اليوم" href="#/ward"><i class="ri-arrow-right-s-line text-[15px]"></i></a><h1 class="font-heading text-xl font-semibold text-foreground-950 md:text-2xl">سجل وردي</h1></div><p class="mt-1 text-[12px] leading-relaxed text-foreground-500">تقويم شهري يوضح إنجازك اليومي من الأوراد، مع تفصيل كل يوم.</p></div><a class="inline-flex cursor-pointer items-center gap-1.5 self-start whitespace-nowrap rounded-md bg-primary-700 px-3.5 py-2 text-[11.5px] font-medium text-background-50 transition-colors duration-smooth hover:bg-primary-800 sm:self-auto" href="#/ward"><i class="ri-checkbox-circle-line text-[13px]"></i>تسجيل ورد اليوم</a></header>
<section class="animate-rise delay-1 grid grid-cols-2 gap-2.5 lg:grid-cols-4">${sc('أيام مكتملة', n2a(full), 'ri-calendar-check-line', 'bg-primary-100 text-primary-700')}${sc('متوسط الإنجاز', n2a(avg) + '%', 'ri-line-chart-line', 'bg-secondary-100 text-secondary-900')}${sc('أيام مسجّلة', n2a(recd), 'ri-checkbox-circle-line', 'bg-accent-100 text-accent-900')}${sc('أطول سلسلة', n2a(best), 'ri-fire-line', 'bg-primary-100 text-primary-700')}</section>
<div class="animate-fade grid gap-4 lg:grid-cols-[1.55fr_1fr]"><div class="rounded-lg border border-background-200 bg-background-50"><div class="flex items-center justify-between gap-2 border-b border-background-200 px-3 py-2.5"><button type="button" id="hp" aria-label="الشهر السابق" class="${nb}"><i class="ri-arrow-right-s-line text-[16px]"></i></button><div class="text-center"><p class="font-heading text-[13px] font-semibold text-foreground-950">${MONTHS[st.m]} ${n2a(st.y)}</p><p class="text-[10px] text-foreground-400">سجل الورد اليومي</p></div><div class="flex items-center gap-1"><button type="button" id="hn0" class="cursor-pointer whitespace-nowrap rounded-md border border-background-300 bg-background-50 px-2 py-1 text-[10px] text-foreground-600 transition-colors duration-smooth hover:bg-background-200">هذا الشهر</button><button type="button" id="hn" ${isNow ? 'disabled' : ''} aria-label="الشهر التالي" class="${nb} disabled:cursor-not-allowed disabled:opacity-40"><i class="ri-arrow-left-s-line text-[16px]"></i></button></div></div>
<div class="p-3"><div class="grid grid-cols-7 gap-1">${['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].map(n => `<div class="pb-1.5 text-center text-[9.5px] font-medium text-foreground-400">${n}</div>`).join('')}${'<div></div>'.repeat(lead)}${days.map(cell).join('')}</div>
<div class="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-background-200 pt-2.5"><div class="flex flex-wrap items-center gap-2">${[['border-background-300 bg-background-100', 'لم يُسجّل'], ['border-primary-200 bg-primary-100', 'بداية'], ['border-primary-300 bg-primary-300', 'جزئي'], ['border-primary-600 bg-primary-600', 'مكتمل']].map(([c, l]) => `<span class="flex items-center gap-1 text-[9.5px] text-foreground-500"><span class="h-2.5 w-2.5 rounded-sm border ${c}"></span>${l}</span>`).join('')}</div></div></div></div>
<div class="space-y-3"><div class="rounded-lg border border-background-200 bg-background-50"><div class="border-b border-background-200 px-3.5 py-3"><div class="flex items-start justify-between gap-2"><div class="min-w-0"><h2 class="font-heading text-[12.5px] font-semibold text-foreground-950">${fG.format(new Date(sd.date + 'T12:00:00'))}</h2><p class="num mt-0.5 text-[10.5px] text-foreground-500">${n2a(sd.done)} من ${n2a(tot)} أوراد · ${n2a(sdP)}%</p></div><span class="flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] ${chip[0]}"><i class="${chip[1]} text-[11px]"></i>${chip[2]}</span></div><div class="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-background-200"><div class="h-full rounded-full transition-all duration-smooth ${sdP === 100 ? 'bg-primary-500' : 'bg-accent-500'}" style="width:${sdP}%"></div></div></div>
<ul class="divide-y divide-background-200">${acts.map((ac, i) => { const r = sd.r[i] || { done: false, val: 0 }; return `<li class="flex items-start gap-2.5 px-3.5 py-2.5"><span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${r.done ? 'bg-primary-100 text-primary-700' : 'bg-background-100 text-foreground-500'}"><i class="${iconFor(ac)} text-[14px]"></i></span><div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-x-2 gap-y-0.5"><p class="text-[11.5px] font-medium leading-snug text-foreground-900">${esc(ac.title)}</p><span class="rounded-full bg-background-100 px-1.5 py-0.5 text-[9px] text-foreground-500">${{ toggle: 'إتمام بسيط', counter: 'عدّاد', quran: 'ورد قرآن' }[ac.type]}</span></div><p class="num mt-0.5 text-[10px] text-foreground-500">${r.done ? 'مكتمل' : r.val > 0 ? n2a(r.val) + (ac.type === 'counter' ? ' من ' + n2a(r.total) : ' من ' + n2a(r.total) + ' أجزاء') : 'لم يُسجّل'}</p></div><span class="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${r.done ? 'bg-primary-600 text-background-50' : 'bg-background-100 text-foreground-400'}"><i class="${r.done ? 'ri-check-line' : 'ri-close-line'} text-[11px]"></i></span></li>`; }).join('')}</ul></div></div></div>`));
  const re = () => viewHistory();
  document.getElementById('hp').onclick = () => { st.m--; if (st.m < 0) { st.m = 11; st.y--; } st.sel = ymd(new Date(st.y, st.m, 1)); re(); };
  document.getElementById('hn').onclick = () => { st.m++; if (st.m > 11) { st.m = 0; st.y++; } st.sel = ymd(new Date(st.y, st.m, 1)); re(); };
  document.getElementById('hn0').onclick = () => { const n = new Date(); st.y = n.getFullYear(); st.m = n.getMonth(); st.sel = today(); re(); };
  $app.querySelectorAll('[data-date]').forEach(el => el.onclick = () => { st.sel = el.dataset.date; re(); });
}

/* static (sample) pages from the Readdy design */
async function viewStatic(k) {
  await loadMeCtx();
  let h = PG[k].split('أحمد بن سالم العتيبي').join(esc(me.full_name));
  if (k === 'group') { h = h.split('حلقة الفرقان').join('حلقتي'); }
  draw(h);
  if (k === 'seasons') bindSeasonTabs();
}
function bindSeasonTabs() {
  const btns = [...$app.querySelectorAll('main button')].filter(b => ['الكل', 'جارية', 'قادمة', 'منتهية'].includes(b.textContent.trim()));
  const grid = [...$app.querySelectorAll('main .grid')].find(g => g.children.length >= 3 && /متابعة الموسم|التفاصيل والتسجيل|النتائج النهائية/.test(g.textContent));
  if (!btns.length || !grid) return;
  const on = btns[0].className, off = btns[1].className;
  const map = { 'الكل': null, 'جارية': 'جارية الآن', 'قادمة': 'يبدأ بعد', 'منتهية': 'منتهي' };
  btns.forEach(b => b.onclick = () => { btns.forEach(x => x.className = x === b ? on : off); const f = map[b.textContent.trim()]; [...grid.children].forEach(c => c.style.display = (!f || c.textContent.includes(f)) ? '' : 'none'); });
}
async function viewMore() {
  await loadMeCtx();
  let stage = null; try { if (me.stage_id) stage = (await q('stages', 'select=name&id=eq.' + me.stage_id))[0]; } catch (e) { }
  let h = PG.more.replace('>تجريبي<', '>' + esc(me.full_name) + '<').replace(/mohamedkamalapi\+wardport@gmail\.com|mohamedkamalapi@gmail\.com/, esc(me.email || ''));
  h = h.replace('>متربٍّ<', '>' + (isStaff() ? 'شيخ' : (CATEGORY[me.category] || 'متربٍّ')) + '<').replace('>بدون حلقة<', '>' + esc(me.group_name || 'بدون حلقة') + '<');
  h = h.replace(/١٧ جمادى الآخرة ١٤٤٨ هـ/, fH.format(new Date(me.created_at || Date.now())));
  const mi = h.indexOf('المشرف'); if (mi > 0) { const j = h.indexOf('>—<', mi); if (j > 0) h = h.slice(0, j) + '>' + esc(me.sheikh_name || '—') + '<' + h.slice(j + 3); }
  h = h.replace('لم تُحدد بعد', stage ? esc(stage.name) : 'لم تُحدد بعد');
  if (isStaff()) { const p = h.indexOf('href="#/ward"'), g = h.lastIndexOf('<div class="grid', p); h = h.slice(0, g) + `<a class="animate-rise group flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-secondary-200 bg-secondary-50 px-4 py-3.5 transition-colors duration-smooth hover:bg-secondary-100" href="#/sheikh"><div class="flex items-center gap-3"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary-700 text-accent-200"><i class="ri-shield-user-line text-base"></i></span><div><p class="text-[13px] font-semibold text-foreground-950">مساحة الشيخ</p><p class="text-[11px] text-foreground-500">متابعة الأعضاء واعتماد الترقيات</p></div></div><i class="ri-arrow-left-s-line text-lg text-foreground-400"></i></a>` + h.slice(g); }
  draw(h);
  [...$app.querySelectorAll('main button')].filter(b => b.textContent.includes('تسجيل الخروج')).forEach(b => { b.style.display = 'none'; });
}
async function viewInstall() { await loadMeCtx(); draw(PG.install); }
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); window._bip = e; });

/* calendar (member or sheikh viewing a member) */
async function calendarHtml(uid, y, m, sel) {
  const first = new Date(y, m, 1), days = new Date(y, m + 1, 0).getDate();
  const acts = await loadActivities();
  const logs = await q('wird_logs', `select=log_date,activity_id,completed&member_id=eq.${uid}&completed=eq.true&log_date=gte.${ymd(first)}&log_date=lte.${ymd(new Date(y, m, days))}`);
  const per = {}; logs.forEach(l => (per[l.log_date] = per[l.log_date] || []).push(l.activity_id));
  const startDow = (first.getDay() + 1) % 7; // week starts Saturday
  const names = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];
  let cells = names.map(n => `<div class="h">${n}</div>`).join('') + '<div></div>'.repeat(startDow);
  const t = today();
  for (let d = 1; d <= days; d++) {
    const date = y + '-' + pad(m + 1) + '-' + pad(d), c = (per[date] || []).length;
    const cls = date > t ? 'fut' : (c && c >= acts.length && acts.length ? 'full' : c ? 'part' : '');
    cells += `<div class="d ${cls} ${date === t ? 'today' : ''} ${date === sel ? 'sel' : ''}" data-date="${date}">${n2a(d)}</div>`;
  }
  return { html: `<div class="cal">${cells}</div>`, per, acts };
}
async function renderCal(host, uid, st, onSel) {
  const { html, per, acts } = await calendarHtml(uid, st.y, st.m, st.sel);
  host.innerHTML = `<div class="row sp" style="margin-bottom:10px"><button class="btn sec sm" id="nx">‹ التالي</button><b>${MONTHS[st.m]} ${n2a(st.y)}</b><button class="btn sec sm" id="pv">السابق ›</button></div>${html}
<div class="row small muted" style="margin:10px 0;gap:14px"><span>🟩 مكتمل</span><span>🟨 جزئي</span><span>⬜ بدون تسجيل</span></div><div id="dd"></div>`;
  host.querySelector('#pv').onclick = () => { st.m--; if (st.m < 0) { st.m = 11; st.y--; } st.sel = null; renderCal(host, uid, st); };
  host.querySelector('#nx').onclick = () => { st.m++; if (st.m > 11) { st.m = 0; st.y++; } st.sel = null; renderCal(host, uid, st); };
  host.querySelectorAll('.d[data-date]').forEach(el => el.onclick = () => {
    if (el.classList.contains('fut')) return; host.querySelectorAll('.d.sel').forEach(x => x.classList.remove('sel')); el.classList.add('sel'); st.sel = el.dataset.date;
    const ids = per[st.sel] || [];
    host.querySelector('#dd').innerHTML = `<div class="card"><b>${n2a(+st.sel.slice(8))} ${MONTHS[+st.sel.slice(5, 7) - 1]}</b><div class="muted small">${n2a(ids.length)} من ${n2a(acts.length)} مكتمل</div>${acts.map(a => `<div class="small" style="margin-top:4px">${ids.includes(a.id) ? '✅' : '▫️'} ${esc(a.title)}</div>`).join('')}</div>`;
  });
}
/* ---------- sheikh views ---------- */
/* ---------- quran picker ---------- */
const SURAH = [['الفاتحة',7],['البقرة',286],['آل عمران',200],['النساء',176],['المائدة',120],['الأنعام',165],['الأعراف',206],['الأنفال',75],['التوبة',129],['يونس',109],['هود',123],['يوسف',111],['الرعد',43],['إبراهيم',52],['الحجر',99],['النحل',128],['الإسراء',111],['الكهف',110],['مريم',98],['طه',135],['الأنبياء',112],['الحج',78],['المؤمنون',118],['النور',64],['الفرقان',77],['الشعراء',227],['النمل',93],['القصص',88],['العنكبوت',69],['الروم',60],['لقمان',34],['السجدة',30],['الأحزاب',73],['سبأ',54],['فاطر',45],['يس',83],['الصافات',182],['ص',88],['الزمر',75],['غافر',85],['فصلت',54],['الشورى',53],['الزخرف',89],['الدخان',59],['الجاثية',37],['الأحقاف',35],['محمد',38],['الفتح',29],['الحجرات',18],['ق',45],['الذاريات',60],['الطور',49],['النجم',62],['القمر',55],['الرحمن',78],['الواقعة',96],['الحديد',29],['المجادلة',22],['الحشر',24],['الممتحنة',13],['الصف',14],['الجمعة',11],['المنافقون',11],['التغابن',18],['الطلاق',12],['التحريم',12],['الملك',30],['القلم',52],['الحاقة',52],['المعارج',44],['نوح',28],['الجن',28],['المزمل',20],['المدثر',56],['القيامة',40],['الإنسان',31],['المرسلات',50],['النبأ',40],['النازعات',46],['عبس',42],['التكوير',29],['الانفطار',19],['المطففين',36],['الانشقاق',25],['البروج',22],['الطارق',17],['الأعلى',19],['الغاشية',26],['الفجر',30],['البلد',20],['الشمس',15],['الليل',21],['الضحى',11],['الشرح',8],['التين',8],['العلق',19],['القدر',5],['البينة',8],['الزلزلة',8],['العاديات',11],['القارعة',11],['التكاثر',8],['العصر',3],['الهمزة',9],['الفيل',5],['قريش',4],['الماعون',7],['الكوثر',3],['الكافرون',6],['النصر',3],['المسد',5],['الإخلاص',4],['الفلق',5],['الناس',6]];
const QPG = '0,7,c,n,v,10,18,1j,1s,1w,24,2b,2i,2n,2s,30,34,3b,3i,3p,3x,44,48,4g,4q,4w,53,58,5d,5h,5n,5t,61,66,6a,6f,6l,6o,6s,70,73,77,7b,7e,7j,7o,7t,80,81,85,8e,8k,8r,8y,96,9e,9l,9u,a3,aa,ag,ao,ax,b5,bc,bi,bt,c1,c9,ce,ci,cq,cy,d5,db,dj,dp,dv,e0,e3,e8,ec,ef,em,eq,ex,f4,fc,fi,fr,fw,g3,g8,gb,gi,gm,gu,h2,h8,hf,hl,hs,hz,i7,if,ik,in,iq,iu,iy,j2,j8,jg,jl,jq,ju,jz,k6,kd,kj,kp,kv,l2,l8,lg,ll,lq,lx,m5,mf,mo,mw,n5,nd,nk,nt,ny,o6,of,oj,oq,oz,p7,pd,pk,pq,pv,pz,q4,qa,qi,qt,r4,rc,rj,rp,rx,s3,sd,sj,sr,sx,t5,te,tu,u4,ub,uh,un,ut,ux,v1,v8,vg,vp,vx,w8,wg,wo,wx,x5,xc,xh,xo,xx,y5,yb,yh,yo,yv,z1,z6,zb,zf,zm,zt,100,107,10b,10i,10p,10w,112,119,11e,11k,11p,11w,122,12a,12g,12l,12t,132,13d,13l,13u,142,14c,14l,14u,152,159,15g,15p,15y,166,16e,16n,16w,176,17d,17m,17x,186,18g,18q,18y,196,19d,19j,19s,1a3,1a9,1ai,1aq,1az,1b7,1bf,1bk,1bs,1bx,1c7,1cd,1cl,1cr,1cw,1d4,1da,1dj,1ds,1e2,1eh,1ex,1fh,1g0,1gk,1gz,1h7,1hj,1hr,1hz,1ib,1il,1it,1j0,1j8,1je,1jn,1jv,1k3,1kd,1kk,1ku,1l4,1lf,1lq,1lz,1m7,1mg,1mr,1n1,1n9,1nk,1nv,1o0,1o7,1oe,1op,1ox,1p5,1pi,1pr,1q5,1qi,1qt,1r7,1rk,1rx,1sa,1sm,1t5,1tk,1u9,1un,1v0,1vc,1vn,1vy,1wd,1wp,1wz,1x9,1xn,1xy,1y7,1yk,1yz,1z8,1zh,1zs,203,208,20i,20q,20x,215,21d,21m,21v,223,229,22q,230,23f,23w,24b,24q,255,25j,25t,263,26a,26e,26j,26q,270,275,278,27d,27m,27v,287,28i,28u,296,29g,29z,2aj,2b4,2br,2cj,2d8,2dv,2ej,2f6,2fr,2g4,2gd,2gq,2gz,2ha,2hi,2hv,2i7,2ih,2ip,2ix,2j4,2jb,2jj,2jq,2jz,2ka,2kh,2ko,2ky,2l6,2lf,2lm,2lu,2m1,2m8,2mj,2mu,2n4,2nd,2nl,2nu,2o3,2od,2oo,2ow,2p5,2pb,2pm,2pv,2q5,2qb,2qk,2qr,2qz,2r4,2rc,2rj,2rn,2rv,2s6,2sd,2sk,2ss,2t1,2t9,2ti,2tr,2tz,2u6,2ui,2uq,2uw,2v9,2vo,2w1,2wf,2wv,2x8,2xw,2yn,2zc,302,30q,31h,32a,32q,330,33g,33z,34l,34v,350,35b,35l,35u,361,36a,36l,36s,370,379,37i,37q,37x,386,38f,38n,38y,396,39h,39q,39z,3a8,3ag,3ao,3ay,3b3,3ba,3bj,3bw,3c3,3cf,3cr,3d2,3dg,3dt,3e6,3em,3f4,3fp,3g9,3gm,3gv,3h5,3hf,3ho,3hu,3i2,3i9,3ik,3is,3j2,3jb,3jk,3jq,3jy,3k3,3k8,3kf,3km,3l1,3ll,3m1,3mp,3na,3nx,3oe,3ow,3pm,3q4,3qs,3rd,3rz,3sl,3t9,3u0,3ur,3vp,3wf,3x2,3xa,3xh,3xn,3xs,3xy,3y3,3yd,3yh,3yn,3yu,3z2,3z7,3zd,3zk,3zt,401,408,40f,40o,40x,412,419,41g,41l,41x,42b,42u,43l,443,44t,45l,46e,46t,47b,47o,483,48m,494,49y,4aq,4bg,4c0,4cp,4dk,4ee,4f3,4fy,4h4,4hx,4im,4je,4k5,4kr,4ln,4mh,4n4,4nv,4oo,4pe,4q5,4qh,4qz,4rk,4s1,4sf,4st'.split(',').map(x => parseInt(x, 36)), QJZ = '0,44,77,ap,ec,hs,ku,oz,sx,xc,10v,152,19s,1e2,1kd,1pi,1wz,229,27v,2ha,2m1,2qz,2vo,35l,3ag,3ha,3mp,3xs,41l,4dk'.split(',').map(x => parseInt(x, 36)); /* مصحف المدينة (حفص) ٦٠٤ صفحة، المصدر: api.alquran.cloud */
const QOFF = (() => { let n = 0; return SURAH.map(x => { const o = n; n += x[1]; return o; }); })();
const qAbs = (su, ay) => QOFF[su - 1] + ay - 1;
const qIdx = (arr, v) => { let lo = 0, hi = arr.length - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (arr[m] <= v) lo = m; else hi = m - 1; } return lo; };
const qPage = ab => qIdx(QPG, ab) + 1, qJuz = ab => qIdx(QJZ, ab) + 1;
const qJuzLen = j => (j < 30 ? QJZ[j] : 6236) - QJZ[j - 1];
const qPageLen = p => (p < 604 ? QPG[p] : 6236) - QPG[p - 1];
function qPages(r) { const a = qPage(qAbs(r.surah, r.from_ayah)), b = qPage(qAbs(r.surah, r.to_ayah)); return a === b ? 'صفحة ' + n2a(a) : 'من صفحة ' + n2a(a) + ' إلى ' + n2a(b); }
function qAmount(reads, unit) { const set = new Set(); reads.forEach(r => { for (let a = qAbs(r.surah, r.from_ayah), e = qAbs(r.surah, r.to_ayah); a <= e; a++) set.add(a); }); let t = 0; set.forEach(a => { t += unit === 'pages' ? 1 / qPageLen(qPage(a)) : 1 / qJuzLen(qJuz(a)); }); return t; }
const qFmt = v => n2a((Math.round(v * 100) / 100).toString().replace('.', '٫'));
function qNeed(a) { return a._half ? 0.5 : (a.quran_parts || 1); }
async function qSync(a) {
  const R = ctx.qr, td = today(), unit = a.quran_unit === 'pages' ? 'pages' : 'juz', amt = qAmount(R.reads.filter(r => r.read_date === td), unit), need = qNeed(a);
  const n = a._half ? (amt >= 0.5 - 1e-9 ? 1 : 0) : Math.min(need, Math.floor(amt + 1e-9)), day = ctx.day;
  const have = day.parts.filter(p => p.activity_id === a.id).map(p => p.part_index).sort().join(), want = Array.from({ length: n }, (_, i) => i).join();
  const total = a._half ? 1 : need, done = n >= total;
  day.parts = day.parts.filter(p => p.activity_id !== a.id).concat(Array.from({ length: n }, (_, i) => ({ activity_id: a.id, part_index: i, completed: true })));
  const l = day.logs.find(x => x.activity_id === a.id); if (l) { l.completed = done; l.counter_value = 0; } else day.logs.push({ activity_id: a.id, completed: done, counter_value: 0 });
  if (have !== want || true) {
    await del('wird_part_logs', `member_id=eq.${me.id}&activity_id=eq.${a.id}&log_date=eq.${td}`);
    for (let i = 0; i < n; i++) await api('/rest/v1/wird_part_logs?on_conflict=member_id,activity_id,log_date,part_index', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { tenant_id: TENANT, member_id: me.id, activity_id: a.id, log_date: td, part_index: i, completed: true } });
    await setLog(a, done, 0);
  }
  return { amt, need, unit, done };
}
function qStatusHtml(a) {
  const R = ctx.qr, unit = a.quran_unit === 'pages' ? 'pages' : 'juz', amt = qAmount(R.reads.filter(r => r.read_date === today()), unit), need = qNeed(a), ok = amt >= need - 1e-9, u = unit === 'pages' ? 'صفحة' : 'جزء';
  return `<p style="margin:0;padding:10px 12px;border-radius:12px;font-size:14px;font-weight:500;line-height:1.7;background:${ok ? '#e4f0e7' : '#eef4f3'};color:${ok ? '#2f6a4a' : '#095C44'}">${ok ? '✓ اكتمل ورد القرآن اليوم' : 'لم يكتمل بعد'} · قرأت ${qFmt(amt)} من ${qFmt(need)} ${u}${ok ? '' : ' · بقي ' + qFmt(need - amt) + ' ' + u}</p>`;
}
async function qpLoad() { const reads = await q('quran_reads', `select=*&member_id=eq.${me.id}&order=created_at.desc&limit=200`); ctx.qr = { reads, sel: null }; }
function qpPaint() {
  const box = document.getElementById('qp'); if (!box || !ctx.qr) return;
  const qa = ctx.acts.find(x => x.type === 'quran'), R = ctx.qr, reads = R.reads, td = today(), list = reads.filter(r => r.read_date === td), last = reads[0], sName = n => SURAH[n - 1][0];
  const tot = list.reduce((a, r) => a + (r.to_ayah - r.from_ayah + 1), 0);
  const cur = R.sel || (last ? (last.to_ayah < SURAH[last.surah - 1][1] ? { s: last.surah, f: last.to_ayah + 1 } : { s: Math.min(114, last.surah + 1), f: 1 }) : { s: 1, f: 1 }), max = SURAH[cur.s - 1][1];
  const inp = 'width:100%;height:48px;border:1.5px solid #B7E1CE;border-radius:12px;font:inherit;font-size:16.5px;font-weight:500;text-align:center;background:#fff;color:#0F172A';
  box.innerHTML = `<div style="border-top:1px dashed #CBD5E1;padding-top:12px;display:grid;gap:10px">${qStatusHtml(qa)}${last ? `<p style="margin:0;font-size:13px;font-weight:500;color:#095C44;background:#eef4f3;border-radius:10px;padding:8px 12px">آخر موضع وقفت عنده: سورة ${esc(sName(last.surah))} · الآية ${n2a(last.to_ayah)}</p>` : ''}
<label style="font-size:14px;font-weight:500;color:#0F172A">السورة</label><select id="qs" style="${inp};text-align-last:center">${SURAH.map((x, i) => `<option value="${i + 1}" ${i + 1 === cur.s ? 'selected' : ''}>${n2a(i + 1)}. ${x[0]} (${n2a(x[1])} آية)</option>`).join('')}</select>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div><label style="font-size:14px;font-weight:500;color:#0F172A">من الآية</label><input id="qf" type="number" inputmode="numeric" min="1" max="${max}" value="${cur.f}" style="${inp}"></div><div><label style="font-size:14px;font-weight:500;color:#0F172A">إلى الآية</label><input id="qt" type="number" inputmode="numeric" min="1" max="${max}" value="${max}" style="${inp}"></div></div>
<p id="qpg" style="margin:0;font-size:14px;font-weight:500;color:#095C44;text-align:center"></p><button type="button" id="qall" style="border:1px solid #B7E1CE;background:#fff;color:#0B7A5A;border-radius:12px;padding:9px;font:inherit;font-size:13px;font-weight:500;cursor:pointer">إلى آخر السورة (${n2a(max)})</button>
<button type="button" id="qsave" style="border:0;background:#0B7A5A;color:#fff;border-radius:14px;padding:13px;font:inherit;font-size:16px;font-weight:500;cursor:pointer">سجّل هذه القراءة</button><p id="qe" style="margin:0;color:#b0524c;font-size:13px;font-weight:500"></p>
<p style="margin:4px 0 0;font-size:14px;font-weight:500;color:#0F172A">قراءة اليوم · ${n2a(tot)} آية</p>${list.length ? `<ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${list.map(r => `<li style="display:flex;align-items:center;gap:10px;padding:9px 12px;border:1px solid #E2E8F0;border-radius:12px;font-size:14px;font-weight:500;color:#0F172A;background:#fff"><span style="flex:1">${esc(sName(r.surah))} · من ${n2a(r.from_ayah)} إلى ${n2a(r.to_ayah)}<small style="display:block;font-size:12.5px;font-weight:500;color:#4a6a5c">${qPages(r)}</small></span><button data-qd="${r.id}" style="border:1px solid #f1b4b4;background:#fff5f5;color:#b0524c;border-radius:10px;padding:5px 10px;font:inherit;font-size:12.5px;cursor:pointer">حذف</button></li>`).join('')}</ul>` : '<p style="margin:0;font-size:13px;color:#334155">لم تسجّل قراءة اليوم بعد.</p>'}</div>`;
  const ss = document.getElementById('qs'), qf = document.getElementById('qf'), qt = document.getElementById('qt');
  const pv = () => { const f = Math.round(+qf.value), t = Math.round(+qt.value), e = document.getElementById('qpg'); e.textContent = f >= 1 && t >= f && t <= max ? qPages({ surah: cur.s, from_ayah: f, to_ayah: t }) : ''; }; qf.oninput = pv; qt.oninput = pv; pv();
  ss.onchange = () => { R.sel = { s: +ss.value, f: 1 }; qpPaint(); };
  document.getElementById('qall').onclick = () => { qt.value = max; pv(); };
  document.getElementById('qsave').onclick = async () => {
    const f = Math.round(+qf.value), t = Math.round(+qt.value), e = document.getElementById('qe');
    if (!(f >= 1 && t >= f && t <= max)) { e.textContent = 'تأكد أن الآية الأولى أقل من أو تساوي الأخيرة، ولا تزيد عن ' + n2a(max); return; }
    const row = { tenant_id: TENANT, member_id: me.id, read_date: td, surah: cur.s, from_ayah: f, to_ayah: t };
    const tmp = Object.assign({ id: 'tmp' + Date.now(), created_at: new Date().toISOString() }, row); reads.unshift(tmp); R.sel = { s: t >= max ? Math.min(114, cur.s + 1) : cur.s, f: t >= max ? 1 : t + 1 }; qpPaint();
    try { const r = await ins('quran_reads', row); const real = Array.isArray(r) ? r[0] : r; if (real && real.id) { tmp.id = real.id; qpPaint(); } await qSync(qa); if (ctx.wardPaint) ctx.wardPaint(); qpPaint(); toast('تم الحفظ'); } catch (er) { const k = reads.indexOf(tmp); if (k >= 0) reads.splice(k, 1); qpPaint(); toast('تعذّر الحفظ: ' + errAr(er)); }
  };
  box.querySelectorAll('[data-qd]').forEach(b => b.onclick = async () => { const id = b.dataset.qd, k = reads.findIndex(x => x.id === id); if (k >= 0) reads.splice(k, 1); qpPaint(); try { await del('quran_reads', 'id=eq.' + id); await qSync(qa); if (ctx.wardPaint) ctx.wardPaint(); qpPaint(); } catch (er) { toast('تعذّر الحذف'); } });
}

/* ---------- settings ---------- */
async function viewSettings() {
  await loadMeCtx();
  const prev = localStorage.getItem('prev_role') || '';
  const row = (href, ic, t, sub) => `<a href="${href}" style="display:flex;align-items:center;gap:12px;padding:14px;border:1px solid #E2E8F0;border-radius:14px;background:#fff;text-decoration:none;color:#0F172A"><span style="width:42px;height:42px;border-radius:12px;background:#EAF6F0;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:18.5px;flex:none"><i class="${ic}"></i></span><span style="flex:1"><span style="display:block;font-size:15px;font-weight:500">${t}</span><span style="display:block;font-size:12.5px;color:#334155">${sub}</span></span><i class="ri-arrow-left-s-line" style="font-size:17.5px;color:#0B7A5A"></i></a>`;
  const seg = (v, t) => `<button type="button" data-pv="${v}" style="flex:1;border:1.5px solid ${prev === v ? '#0B7A5A' : '#CBD5E1'};background:${prev === v ? '#0B7A5A' : '#fff'};color:${prev === v ? '#fff' : '#095C44'};border-radius:12px;padding:11px 6px;font:inherit;font-size:13px;font-weight:500;cursor:pointer">${t}</button>`;
  draw(wrapS(`<div style="display:grid;gap:14px"><div><h1 style="margin:0;color:#0F172A">الإعدادات</h1><p style="margin:4px 0 0;font-size:14px;color:#334155">${esc(me.full_name)} · ${esc(me.email || '')} · ${ROLE_AR[me.real_role || me.role] || ''}</p></div>
${me.real_role ? `<section class="rounded-lg border border-accent-300 bg-accent-50 p-4"><h2 style="margin:0;color:#1f3d38">معاينة التطبيق (للمالك فقط)</h2><p style="margin:4px 0 10px;font-size:13px;color:#095C44">اعرض التطبيق كما يراه الشيخ أو المشرف أو العضو. صلاحياتك الفعلية لا تتغيّر.</p><div style="display:flex;gap:8px;flex-wrap:wrap">${seg('', 'حسابي')}${seg('sheikh', 'شيخ')}${seg('supervisor', 'مشرف')}${seg('member', 'عضو')}</div></section>` : ''}

<section class="rounded-lg border border-background-300 bg-background-50 p-4"><h2 style="margin:0;color:#0F172A">ألوان التطبيق</h2><p style="margin:4px 0 10px;font-size:15px;color:#334155">اختر اللون الذي يريح عينك. الأخضر الهادئ هو الافتراضي.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${THEMES.map(t => `<button type="button" data-th="${t[0]}" style="border:2px solid ${(localStorage.getItem('theme') || 'green') === t[0] ? '#0B7A5A' : '#CBD5E1'};background:#fff;border-radius:14px;padding:12px;font:inherit;font-size:16px;font-weight:700;color:#0F172A;cursor:pointer;display:flex;align-items:center;gap:8px;justify-content:center"><span style="width:18px;height:18px;border-radius:50%;background:#0B7A5A;filter:hue-rotate(${t[2]}deg)"></span>${t[1]}</button>`).join('')}</div></section>
<section class="rounded-lg border border-background-300 bg-background-50 p-4"><h2 style="margin:0;color:#0F172A">حجم الخط</h2><p style="margin:4px 0 10px;font-size:13px;color:#334155">اختر الحجم المريح، ويتغيّر فورًا. الافتراضي صغير.</p><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${SIZES.map(z => `<button type="button" data-fs="${z[0]}" style="border:2px solid ${(localStorage.getItem('fsize2') || 'm') === z[0] ? '#0B7A5A' : '#CBD5E1'};background:#fff;border-radius:14px;padding:12px;font:inherit;font-size:14px;font-weight:500;color:#0F172A;cursor:pointer">${z[1]}</button>`).join('')}</div></section>
<section class="rounded-lg border border-background-300 bg-background-50 p-4"><h2 style="margin:0;color:#0F172A">الخط</h2><p style="margin:4px 0 10px;font-size:13px;color:#334155">اختر الخط الأوضح لعينك، ويتغيّر فورًا. الافتراضي نوتو سانس.</p><div style="display:grid;gap:8px">${FONTS.map(f => `<button type="button" data-fn="${f[0]}" style="border:2px solid ${(localStorage.getItem('font2') || 'plex') === f[0] ? '#0B7A5A' : '#CBD5E1'};background:#fff;border-radius:14px;padding:12px 14px;font-family:${fontStack(f[0])};font-size:15px;font-weight:500;color:#0F172A;cursor:pointer;text-align:right;line-height:1.5">${f[2]}<br><span style="font-weight:400;font-size:13px">سبحان الله وبحمده · ١٢٣٤٥ · وردي اليوم</span></button>`).join('')}</div></section>
<div style="display:grid;gap:10px">${row('#/more', 'ri-user-3-line', 'حسابي', 'بيانات الحساب والمرحلة والحلقة')}${row('#/reminders', 'ri-notification-3-line', 'الإشعارات والتذكيرات', 'مواقيت الأذكار والأيام البيض وغيرها')}${row('#/install', 'ri-smartphone-line', 'تثبيت التطبيق', 'إضافته إلى الشاشة الرئيسية')}${row('#/ward/history', 'ri-calendar-2-line', 'سجل الشهر', 'ما سجّلته في الأيام السابقة')}</div>
<button type="button" id="lo2" style="border:1.5px solid #CBD5E1;background:#fff;color:#095C44;border-radius:14px;padding:14px;font:inherit;font-size:15px;font-weight:500;cursor:pointer">تسجيل الخروج</button></div>`));
  document.getElementById('lo2').style.display = 'none';
  document.querySelectorAll('[data-th]').forEach(b => b.onclick = () => { localStorage.setItem('theme', b.dataset.th); applyTheme(); viewSettings(); });
  document.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { localStorage.setItem('fsize2', b.dataset.fs); applySize(); viewSettings(); });
  document.querySelectorAll('[data-fn]').forEach(b => b.onclick = () => { localStorage.setItem('font2', b.dataset.fn); applyFont(); viewSettings(); });
}

/* ---------- stage editor ---------- */
async function viewStages(sel) {
  const [stages, acts, swr] = await Promise.all([q('stages', 'select=*&order=order_index.asc'), q('wird_activities', 'select=*&order=order_index.asc,created_at.asc'), q('stage_wird', 'select=*&limit=2000')]);
  sel = sel || window.__stSel || (stages[0] || {}).id; window.__stSel = sel; const stg = stages.find(x => x.id === sel) || stages[0]; if (!stg) return draw(wrapS('<p>لا توجد مراحل.</p>'));
  const rows = {}; swr.filter(r => r.stage_id === stg.id).forEach(r => rows[r.activity_id] = r);
  const ro = me.role === 'supervisor'; const dis = ro ? 'disabled' : '';
  const num = (id, f, v, ph, step) => `<input data-sw="${id}" data-f="${f}" type="number" step="${step || 1}" min="0" value="${v == null ? '' : v}" placeholder="${ph}" ${dis} style="width:88px;height:40px;border:1.5px solid #CBD5E1;border-radius:10px;text-align:center;font:inherit;font-size:14px;font-weight:500;background:#fff">`;
  const lab = t => `<span style="font-size:12.5px;color:#334155;font-weight:500">${t}</span>`;
  const item = a => { const r = rows[a.id] || {}; const on = !!r.enabled; const fields = []; 
    if (a.type === 'counter') { fields.push(lab('الهدف') + num(a.id, 'target_count', r.target_count, 'الهدف', 1)); fields.push(lab('الحد الأقصى') + num(a.id, 'max_val', r.max_val, 'اختياري', 1)); }
    if (a.type === 'quran') fields.push(lab('أجزاء (٠.٥ = نصف جزء)') + num(a.id, 'target_count', r.target_count, 'العدد', 0.5));
    if (a.day_rule === 'fast') { fields.push(lab('في الأسبوع') + num(a.id, 'per_week', r.per_week, '٠', 1)); fields.push(lab('في الشهر') + num(a.id, 'per_month', r.per_month, '٠', 1)); }
    return `<li data-row="${a.id}" style="border:1px solid ${on ? '#B7E1CE' : '#E2E8F0'};background:${on ? '#EAF6F0' : '#fafafa'};border-radius:14px;padding:12px;display:grid;gap:10px"><label style="display:flex;align-items:center;gap:10px;font-size:15px;font-weight:500;color:#0F172A;cursor:pointer"><input data-sw="${a.id}" data-f="enabled" type="checkbox" ${on ? 'checked' : ''} ${dis} style="width:22px;height:22px;accent-color:#0B7A5A"><span style="flex:1">${esc(a.title)}</span><span style="font-size:12px;font-weight:500;color:#334155">${esc(a.grp || CATS[a.category] || '')}${a.is_active ? '' : ' · موقوف عامًا'}</span></label>${fields.length ? `<div style="display:flex;flex-wrap:wrap;gap:8px 14px;align-items:center">${fields.join('')}</div>` : ''}<input data-sw="${a.id}" data-f="note" value="${esc(r.note || '')}" placeholder="ملاحظة (اختياري)" ${dis} style="height:40px;border:1.5px solid #E2E8F0;border-radius:10px;padding:0 10px;font:inherit;font-size:13px;background:#fff"></li>`; };
  $app.innerHTML = sheikhPage('/sheikh/stages', 'المراحل وأوراد كل مرحلة', `<div style="display:grid;gap:12px"><div style="display:flex;gap:8px;flex-wrap:wrap">${stages.map(x => `<button type="button" data-st="${x.id}" style="border:1.5px solid ${x.id === stg.id ? '#0B7A5A' : '#CBD5E1'};background:${x.id === stg.id ? '#0B7A5A' : '#fff'};color:${x.id === stg.id ? '#fff' : '#095C44'};border-radius:999px;padding:9px 16px;font:inherit;font-size:14px;font-weight:500;cursor:pointer">${esc(x.name)}</button>`).join('')}</div>
<section class="panel"><b style="font-size:15px">${esc(stg.name)}</b><div class="mt" style="margin-top:6px">${ro ? 'عرض فقط للمشرف.' : 'فعّل الورد لهذه المرحلة وعدّل هدفه. كل تغيير يُحفظ تلقائيًا.'}</div>
<div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:10px"><label style="font-size:13px;font-weight:500">اسم المرحلة</label><input id="stn" value="${esc(stg.name)}" ${dis} style="height:42px;border:1.5px solid #CBD5E1;border-radius:10px;padding:0 10px;font:inherit;font-size:14px;min-width:200px"><label style="font-size:13px;font-weight:500">أيام التأهل</label><input id="std" type="number" value="${stg.min_days == null ? '' : stg.min_days}" ${dis} style="height:42px;width:90px;border:1.5px solid #CBD5E1;border-radius:10px;text-align:center;font:inherit;font-size:14px"></div></section>
<ul style="list-style:none;margin:0;padding:0;display:grid;gap:10px">${acts.map(item).join('')}</ul></div>`, 'تحكم كامل في أوراد المراحل', '');
  document.querySelectorAll('[data-st]').forEach(b => b.onclick = () => viewStages(b.dataset.st));
  if (ro) return;
  const sv = async (id, el) => {
    const li = document.querySelector(`[data-row="${id}"]`), g = f => li.querySelector(`[data-f="${f}"]`), nv = f => { const e = g(f); if (!e || e.value === '') return null; return +e.value; };
    const row = { tenant_id: TENANT, stage_id: stg.id, activity_id: id, enabled: g('enabled').checked, target_count: nv('target_count'), max_val: nv('max_val'), per_week: nv('per_week'), per_month: nv('per_month'), note: g('note').value.trim() || null };
    const old = rows[id]; if (old && old.monthly_juz) row.monthly_juz = old.monthly_juz;
    li.style.borderColor = row.enabled ? '#B7E1CE' : '#E2E8F0'; li.style.background = row.enabled ? '#EAF6F0' : '#fafafa';
    try { await api('/rest/v1/stage_wird?on_conflict=stage_id,activity_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: row }); rows[id] = Object.assign(old || {}, row); toast('تم الحفظ'); } catch (e) { toast('تعذّر الحفظ: ' + errAr(e)); }
  };
  document.querySelectorAll('[data-sw]').forEach(el => el.onchange = () => sv(el.dataset.sw, el));
  const sn = async () => { try { await upd('stages', 'id=eq.' + stg.id, { name: document.getElementById('stn').value.trim() || stg.name, min_days: document.getElementById('std').value === '' ? null : +document.getElementById('std').value }); toast('تم الحفظ'); } catch (e) { toast('تعذّر الحفظ: ' + errAr(e)); } };
  document.getElementById('stn').onchange = sn; document.getElementById('std').onchange = sn;
}


boot();

/* ---------- roster (groups, leaders, members) ---------- */
const MARK = { '✅': ['منتظم', '#0B7A5A', '#D3EFE2'], '❌': ['متأخر', '#92400e', '#eef4f3'], '⛔': ['منقطع', '#9a4742', '#f4e1df'] };
async function loadRoster() {
  const [g, m] = await Promise.all([q('roster_groups', 'select=*&order=position'), q('roster_members', 'select=*&order=position')]);
  return { g, m };
}
function rosterHtml(g, m, staff, accts) {
  if (!g.length) return '<div class="rounded-lg border border-background-200 bg-background-50 p-6 text-center text-sm">لا توجد مجموعات بعد.</div>';
  return g.map(gr => {
    const ms = m.filter(x => x.group_id === gr.id), mine = ms.some(x => me && x.user_id === me.id);
    const rows = ms.map(x => {
      const mk = MARK[x.mark], pc = x.fajr_total ? Math.round(x.fajr_done / x.fajr_total * 100) : 0;
      const link = x.user_id ? '<span style="font-size:10px;padding:1px 7px;border-radius:99px;background:#D3EFE2;color:#0B7A5A">مسجّل</span>' : '<span style="font-size:10px;padding:1px 7px;border-radius:99px;background:#f1f5f9;color:#64748b">غير مسجّل</span>';
      return `<li style="padding:11px 14px;border-top:1px solid rgba(0,0,0,.07)"><div style="display:flex;align-items:center;gap:8px;justify-content:space-between"><div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap"><b style="font-size:12.5px">${esc(x.full_name)}</b>${x.is_leader ? '<span style="font-size:10px;padding:1px 7px;border-radius:99px;background:#eef4f3;color:#92400e">قائد</span>' : ''}${link}</div>${mk ? `<span style="font-size:10px;padding:1px 7px;border-radius:99px;background:${mk[2]};color:${mk[1]}">${mk[0]}</span>` : ''}</div>
<div style="margin-top:7px;height:5px;border-radius:9px;background:rgba(0,0,0,.08);overflow:hidden"><div style="height:100%;width:${pc}%;background:#0B7A5A"></div></div><div style="margin-top:4px;font-size:11px;opacity:.65">الفجر: ${n2a(x.fajr_done || 0)} من ${n2a(x.fajr_total || 0)} يومًا</div>
${staff ? `<div style="display:flex;gap:6px;margin-top:8px;align-items:center">${x.user_id ? `<button data-unlink="${x.id}" style="font-size:11px;padding:5px 10px;border-radius:8px;border:1px solid rgba(0,0,0,.15);background:#fff">فك الربط</button>` : `<select data-sel="${x.id}" style="flex:1;font-size:12px;padding:5px;border-radius:8px;border:1px solid rgba(0,0,0,.15);background:#fff"><option value="">ربط بحساب مسجّل…</option>${accts.map(a => `<option value="${a.id}">${esc(a.full_name)}</option>`).join('')}</select><button data-link="${x.id}" style="font-size:11px;padding:5px 10px;border-radius:8px;border:0;background:#0B7A5A;color:#fff">ربط</button>`}<button data-rm="${x.id}" style="font-size:11px;padding:5px 10px;border-radius:8px;border:1px solid #ecc9c6;background:#fff;color:#b0524c">حذف</button></div>` : ''}</li>`;
    }).join('');
    return `<section class="rounded-lg border border-background-200 bg-background-50" style="overflow:hidden;${mine ? 'box-shadow:0 0 0 2px #0B7A5A' : ''}"><div style="padding:12px 14px;background:#f0fdf4;display:flex;justify-content:space-between;align-items:center"><div><b style="font-size:13px">${esc(gr.name)}</b><div style="font-size:12px;opacity:.7;margin-top:2px">القائد: ${esc(gr.leader_name || '—')}</div></div><span style="font-size:11px;opacity:.7">${n2a(ms.length)} أعضاء${mine ? ' · مجموعتك' : ''}</span></div><ul style="list-style:none;margin:0;padding:0">${rows}</ul>${staff ? `<div style="display:flex;gap:6px;padding:10px 14px;border-top:1px solid rgba(0,0,0,.07)"><input data-addn="${gr.id}" placeholder="اسم عضو جديد" style="flex:1;font-size:12px;padding:7px 9px;border-radius:8px;border:1px solid rgba(0,0,0,.15)"><button data-add="${gr.id}" style="font-size:12px;padding:7px 12px;border-radius:8px;border:0;background:#0B7A5A;color:#fff">إضافة</button></div>` : ''}</section>`;
  }).join('');
}
function bindRoster(reload) {
  $app.onclick = async e => {
    const t = e.target.closest('button'); if (!t) return;
    try {
      if (t.dataset.link) { const v = $app.querySelector(`[data-sel="${t.dataset.link}"]`).value; if (!v) return toast('اختر حسابًا'); await upd('roster_members', 'id=eq.' + t.dataset.link, { user_id: v }); }
      else if (t.dataset.unlink) await upd('roster_members', 'id=eq.' + t.dataset.unlink, { user_id: null });
      else if (t.dataset.rm) { if (!confirm('حذف هذا العضو من القائمة؟')) return; await del('roster_members', 'id=eq.' + t.dataset.rm); }
      else if (t.dataset.add) { const i = $app.querySelector(`[data-addn="${t.dataset.add}"]`), n = i.value.trim(); if (!n) return; await ins('roster_members', { tenant_id: TENANT, group_id: t.dataset.add, full_name: n, position: 99 }); }
      else return;
      reload();
    } catch (er) { toast(errAr(er)); }
  };
}
async function viewRosterGroup() {
  await loadMeCtx();
  const { g, m } = await loadRoster();
  draw(`<div class="space-y-4 md:space-y-5"><div><h1 style="font-size:16px;font-weight:500">مجموعتي</h1><p style="font-size:12px;opacity:.7;margin-top:2px">المجموعات وقادتها وأعضاؤها. الأرقام من قائمة الفجر، ١١ جمادى الآخرة ١٤٤٨.</p></div>${rosterHtml(g, m, false, [])}</div>`);
}
async function viewSheikhRoster() {
  const [{ g, m }, accts] = await Promise.all([loadRoster(), q('profiles', 'select=id,full_name&role=eq.member&order=full_name')]);
  const used = new Set(m.map(x => x.user_id).filter(Boolean)), free = accts.filter(a => !used.has(a.id));
  $app.innerHTML = sheikhPage('/sheikh/roster', 'المجموعات', `<div class="space-y-4" style="display:grid;gap:14px"><p style="font-size:12px;opacity:.7;margin:0">كل اسم هنا يُربط تلقائيًا بحسابه عند التسجيل إذا تطابق الاسم، أو اربطه يدويًا من القائمة. الشيخ غير مضاف لهذه المجموعات.</p>${rosterHtml(g, m, true, free)}</div>`);
  bindRoster(viewSheikhRoster);
}

function viewNewPassword() {
  $app.innerHTML = authShell(`<form class="card" id="f"><h3 style="margin:0">كلمة مرور جديدة</h3><label>كلمة المرور الجديدة (٦ حروف على الأقل)</label><input name="p" type="password" minlength="6" required dir="ltr" autocomplete="new-password"><div class="err" id="e"></div><button class="btn block">حفظ</button></form>`);
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const e = document.getElementById('e');
    try { await api('/auth/v1/user', { method: 'PUT', body: { password: new FormData(ev.target).get('p') } }); window.__recovery = false; toast('تم تغيير كلمة المرور'); go('/'); render(); } catch (er) { e.textContent = errAr(er); }
  };
}

/* ---------- sheikh area, Readdy layout ---------- */
const SP_CSS = `<style>
.sp{font-family:var(--font-body);padding-bottom:24px;color:oklch(var(--foreground-900))}.sp *{box-sizing:border-box}
.sp .hd{display:flex;flex-direction:column;gap:10px}.sp .hd h1{font-family:var(--font-heading);font-size:17.5px;font-weight:500;margin:0;color:oklch(var(--foreground-950))}
.sp .hd p{font-size:12px;margin:4px 0 0;color:oklch(var(--foreground-500));line-height:1.7}
.sp .btn0{display:inline-flex;align-items:center;gap:6px;align-self:flex-start;white-space:nowrap;border-radius:6px;border:1px solid oklch(var(--background-300));background:oklch(var(--background-50));padding:6px 12px;font:inherit;font-size:11.5px;color:oklch(var(--foreground-700));cursor:pointer}
.sp .btn1{display:inline-flex;align-items:center;justify-content:center;gap:6px;white-space:nowrap;border-radius:6px;border:0;background:oklch(var(--primary-700));padding:8px 14px;font:inherit;font-size:11.5px;font-weight:500;color:#fff;cursor:pointer;text-decoration:none}
.sp .btn1.red{background:#b0524c}.sp .btn1.sec{background:transparent;color:oklch(var(--primary-800));border:1px solid oklch(var(--primary-300))}
.sp .chips{display:flex;gap:8px;overflow-x:auto;padding:12px 0 2px;scrollbar-width:none}.sp .chips::-webkit-scrollbar{display:none}
.sp .chip{flex:none;padding:6px 13px;border-radius:99px;border:1px solid oklch(var(--background-300));background:oklch(var(--background-50));font-size:12px;white-space:nowrap;text-decoration:none;color:oklch(var(--foreground-700))}
.sp .chip.on{background:oklch(var(--primary-800));color:#fff;border-color:transparent}
.sp .tiles{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px}
.sp .tile{border-radius:12px;border:1px solid oklch(var(--background-200));background:oklch(var(--background-50));padding:14px}
.sp .ti{display:flex;width:32px;height:32px;align-items:center;justify-content:center;border-radius:6px;background:oklch(var(--primary-100));color:oklch(var(--primary-700));font-size:12.5px}
.sp .ti.a{background:oklch(var(--accent-100));color:oklch(var(--accent-900))}.sp .ti.b{background:oklch(var(--secondary-100));color:oklch(var(--secondary-900))}
.sp .tile b{display:block;margin-top:8px;font-size:17.5px;font-weight:500;line-height:1;color:oklch(var(--foreground-950))}.sp .tile span.l{display:block;margin-top:6px;font-size:10.5px;color:oklch(var(--foreground-500))}
.sp .panel{margin-top:16px;border-radius:12px;border:1px solid oklch(var(--background-200));background:oklch(var(--background-50));padding:14px}
.sp .it{width:100%;border-radius:6px;border:1px solid oklch(var(--background-300));background:oklch(var(--background-50));padding:9px 12px;font:inherit;font-size:12px;color:oklch(var(--foreground-900))}
.sp .it:focus{outline:1px solid oklch(var(--primary-300));border-color:oklch(var(--primary-400))}
.sp .pills{display:flex;gap:6px;overflow-x:auto;margin-top:10px;scrollbar-width:none}
.sp .pl{flex:none;display:flex;align-items:center;gap:6px;border-radius:99px;border:1px solid oklch(var(--background-300));background:oklch(var(--background-50));padding:6px 12px;font:inherit;font-size:11px;color:oklch(var(--foreground-600));cursor:pointer}
.sp .pl.on{background:oklch(var(--primary-700));border-color:oklch(var(--primary-700));color:#fff}
.sp .cnt{margin:12px 0 0;font-size:11px;color:oklch(var(--foreground-500))}
.sp .cd{display:block;margin-top:10px;border-radius:12px;border:1px solid oklch(var(--background-200));background:oklch(var(--background-50));padding:14px;text-decoration:none;color:inherit}
.sp .rw{display:flex;align-items:center;justify-content:space-between;gap:8px}
.sp .av{display:flex;flex:none;width:38px;height:38px;align-items:center;justify-content:center;border-radius:99px;background:oklch(var(--primary-100));color:oklch(var(--primary-800));font-family:var(--font-heading);font-weight:500;font-size:12.5px}
.sp .nm{font-size:12.5px;font-weight:500;color:oklch(var(--foreground-950))}.sp .mt{font-size:11px;color:oklch(var(--foreground-500));margin-top:2px}
.sp .bd{display:inline-block;border-radius:99px;padding:2px 9px;font-size:10.5px;background:oklch(var(--primary-100));color:oklch(var(--primary-800))}.sp .bd.w{background:oklch(var(--accent-100));color:oklch(var(--accent-900))}.sp .bd.r{background:#f4e1df;color:#9a4742}
.sp .em{margin-top:10px;border-radius:12px;border:1px dashed oklch(var(--background-300));background:oklch(var(--background-50));padding:30px 16px;text-align:center}
.sp .em i{display:flex;margin:0 auto;width:44px;height:44px;align-items:center;justify-content:center;border-radius:99px;background:oklch(var(--background-100));color:oklch(var(--foreground-500));font-size:16px}
.sp .em p{margin:10px 0 0;font-size:12px;font-weight:500}.sp .em small{display:block;margin-top:4px;font-size:11px;color:oklch(var(--foreground-500))}
.sp label{display:block;font-size:11.5px;font-weight:500;margin:12px 0 5px}.sp .err{color:#b0524c;font-size:12px;margin-top:8px}
.sp h3{font-size:12.5px;font-family:var(--font-heading);margin:18px 0 0}
.sp .tw{overflow-x:auto;margin-top:12px;border-radius:12px;border:1px solid oklch(var(--background-200))}
.sp table.rp{border-collapse:collapse;width:100%;font-size:11.5px;background:#fff}
.sp table.rp th{background:oklch(var(--primary-800));color:#fff;padding:8px 6px;font-weight:500;white-space:nowrap;border:1px solid oklch(var(--primary-900))}
.sp table.rp td{padding:7px 6px;text-align:center;border:1px solid oklch(var(--background-200))}
.sp table.rp td.dy{background:oklch(var(--background-100));font-weight:500;white-space:nowrap}
.sp td.ok{background:#D3EFE2;color:#0B7A5A;font-weight:500}.sp td.no{background:#f4e1df;color:#9a4742;font-weight:500}.sp td.na{color:#94a3b8}
</style>`;
function sheikhTabs(a) {
  const l = [['/sheikh', 'الرئيسية'], ['/sheikh/reports', 'التقارير'], ['/sheikh/stages', 'المراحل'], ['/sheikh/members', 'الأعضاء'], ['/sheikh/roster', 'المجموعات'], ['/sheikh/requests', 'الطلبات'], ['/sheikh/promotions', 'الترقيات'], ['/sheikh/wird', 'الأوراد']].filter(x => !(x[0] === '/sheikh/wird' && me && me.role === 'supervisor'));
  return '<div class="chips">' + l.map(([p, t]) => `<a class="chip ${a === p ? 'on' : ''}" href="#${p}">${p === '/sheikh/reports' ? '<i class="ri-file-chart-line" style="margin-left:4px"></i>' : ''}${t}</a>`).join('') + '</div>';
}
const sheikhPage = (a, title, body, sub, extra) => shell(`${SP_CSS}<div class="sp"><header class="hd"><div><h1>${title}</h1><p>${sub || 'مساحة الشيخ'}</p></div>${extra === undefined ? '<button class="btn0" id="rfb"><i class="ri-refresh-line"></i>تحديث</button>' : extra}</header>${sheikhTabs(a)}${body}</div>`);
const bindRefresh = fn => { const b = document.getElementById('rfb'); if (b) b.onclick = () => fn(); };
const emptyBox = (ic, t, s) => `<div class="em"><i class="${ic}"></i><p>${t}</p><small>${s || ''}</small></div>`;
const tile = (ic, cls, n, l) => `<div class="tile"><span class="ti ${cls}"><i class="${ic}"></i></span><b>${n2a(n)}</b><span class="l">${l}</span></div>`;
const ini = n => (String(n || '؟').trim()[0] || '؟');

async function viewMembers() {
  const [members, groups, stages] = await Promise.all([q('profiles', 'select=*&role=eq.member&order=created_at.desc'), q('tarbiyah_groups', 'select=id,name'), q('stages', 'select=id,name&order=order_index')]);
  const gn = id => (groups.find(g => g.id === id) || {}).name || '—', sn = id => (stages.find(s => s.id === id) || {}).name || '—';
  const stp = { active: ['نشط', ''], pending: ['معلّق', 'w'], suspended: ['موقوف', 'r'], archived: ['مؤرشف', 'r'] };
  let fq = '', fs = 'all', fl = 'all';
  const week = Date.now() - 7 * 864e5;
  const paint = () => {
    const list = members.filter(m => (!fq || (m.full_name + ' ' + (m.email || '')).toLowerCase().includes(fq)) && (fs === 'all' || m.stage_id === fs) && (fl === 'all' || (fl === 'follow' && (!m.last_active_at || new Date(m.last_active_at) < week)) || (fl === 'pending' && m.status === 'pending')));
    document.getElementById('cnt').innerHTML = `عرض <b>${n2a(list.length)}</b> من أصل <b>${n2a(members.length)}</b> عضو`;
    document.getElementById('lst').innerHTML = list.length ? list.map(m => { const st = stp[m.status] || ['—', '']; return `<a class="cd" href="#/sheikh/member/${m.id}"><div class="rw"><div class="rw" style="justify-content:flex-start;gap:10px"><span class="av">${esc(ini(m.full_name))}</span><div><div class="nm">${esc(m.full_name)}</div><div class="mt">${({ man: 'رجل', woman: 'امرأة', child: 'طفل' })[m.audience] || '<span style="color:#b45309">فئة غير محددة</span>'} · ${esc(gn(m.group_id))}</div></div></div><span class="bd ${st[1]}">${st[0]}</span></div><div class="rw" style="margin-top:10px;font-size:11px;color:oklch(var(--foreground-500))"><span><i class="ri-medal-line"></i> ${esc(sn(m.stage_id))}</span><span>آخر نشاط: ${m.last_active_at ? new Date(m.last_active_at).toLocaleDateString('ar-EG') : '—'}</span></div></a>`; }).join('') : emptyBox('ri-team-line', 'لا يوجد أعضاء مطابقون', 'جرّب تعديل البحث أو اختيار مرحلة أخرى.');
    document.querySelectorAll('[data-fl]').forEach(b => b.classList.toggle('on', b.dataset.fl === fl));
  };
  $app.innerHTML = sheikhPage('/sheikh/members', 'أعضاء الحلقة', `<section class="panel" style="margin-top:14px"><div style="position:relative"><i class="ri-search-line" style="position:absolute;right:12px;top:50%;transform:translateY(-50%);font-size:12.5px;opacity:.5"></i><input class="it" id="sq" type="search" placeholder="ابحث بالاسم أو البريد…" style="padding-right:36px"></div><select class="it" id="ss" style="margin-top:10px"><option value="all">كل المراحل</option>${stages.map(s => `<option value="${s.id}">${esc(s.name)}</option>`).join('')}</select><div class="pills"><button class="pl on" data-fl="all"><i class="ri-team-line"></i>كل الأعضاء</button><button class="pl" data-fl="follow"><i class="ri-alarm-warning-line"></i>يحتاجون متابعة</button><button class="pl" data-fl="pending"><i class="ri-time-line"></i>بانتظار الاعتماد</button></div></section><p class="cnt" id="cnt"></p><div id="lst"></div>`, 'تابع مدة كل عضو في مرحلته، وآخر نشاط له، وملاحظات المتابعة التربوية.');
  document.getElementById('sq').oninput = e => { fq = e.target.value.trim().toLowerCase(); paint(); };
  document.getElementById('ss').onchange = e => { fs = e.target.value; paint(); };
  document.querySelectorAll('[data-fl]').forEach(b => b.onclick = () => { fl = b.dataset.fl; paint(); });
  bindRefresh(viewMembers); paint();
}

async function viewRequests() {
  const reqs = await q('membership_requests', 'select=*&order=created_at.desc&limit=60');
  const pend = reqs.filter(r => r.status === 'pending'), rest = reqs.filter(r => r.status !== 'pending');
  const ap = reqs.filter(r => r.status === 'approved').length, rj = reqs.filter(r => r.status === 'rejected').length;
  const card = (r, act) => `<div class="cd"><div class="rw"><div class="rw" style="justify-content:flex-start;gap:10px"><span class="av">${esc(ini(r.full_name))}</span><div><div class="nm">${esc(r.full_name)}</div><div class="mt" dir="ltr" style="text-align:right">${esc(r.email)}</div></div></div><span class="bd ${r.status === 'pending' ? 'w' : r.status === 'approved' ? '' : 'r'}">${{ pending: 'معلّق', approved: 'مقبول', rejected: 'مرفوض' }[r.status]}</span></div><div class="mt" style="margin-top:8px">${CATEGORY[r.category] || ''} · ${esc(r.group_name || 'بدون حلقة')}</div>${r.note ? `<div class="mt" style="margin-top:6px;color:inherit">${esc(r.note)}</div>` : ''}${act ? `<div class="rw" style="margin-top:12px;gap:8px"><button class="btn1" style="flex:1" data-ok="${r.id}"><i class="ri-check-line"></i>قبول</button><button class="btn1 red" style="flex:1" data-no="${r.id}"><i class="ri-close-line"></i>رفض</button></div>` : ''}</div>`;
  $app.innerHTML = sheikhPage('/sheikh/requests', 'طلبات العضوية', `<section class="tiles">${tile('ri-time-line', 'a', pend.length, 'بانتظار المراجعة')}${tile('ri-user-follow-line', '', ap, 'طلبات معتمدة')}${tile('ri-close-circle-line', 'b', rj, 'طلبات مرفوضة')}${tile('ri-file-list-3-line', 'b', reqs.length, 'إجمالي الطلبات')}</section>${pend.length ? pend.map(r => card(r, true)).join('') : emptyBox('ri-checkbox-circle-line', 'لا توجد طلبات معلّقة', 'ستظهر هنا طلبات الانضمام الجديدة.')}${rest.length ? '<h3>الطلبات السابقة</h3>' + rest.map(r => card(r, false)).join('') : ''}`, 'راجع طلبات الانضمام واعتمدها لتفعيل حساب المتربّي في مرحلته التمهيدية.');
  bindRefresh(viewRequests);
  const act = async (id, ok) => {
    const r = reqs.find(x => x.id === id);
    try {
      await upd('membership_requests', 'id=eq.' + id, { status: ok ? 'approved' : 'rejected', reviewed_by: me.id, reviewed_at: new Date().toISOString() });
      if (r.user_id) {
        if (ok) { await upd('profiles', 'id=eq.' + r.user_id, { status: 'active', sheikh_id: me.id, group_id: r.group_id }); await rpc('start_member_stage', { p_member_id: r.user_id }).catch(() => { }); }
        else await upd('profiles', 'id=eq.' + r.user_id, { status: 'archived' });
      }
      toast(ok ? 'تم قبول العضو' : 'تم الرفض'); viewRequests();
    } catch (e) { toast(errAr(e)); }
  };
  $app.querySelectorAll('[data-ok]').forEach(b => b.onclick = () => act(b.dataset.ok, true));
  $app.querySelectorAll('[data-no]').forEach(b => b.onclick = () => act(b.dataset.no, false));
}

async function viewPromotions() {
  const [members, stages, promos] = await Promise.all([q('profiles', 'select=id,full_name,stage_id&role=eq.member&status=eq.active'), q('stages', 'select=*&order=order_index'), q('promotions', 'select=*&order=created_at.desc&limit=30')]);
  const byId = Object.fromEntries(stages.map(s => [s.id, s])), mById = Object.fromEntries(members.map(m => [m.id, m]));
  const mon = new Date(); mon.setDate(1); mon.setHours(0, 0, 0, 0);
  const thisMonth = promos.filter(p => new Date(p.created_at) >= mon).length;
  const cand = members.filter(m => byId[m.stage_id] && stages.find(s => s.order_index > byId[m.stage_id].order_index)).length;
  $app.innerHTML = sheikhPage('/sheikh/promotions', 'الترقيات والمراحل', `<section class="tiles">${tile('ri-arrow-up-double-line', 'a', cand, 'يمكن ترقيتهم')}${tile('ri-calendar-check-line', '', thisMonth, 'ترقيات هذا الشهر')}${tile('ri-history-line', 'b', promos.length, 'إجمالي الترقيات')}${tile('ri-team-line', 'b', members.length, 'أعضاء نشطون')}</section>
${members.length ? members.map(m => { const cur = byId[m.stage_id], next = cur ? stages.find(s => s.order_index > cur.order_index) : null; return `<div class="cd"><div class="rw"><div class="rw" style="justify-content:flex-start;gap:10px"><span class="av">${esc(ini(m.full_name))}</span><div class="nm">${esc(m.full_name)}</div></div><span class="bd">${esc(cur ? cur.name : 'بدون مرحلة')}</span></div>${cur ? (next ? `<button class="btn1" style="width:100%;margin-top:12px" data-p="${m.id}" data-to="${next.id}"><i class="ri-arrow-up-double-line"></i>اعتماد الترقية إلى «${esc(next.name)}»</button>` : '<div class="mt" style="margin-top:10px">أعلى مرحلة</div>') : `<button class="btn1 sec" style="width:100%;margin-top:12px" data-s="${m.id}">بدء المرحلة الأولى</button>`}</div>`; }).join('') : emptyBox('ri-arrow-up-double-line', 'لا يوجد أعضاء نشطون', 'تظهر الترقيات بعد تفعيل الأعضاء.')}
<h3>سجل الترقيات</h3>${promos.length ? promos.map(p => `<div class="cd" style="font-size:12px">${esc((mById[p.member_id] || {}).full_name || 'عضو')}: ${esc((byId[p.from_stage_id] || {}).name || '—')} ← ${esc((byId[p.to_stage_id] || {}).name || '—')}<div class="mt">${new Date(p.created_at).toLocaleDateString('ar-EG')}</div></div>`).join('') : emptyBox('ri-history-line', 'لا توجد ترقيات بعد', '')}`, 'راجع الأعضاء المستوفين لمدة مراحلهم، واعتمد انتقالهم بعد التثبّت من حالهم.');
  bindRefresh(viewPromotions);
  $app.querySelectorAll('[data-p]').forEach(b => b.onclick = async () => { try { await rpc('approve_stage_promotion', { p_member_id: b.dataset.p, p_to_stage_id: b.dataset.to }); toast('تمت الترقية'); viewPromotions(); } catch (e) { toast(errAr(e)); } });
  $app.querySelectorAll('[data-s]').forEach(b => b.onclick = async () => { try { await rpc('start_member_stage', { p_member_id: b.dataset.s }); toast('تم'); viewPromotions(); } catch (e) { toast(errAr(e)); } });
}

async function viewWirdMgmt(editId) {
  const [acts, stg] = await Promise.all([q('wird_activities', 'select=*&order=order_index.asc,created_at.asc'), q('stages', 'select=id,name&order=order_index')]);
  const e = acts.find(a => a.id === editId) || { type: 'toggle', category: 'worship', is_active: true, order_index: acts.length + 1, quran_unit: 'juz', quran_parts: 1 };
  const tl = { toggle: 'زر (تم / تراجع)', counter: 'عدّاد', quran: 'قرآن (أجزاء)' };
  const on = acts.filter(a => a.is_active).length;
  $app.innerHTML = sheikhPage('/sheikh/wird', 'إدارة أوراد الحلقة', `<section class="tiles">${tile('ri-list-check-2', '', acts.length, 'إجمالي الأوراد')}${tile('ri-checkbox-circle-line', '', on, 'المفعّلة اليوم')}${tile('ri-pause-circle-line', 'a', acts.length - on, 'المعطّلة')}${tile('ri-book-open-line', 'b', acts.filter(a => a.type === 'quran').length, 'أوراد قرآن')}</section>
<form class="panel" id="f"><h3 style="margin:0">${editId ? 'تعديل ورد' : 'إضافة ورد'}</h3>
<label>العنوان</label><input class="it" name="title" required value="${esc(e.title || '')}"><label>الوصف</label><input class="it" name="description" value="${esc(e.description || '')}">
<label>نوع التسجيل</label><select class="it" name="type" id="ty">${Object.entries(tl).map(([k, v]) => `<option value="${k}" ${e.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
<label>التصنيف</label><select class="it" name="category">${Object.entries(CATS).map(([k, v]) => `<option value="${k}" ${e.category === k ? 'selected' : ''}>${v}</option>`).join('')}</select>
<div id="cn"><label>الهدف (للعدّاد)</label><input class="it" name="target_count" type="number" min="1" value="${e.target_count || ''}"><label>الوحدة (مثال: مرة، ساعة)</label><input class="it" name="target_unit" value="${esc(e.target_unit || '')}"></div>
<div id="qn"><label>وحدة القرآن</label><select class="it" name="quran_unit"><option value="juz" ${e.quran_unit === 'juz' ? 'selected' : ''}>جزء</option><option value="pages" ${e.quran_unit === 'pages' ? 'selected' : ''}>صفحة</option></select><label>العدد اليومي</label><input class="it" name="quran_parts" type="number" min="1" value="${e.quran_parts || 1}"></div>
<label>المرحلة (اتركها «كل المراحل» للورد العام)</label><select class="it" name="stage_id"><option value="">كل المراحل</option>${stg.map(x => `<option value="${x.id}" ${e.stage_id === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select><label>الترتيب</label><input class="it" name="order_index" type="number" value="${e.order_index}"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" name="is_active" style="width:auto" ${e.is_active ? 'checked' : ''}> مفعّل</label>
<div class="err" id="er"></div><div class="rw" style="margin-top:12px;gap:8px"><button class="btn1" style="flex:1"><i class="ri-add-line"></i>${editId ? 'حفظ' : 'إضافة ورد'}</button>${editId ? '<button type="button" class="btn0" id="cx">إلغاء</button>' : ''}</div></form>
<h3>الأوراد الحالية</h3>${acts.length ? acts.map(a => `<div class="cd"><div class="rw"><div><div class="nm">${esc(a.title)}</div><div class="mt">${CATS[a.category]}${a.stage_id ? ' · ' + esc((stg.find(x => x.id === a.stage_id) || {}).name || '') : ' · كل المراحل'}${a.type === 'counter' ? ' · الهدف ' + n2a(a.target_count || 0) + ' ' + esc(a.target_unit || '') : ''}${a.type === 'quran' ? ' · ' + n2a(a.quran_parts) + (a.quran_unit === 'pages' ? ' صفحة' : ' جزء') : ''}</div></div><span class="bd ${a.is_active ? '' : 'w'}">${a.is_active ? tl[a.type] : 'معطّل'}</span></div><div class="rw" style="margin-top:10px;gap:8px;justify-content:flex-start"><button class="btn0" data-e="${a.id}"><i class="ri-edit-line"></i>تعديل</button><button class="btn0" style="color:#b0524c;border-color:#ecc9c6" data-d="${a.id}"><i class="ri-delete-bin-line"></i>حذف</button></div></div>`).join('') : emptyBox('ri-list-check-2', 'لا توجد أوراد', 'أضف أول ورد من النموذج أعلاه.')}`, 'اعتمد الأوراد اليومية لأعضاء حلقتك: إتمام بسيط، عدّاد بهدف يومي، أو ورد قرآن بأجزاء منفصلة.');
  bindRefresh(() => viewWirdMgmt());
  const sync = () => { const t = document.getElementById('ty').value; document.getElementById('cn').hidden = t !== 'counter'; document.getElementById('qn').hidden = t !== 'quran'; }; document.getElementById('ty').onchange = sync; sync();
  if (editId) document.getElementById('cx').onclick = () => viewWirdMgmt();
  document.getElementById('f').onsubmit = async ev => {
    ev.preventDefault(); const f = new FormData(ev.target), t = f.get('type');
    const row = { title: f.get('title').trim(), description: f.get('description').trim() || null, type: t, category: f.get('category'), order_index: +f.get('order_index') || 0, is_active: f.get('is_active') === 'on', target_count: t === 'counter' ? (+f.get('target_count') || 1) : null, target_unit: t === 'counter' ? (f.get('target_unit').trim() || null) : null, quran_unit: t === 'quran' ? f.get('quran_unit') : null, quran_parts: t === 'quran' ? (+f.get('quran_parts') || 1) : null, updated_at: new Date().toISOString() };
    try { if (editId) await upd('wird_activities', 'id=eq.' + editId, row); else await ins('wird_activities', { ...row, tenant_id: TENANT, icon: 'ri-checkbox-circle-line' }); toast('تم الحفظ'); viewWirdMgmt(); } catch (er) { document.getElementById('er').textContent = errAr(er); }
  };
  $app.querySelectorAll('[data-e]').forEach(b => b.onclick = () => { viewWirdMgmt(b.dataset.e); window.scrollTo(0, 0); });
  $app.querySelectorAll('[data-d]').forEach(b => b.onclick = async () => { if (!confirm('حذف النشاط وكل تسجيلاته؟ يمكنك تعطيله بدل الحذف.')) return; try { await del('wird_activities', 'id=eq.' + b.dataset.d); toast('تم الحذف'); viewWirdMgmt(); } catch (er) { toast(errAr(er)); } });
}

const hubTile = (h, ic, t, sub) => `<a href="#${h}" style="display:flex;flex-direction:column;align-items:center;gap:6px;text-align:center;padding:16px 8px;border:1.5px solid #CBD5E1;border-radius:16px;background:#fff;text-decoration:none;color:#0F172A"><span style="width:52px;height:52px;border-radius:14px;background:#EAF6F0;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:24px"><i class="${ic}"></i></span><b style="font-size:15px">${t}</b><span style="font-size:12.5px;color:#334155;line-height:1.5">${sub}</span></a>`;
function hubGrid() { return `<section class="panel hubw"><h2 style="margin:0 0 4px;font-size:18.5px;color:#0F172A">الإدارة والبناء</h2><p class="mt" style="margin:0 0 12px">كل التعديلات في مكان واحد. اضغط على ما تريد تعديله.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px">${hubTile('/sheikh/stages', 'ri-stairs-line', 'المراحل', 'أوراد كل مرحلة وأهدافها')}${me.role === 'supervisor' ? '' : hubTile('/sheikh/wird', 'ri-list-check-2', 'الأوراد', 'إضافة وتعديل الأوراد')}${hubTile('/sheikh/members', 'ri-team-line', 'الأعضاء', 'بيانات الأعضاء وملاحظاتهم')}${hubTile('/sheikh/roster', 'ri-group-2-line', 'المجموعات', 'الحلقات والأسر')}${hubTile('/sheikh/requests', 'ri-user-add-line', 'الطلبات', 'طلبات الانضمام')}${hubTile('/sheikh/promotions', 'ri-medal-line', 'الترقيات', 'ترقية الأعضاء بين المراحل')}${hubTile('/sheikh/reports', 'ri-table-line', 'الجداول', 'متابعة الأعضاء والتقارير')}</div></section>`; }
async function viewSheikh() {
  const [roster, reqs, acts, logs] = await Promise.all([
    q('roster_members', 'select=id,full_name,user_id,group_id&order=position'),
    q('membership_requests', 'select=id&status=eq.pending'), loadActivities(), q('wird_logs', `select=member_id,completed&log_date=eq.${today()}&completed=eq.true`)]);
  const members = roster.map(r => ({ id: r.id, uid: r.user_id || null, full_name: r.full_name }));
  const per = {}; logs.forEach(l => per[l.member_id] = (per[l.member_id] || 0) + 1);
  const logged = members.filter(m => m.uid && per[m.uid]).length, full = members.filter(m => m.uid && acts.length && per[m.uid] >= acts.length).length;
  $app.innerHTML = sheikhPage('/sheikh', window.__home ? 'المتابعة اليومية' : 'الإدارة والبناء', `${hubGrid()}<section class="tiles" style="margin-top:14px">${tile('ri-team-line', '', members.length, 'أعضاء نشطون')}${tile('ri-time-line', 'a', reqs.length, 'طلبات معلّقة')}${tile('ri-edit-line', 'b', logged, 'سجّلوا اليوم')}${tile('ri-checkbox-circle-line', '', full, 'أكملوا الورد كاملًا')}</section>
<section class="panel"><b style="font-size:12.5px">التزام اليوم</b>${members.length ? members.map(m => { const c = m.uid ? (per[m.uid] || 0) : 0; const inner = `<span style="font-size:12px">${esc(m.full_name)}</span><span class="bd ${c ? '' : 'w'}">${n2a(c)} / ${n2a(acts.length)}</span>`; return m.uid ? `<a class="rw" style="padding:10px 0;border-top:1px solid oklch(var(--background-200));text-decoration:none;color:inherit;margin-top:6px" href="#/sheikh/member/${m.uid}">${inner}</a>` : `<div class="rw" style="padding:10px 0;border-top:1px solid oklch(var(--background-200));margin-top:6px">${inner}</div>`; }).join('') : emptyBox('ri-team-line', 'لا يوجد أعضاء مفعّلون بعد', '')}</section>`, 'ملخص حلقتك اليوم.');
  bindRefresh(viewSheikh);
}
async function viewMember(id) {
  const [p, fams, notes] = await Promise.all([q('profiles', 'select=*&id=eq.' + id), q('families', 'select=id,name&order=name'), q('member_notes', `select=*&member_id=eq.${id}&order=created_at.desc`)]);
  const m = p[0]; if (!m) return go('/sheikh/members');
  $app.innerHTML = sheikhPage('/sheikh/members', esc(m.full_name), `<section class="panel"><div class="mt" style="margin:0">${esc(m.email)} · ${CATEGORY[m.category] || ''}</div></section><section class="panel"><b style="font-size:12.5px">الفئة والأسرة والدور</b><div class="mt">يحدّدها الشيخ أو المشرف. العضو غير المحدَّد لا يراه إلا الشيخ والمشرفون.</div><label>الفئة</label><select class="it" id="au"><option value="">غير محدد</option><option value="man" ${m.audience === 'man' ? 'selected' : ''}>رجل</option><option value="woman" ${m.audience === 'woman' ? 'selected' : ''}>امرأة</option><option value="child" ${m.audience === 'child' ? 'selected' : ''}>طفل</option></select><label>الأسرة</label><select class="it" id="fa"><option value="">بدون أسرة</option>${fams.map(f => `<option value="${f.id}" ${m.family_id === f.id ? 'selected' : ''}>${esc(f.name)}</option>`).join('')}<option value="__new">+ أسرة جديدة…</option></select>${me.role !== 'member' && me.role !== 'supervisor' ? `<label>الدور</label><select class="it" id="ro"><option value="member" ${m.role === 'member' ? 'selected' : ''}>عضو</option><option value="supervisor" ${m.role === 'supervisor' ? 'selected' : ''}>مشرف</option></select>` : ''}<button class="btn1" id="sv" style="margin-top:12px">حفظ</button></section><section class="panel"><div class="lg" id="cal"></div></section>
<section class="panel"><b style="font-size:12.5px">ملاحظات الشيخ</b><form id="nf"><textarea class="it" name="b" rows="2" required placeholder="اكتب ملاحظة…" style="margin-top:10px"></textarea><button class="btn1" style="margin-top:8px">إضافة</button></form>${notes.map(n => `<div style="border-top:1px solid oklch(var(--background-200));margin-top:10px;padding-top:8px"><div style="font-size:12px">${esc(n.body)}</div><div class="mt">${esc(n.author_name || '')} · ${new Date(n.created_at).toLocaleDateString('ar-EG')}</div></div>`).join('')}</section>`, 'متابعة العضو', '');
  const n = new Date(); renderCal(document.getElementById('cal'), id, { y: n.getFullYear(), m: n.getMonth(), sel: null });
  document.getElementById('nf').onsubmit = async ev => { ev.preventDefault(); try { await ins('member_notes', { tenant_id: TENANT, member_id: id, author_id: me.id, author_name: me.full_name, body: new FormData(ev.target).get('b').trim() }); toast('تمت الإضافة'); viewMember(id); } catch (e) { toast(errAr(e)); } };
}

/* ---------- reports ---------- */
const DAYN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

/* ---------- reports v2 (sheet-style) ---------- */
const HJ = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric' });
const hjDay = d => +HJ.format(d).replace(/\D/g, '');
const hjTitle = d => new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { month: 'long', year: 'numeric' }).format(d).replace(/\s?هـ$/, '');
const RPCSS = `<style>
.rv .tw{max-height:72vh;overflow:auto;border-radius:14px;border:1px solid #E2E8F0;background:#fff}
.rv table.rp{border-collapse:separate;border-spacing:0;width:100%;font-size:12px}
.rv table.rp th{position:sticky;top:0;z-index:2;background:#0B7A5A;color:#fff;padding:8px 6px;font-weight:500;white-space:nowrap;border-left:1px solid #1f7a45}
.rv table.rp thead tr:nth-child(2) th{top:33px;background:#1f7a45}
.rv table.rp th.g{background:#095C44}
.rv table.rp td{padding:6px 4px;text-align:center;border-bottom:1px solid #e8efe5;border-left:1px solid #eef3ec;min-width:44px}
.rv table.rp tr:nth-child(even) td{background:#f8fbf6}
.rv table.rp td:first-child,.rv table.rp th:first-child{position:sticky;right:0;z-index:3;min-width:84px;font-weight:500;background:#EAF6F0;color:#0F172A;border-left:2px solid #cfe0c9}
.rv table.rp th:first-child{background:#095C44;color:#fff;z-index:4}
.rv td.fr:first-child,.rv td.fr{background:#EAF6F0!important}
.rv td.ok{color:#0B7A5A;font-weight:500}.rv td.no{color:#94A3B8;background:transparent!important}.rv td.na{color:#cbd5c8}
.rv td.pk{background:transparent!important}.rv td small{display:block;font-size:10px;color:#475569;font-weight:500}
.rv tr.sm td{background:#EAF6F0!important;font-weight:500;color:#0F172A}
</style>`;
async function viewReportsTbl(st) {
  st = st || window.__rp || { mode: 'member', member: '', days: 'm', view: 'table' }; window.__rp = st;
  let [members, acts0, swRows] = await Promise.all([q('profiles', 'select=id,full_name,stage_id,role&status=eq.active&order=full_name'), q('wird_activities', 'select=*&is_active=eq.true&order=order_index.asc'), q('stage_wird', 'select=*&limit=2000')]);
  { const only = members.filter(m => m.role === 'member'); if (only.length) members = only; }
  const FR = 'وليمة الجمعة';
  const mainActs = acts0.filter(a => a.grp !== FR), friActs = acts0.filter(a => a.grp === FR);
  const sw = {}; swRows.forEach(r => sw[r.stage_id + '|' + r.activity_id] = r);
  const stOf = uid => (members.find(m => m.id === uid) || {}).stage_id;
  const ov = (uid, a) => sw[stOf(uid) + '|' + a.id];
  const enabled = (uid, a) => { const sid = stOf(uid); if (!sid || !swRows.length) return true; const r = ov(uid, a); return r ? r.enabled : false; };
  const tdy = new Date(); tdy.setHours(12, 0, 0, 0);
  let dates = [];
  if (st.from && st.to && st.from <= st.to) { for (let d = new Date(st.from + 'T12:00:00'); ymd(d) <= st.to && dates.length < 62; d.setDate(d.getDate() + 1)) dates.push(new Date(d)); }
  else if (st.days === 'm') { const h = hjDay(tdy), s0 = new Date(tdy); s0.setDate(s0.getDate() - (h - 1)); let prev = 0; for (let i = 0; i < 31; i++) { const d = new Date(s0); d.setDate(s0.getDate() + i); const x = hjDay(d); if (x < prev) break; prev = x; dates.push(d); } }
  else { for (let i = +st.days - 1; i >= 0; i--) { const d = new Date(tdy); d.setDate(tdy.getDate() - i); dates.push(d); } }
  const ds = dates.map(ymd), f = ds[0], t = ds[ds.length - 1];
  const [logs, parts] = await Promise.all([q('wird_logs', `select=member_id,activity_id,log_date,completed,counter_value&log_date=gte.${f}&log_date=lte.${t}&limit=20000`), q('wird_part_logs', `select=member_id,activity_id,log_date,part_index&completed=eq.true&log_date=gte.${f}&log_date=lte.${t}&limit=20000`)]);
  if (!st.member && members[0]) st.member = members[0].id;
  const todayS = ymd(tdy);
  const quota = (uid, a) => { const r = ov(uid, a); return a.day_rule === 'fast' && r && (r.per_week || r.per_month) ? r : null; };
  const fixedMT = (uid, a) => { const r = ov(uid, a); return r && /الاثنين/.test(r.note || ''); };
  const due = (uid, a, d) => { if (!enabled(uid, a)) return false; if (ymd(d) > todayS) return false; const rl = a.day_rule || 'daily', w = d.getDay(); if (rl === 'fri') return w === 5; if (rl === 'fast') { if (quota(uid, a)) return fixedMT(uid, a) ? (w === 1 || w === 4) : false; return w === 1 || w === 4 || (hjDay(d) >= 13 && hjDay(d) <= 15); } return true; };
  const val = (uid, a, d1) => logs.find(x => x.member_id === uid && x.activity_id === a.id && x.log_date === d1);
  const done = (uid, a, d1) => {
    const r = ov(uid, a);
    if (a.type === 'quran') { const need = r && r.target_count >= 1 ? r.target_count : (a.quran_parts || 1); return parts.filter(p => p.member_id === uid && p.activity_id === a.id && p.log_date === d1).length >= need; }
    const l = val(uid, a, d1); if (!l) return false;
    if (a.type === 'counter') { const v = +l.counter_value || 0, mx = r && r.max_val != null ? r.max_val : a.max_val, tg = r && r.target_count != null ? r.target_count : a.target_count; if (mx != null || a.min_val != null) return v > 0 && (a.min_val == null || v >= a.min_val) && (mx == null || v <= mx); return v >= (tg || 1); }
    return !!l.completed;
  };
  const DAYN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  const cell = (uid, a, d) => {
    const ok = done(uid, a, ymd(d)), l = val(uid, a, ymd(d)), fr = d.getDay() === 5 ? 'fr' : '';
    const qa = quota(uid, a);
    if (!enabled(uid, a) || ymd(d) > todayS) return `<td class="na ${fr}" data-k="na"></td>`;
    if (qa && !fixedMT(uid, a) || (qa && !due(uid, a, d))) return ok ? `<td class="ok ${fr}" data-k="ok" data-n="">✓</td>` : `<td class="na ${fr}" data-k="na"></td>`;
    if (!due(uid, a, d)) return `<td class="na ${fr}" data-k="na"></td>`;
    const isN = a.type === 'counter' && l && +l.counter_value, n = isN ? +l.counter_value : '';
    const mx = (ov(uid, a) || {}).max_val != null ? ov(uid, a).max_val : a.max_val, pk = mx != null && l && +l.counter_value > mx;
    if (a.type === 'counter' && mx != null && l && +l.counter_value > 0) { const g = +l.counter_value <= mx; return `<td class="${g ? 'ok' : 'no'} ${fr}" data-k="${g ? 'ok' : 'no'}" data-t="1" style="font-weight:500;color:${g ? '#0B7A5A' : '#b0524c'}">${n2a(+l.counter_value)}</td>`; }
    return `<td class="${ok ? 'ok' : 'no'} ${pk ? 'pk' : ''} ${fr}" data-k="${ok ? 'ok' : 'no'}" data-n="${n}">${ok ? '✓' : '✗'}${n !== '' ? `<small>${n2a(n)}</small>` : ''}</td>`;
  };
  const stat = (uid, list) => list.map(a => {
    if (!enabled(uid, a)) return { dn: 0, du: 0, off: true };
    const qa = quota(uid, a);
    if (qa) { let du = 0, dn = 0; const fd = dates.filter(d => ymd(d) <= todayS && done(uid, a, ymd(d))); const weeks = Math.ceil(dates.filter(d => ymd(d) <= todayS).length / 7);
      if (qa.per_week) { du += qa.per_week * weeks; dn += Math.min(qa.per_week * weeks, fd.filter(d => !(fixedMT(uid, a)) || !(d.getDay() === 1 || d.getDay() === 4)).length + (fixedMT(uid, a) ? 0 : 0)); }
      if (fixedMT(uid, a)) { dates.forEach(d => { if (due(uid, a, d)) { du++; if (done(uid, a, ymd(d))) dn++; } }); }
      if (qa.per_month) { du += qa.per_month; dn += Math.min(qa.per_month, fd.filter(d => hjDay(d) >= 13 && hjDay(d) <= 15).length); }
      return { dn, du }; }
    let dn = 0, du = 0; dates.forEach(d => { if (due(uid, a, d)) { du++; if (done(uid, a, ymd(d))) dn++; } }); return { dn, du };
  });
  const head = (list, first) => { let r1 = `<tr><th rowspan="2">${first}</th>`, r2 = '<tr>'; for (let i = 0; i < list.length;) { const g = list[i].grp || ''; if (!g) { r1 += `<th rowspan="2" class="g">${esc(list[i].title)}</th>`; i++; continue; } let j = i; while (j < list.length && (list[j].grp || '') === g) j++; r1 += `<th colspan="${j - i}" class="g">${esc(g)}</th>`; for (let k = i; k < j; k++) r2 += `<th>${esc(list[k].title)}</th>`; i = j; } return '<thead>' + r1 + '</tr>' + r2 + '</tr></thead>'; };
  const mk = list => {
    if (!list.length) return '';
    if (st.mode === 'member') {
      const own = list.filter(a => enabled(st.member, a)), S = stat(st.member, own), sumD = S.reduce((x, y) => x + y.dn, 0), sumU = S.reduce((x, y) => x + y.du, 0);
      if (!own.length) return '';
      return `<table class="rp">${head(own, 'اليوم')}<tbody>${dates.map((d, i) => [d, i]).filter(([d]) => list !== friActs || d.getDay() === 5).map(([d, i]) => `<tr><td class="${d.getDay() === 5 ? 'fr' : ''}">${n2a(i + 1)} ${DAYN[d.getDay()]}</td>${own.map(a => cell(st.member, a, d)).join('')}</tr>`).join('')}
<tr class="sm"><td>الدرجة الفعلية</td>${S.map(x => `<td data-k="sm">${n2a(x.dn)}</td>`).join('')}</tr><tr class="sm"><td>الدرجة النهائية</td>${S.map(x => `<td data-k="sm">${n2a(x.du)}</td>`).join('')}</tr></tbody></table>`;
    }
    return `<table class="rp">${head(list, 'العضو')}<tbody>${members.map(m => { const S = stat(m.id, list); return `<tr><td>${esc(m.full_name)}</td>${S.map(x => { if (x.off) return '<td class="na" data-k="na"></td>'; const k = x.du && x.dn >= x.du ? 'ok' : x.du && !x.dn ? 'no' : 'sm'; return `<td class="${k === 'sm' ? '' : k}" data-k="${k}" data-n="${x.du ? x.dn + '/' + x.du : ''}">${x.du ? n2a(x.dn) + '/' + n2a(x.du) : ''}</td>`; }).join('')}</tr>`; }).join('')}</tbody></table>`;
  };
  const dayMode = st.mode === 'member' && st.view !== 'table';
  const tblMain = mk(mainActs), tblFri = mk(friActs);
  const dayHtml = (() => {
    if (!dayMode || !members.length) return '';
    const m = st.member, all = acts0.filter(a => enabled(m, a)), shown = dates.filter(d => ymd(d) <= todayS);
    const sel = st.day && shown.some(d => ymd(d) === st.day) ? st.day : ymd(shown[shown.length - 1] || dates[0]);
    const dueL = d => all.filter(a => due(m, a, d)), stat1 = d => { const l = dueL(d); const n = l.filter(a => done(m, a, ymd(d))).length; return { n, t: l.length }; };
    const chips = dates.map(d => { const k = ymd(d), fut = k > todayS, x = fut ? { n: 0, t: 0 } : stat1(d), c = fut ? '#F1F5F9' : !x.t ? '#F1F5F9' : x.n >= x.t ? '#B7E1CE' : x.n ? '#dcebe8' : '#f6e1de', on = k === sel; return `<button type="button" data-dy="${k}" ${fut ? 'disabled' : ''} style="flex:none;min-width:54px;padding:8px 6px;border-radius:14px;border:2.5px solid ${on ? '#095C44' : 'transparent'};background:${c};font:inherit;color:#0F172A;cursor:pointer;opacity:${fut ? .5 : 1}"><div style="font-size:16.5px;font-weight:500">${n2a(hjDay(d))}</div><div style="font-size:12px;font-weight:500">${DAYN[d.getDay()]}</div></button>`; }).join('');
    const d0 = dates.find(d => ymd(d) === sel), list = dueL(d0), row = a => { const ok = done(m, a, sel), l = val(m, a, sel), n = a.type === 'counter' && l && +l.counter_value ? ` <span style="font-weight:500;color:#334155">(${n2a(+l.counter_value)})</span>` : ''; return `<li style="display:flex;align-items:center;gap:12px;padding:12px;border:1px solid ${ok ? '#B7E1CE' : '#e6e9e0'};background:${ok ? '#eef6f0' : '#fff'};border-radius:14px;font-size:15px;font-weight:500;color:#0F172A"><span style="width:30px;height:30px;border-radius:50%;flex:none;display:flex;align-items:center;justify-content:center;border:2.5px solid ${ok ? '#0B7A5A' : '#cfd6cb'};background:${ok ? '#0B7A5A' : '#fff'};color:#fff;font-size:16px">${ok ? '✓' : ''}</span><span style="flex:1">${esc(a.title)}${n}</span><span style="font-size:12px;color:#5b6b60">${esc(a.grp || '')}</span></li>`; };
    const sx = stat1(d0);
    return `<div style="margin:14px 0 6px;font-weight:500;font-size:15px;color:#0F172A">اختر اليوم</div><div class="no-scrollbar" style="display:flex;gap:8px;overflow-x:auto;padding:4px 2px 10px">${chips}</div><section class="panel" style="margin-top:6px"><div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px"><b style="font-size:16.5px;color:#0F172A">${DAYN[d0.getDay()]} ${n2a(hjDay(d0))} ${hjTitle(d0).replace(/\s?[\d٠-٩]+$/, '')}</b><span style="font-size:14px;font-weight:500;color:#095C44">${n2a(sx.n)} من ${n2a(sx.t)}</span></div>${list.length ? `<ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">${list.map(row).join('')}</ul>` : '<p style="margin:0;font-size:14px;color:#334155">لا أوراد مستحقة في هذا اليوم.</p>'}</section>`;
  })();
  /* sections shown under the main table; add more { id, title, html } here later */
  const SECS = [{ id: 'fri', title: FR, html: tblFri }].filter(x => x.html);
  const pctG = (uid, g) => { const l = mainActs.filter(a => a.grp === g); const S = stat(uid, l), du = S.reduce((x, y) => x + y.du, 0), dn = S.reduce((x, y) => x + y.dn, 0); return du ? Math.round(100 * dn / du) : null; };
  const pc = v => v === null ? '—' : n2a(v) + '٪';
  const pctBox = false ? `<section class="panel"><b style="font-size:12.5px">نسبة الفرائض والنوافل</b><div class="mt">الفرائض = الصلوات الخمس في المسجد، النوافل = 12 ركعة والضحى والقيام والوتر. الأيام المستحقة فقط، بحسب مرحلة كل عضو.</div><div class="tw nx" style="max-height:none"><table class="rp"><thead><tr><th>العضو</th><th>الفرائض</th><th>النوافل</th></tr></thead><tbody>${members.map(m => `<tr><td>${esc(m.full_name)}</td><td>${pc(pctG(m.id, 'الصلوات في المسجد'))}</td><td>${pc(pctG(m.id, 'النوافل'))}</td></tr>`).join('')}</tbody></table></div></section>` : '';
  const fajr = mainActs.find(a => a.title === 'الفجر');
  const rk = fajr ? members.map(m => ({ n: m.full_name, c: dates.filter(d => due(m.id, fajr, d) && done(m.id, fajr, ymd(d))).length, u: dates.filter(d => due(m.id, fajr, d)).length })).sort((a, b) => b.c - a.c) : [];
  const rank = fajr ? `<section class="panel"><b style="font-size:12.5px"><i class="ri-trophy-line"></i> ترتيب صلاة الفجر</b>${rk.map((x, i) => `<div class="rw" style="padding:8px 0;border-top:1px solid oklch(var(--background-200));margin-top:${i ? 0 : 8}px"><span style="font-size:12px"><b style="display:inline-block;width:22px;color:oklch(var(--primary-700))">${n2a(i + 1)}</b>${esc(x.n)}</span><span class="bd ${x.c ? '' : 'w'}">${n2a(x.c)} / ${n2a(x.u)}</span></div>`).join('')}</section>` : '';
  const who = st.mode === 'member' ? (members.find(m => m.id === st.member) || {}).full_name || '' : 'كل أعضاء الحلقة';
  window.__rpData = { who, title: 'متابعة شهر ' + hjTitle(tdy) + ' هـ', from: f, to: t };
  tblOut(tblIn('/sheikh/reports', 'التقارير', `${RPCSS}<div class="rv"><section class="panel" style="margin-top:14px"><div class="pills" style="margin:0"><button class="pl ${st.mode === 'member' ? 'on' : ''}" data-m="member"><i class="ri-user-line"></i>عضو واحد</button>${st.mode === 'member' ? `<button class="pl ${dayMode ? 'on' : ''}" data-vw="day"><i class="ri-calendar-todo-line"></i>يوم بيوم</button><button class="pl ${!dayMode ? 'on' : ''}" data-vw="table"><i class="ri-table-line"></i>الجدول</button>` : ''}<button class="pl ${st.mode === 'group' ? 'on' : ''}" data-m="group"><i class="ri-group-line"></i>الحلقة كلها</button></div>${st.mode === 'member' ? `<select class="it" id="rm" style="margin-top:10px">${members.map(m => `<option value="${m.id}" ${m.id === st.member ? 'selected' : ''}>${esc(m.full_name)}</option>`).join('')}</select>` : ''}<select class="it" id="rd" style="margin-top:10px"><option value="m" ${st.days === 'm' ? 'selected' : ''}>الشهر الهجري الحالي (${esc(hjTitle(tdy))})</option>${[7, 14, 30].map(n => `<option value="${n}" ${st.days === n ? 'selected' : ''}>آخر ${n2a(n)} يومًا</option>`).join('')}</select><div style="display:flex;gap:8px;margin-top:10px"><label style="flex:1;font-size:12.5px;color:#52626A">من<input type="date" id="rfrom" value="${st.from || ''}" style="width:100%;box-sizing:border-box;height:44px;border:1.5px solid #D5DDE5;border-radius:12px;padding:0 8px;font:inherit"></label><label style="flex:1;font-size:12.5px;color:#52626A">إلى<input type="date" id="rto" value="${st.to || ''}" style="width:100%;box-sizing:border-box;height:44px;border:1.5px solid #D5DDE5;border-radius:12px;padding:0 8px;font:inherit"></label></div><div class="rw" style="margin-top:12px;gap:8px"><button class="btn1" style="flex:1" id="xpdf"><i class="ri-file-pdf-2-line"></i>تصدير PDF</button><button class="btn1 sec" style="flex:1" id="xpng"><i class="ri-image-line"></i>تصدير صورة</button></div></section>
${members.length ? `<div style="margin:14px 2px 4px;font-weight:500;font-size:12.5px">${esc(window.__rpData.title)} · ${esc(who)}</div>${dayHtml}${dayMode ? '' : `<div class="tw main">${tblMain || '<div class="em">لا توجد أوراد لهذه المرحلة.</div>'}</div>`}${(dayMode ? [] : SECS).map(x => `<section class="rsec" data-sec="${x.id}"><div style="margin:16px 2px 4px;font-weight:500;font-size:12.5px">${x.title}</div><div class="tw main ${x.id}">${x.html}</div></section>`).join('')}${pctBox}${rank}` : emptyBox('ri-file-chart-line', 'لا يوجد أعضاء مفعّلون', 'تظهر التقارير بعد تفعيل الأعضاء وتسجيلهم.')}</div>`, 'جدول تلقائي بعلامات ✓ و – من التسجيلات الفعلية فقط. الخانة الفارغة = غير مستحقة أو لم يحن يومها أو ليست في مرحلة العضو.'));
  bindRefresh(() => viewReportsTbl(st));
  document.querySelectorAll('[data-m]').forEach(b => b.onclick = () => { st.mode = b.dataset.m; viewReportsTbl(st); });
  const rm = document.getElementById('rm'); if (rm) rm.onchange = e => { st.member = e.target.value; viewReportsTbl(st); };
  { const a = document.getElementById('rfrom'), b = document.getElementById('rto'); const go2 = () => { if (a.value && b.value) { st.from = a.value; st.to = b.value; viewReportsTbl(st); } }; a.onchange = go2; b.onchange = go2; }
  document.getElementById('rd').onchange = e => { st.from = st.to = null; st.days = e.target.value === 'm' ? 'm' : +e.target.value; viewReportsTbl(st); };
  document.querySelectorAll('[data-vw]').forEach(b => b.onclick = () => { st.view = b.dataset.vw; viewReportsTbl(st); });
  document.querySelectorAll('[data-dy]').forEach(b => b.onclick = () => { st.day = b.dataset.dy; viewReportsTbl(st); });
  const needT = async fn => { if (dayMode) { st.view = 'table'; await viewReportsTbl(st); } fn(); };
  document.getElementById('xpdf').onclick = () => needT(exportPdf);
  document.getElementById('xpng').onclick = () => needT(exportPng);
}
function reportDoc() { const R = window.__rpData, tbs = [...document.querySelectorAll('.rv .tw.main table.rp')]; return { title: R.title + '، ' + R.who, sub: `من ${R.from} إلى ${R.to}`, tables: tbs.map(x => x.outerHTML), heads: ['', 'وليمة الجمعة'], tbs }; }
function exportPdf() {
  const d = reportDoc(), w = window.open('', '_blank'); if (!w) return toast('اسمح بالنوافذ المنبثقة');
  w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${d.title}</title><style>@page{size:A4 landscape;margin:8mm}body{font-family:Tahoma,'Noto Sans Arabic',Arial,sans-serif;color:#0F172A;margin:0}h1{font-size:15px;margin:0;color:#095C44}p{margin:3px 0 8px;color:#555;font-size:11px}table{border-collapse:collapse;width:100%;font-size:9px;table-layout:fixed}th{background:#0B7A5A;color:#fff;padding:4px 2px;border:1px solid #095C44;font-weight:500}th.g{background:#095C44}td{padding:2px;text-align:center;border:1px solid #E2E8F0;height:15px}td:first-child{background:#EAF6F0;font-weight:500;width:62px}td.fr{background:#EAF6F0}td.ok{color:#0B7A5A;font-weight:500}td.no{color:#c0605a;background:#f8eceb;font-weight:500}td.pk{background:#f6e6e4}td.na{color:#ccc}tr.sm td{background:#EAF6F0;font-weight:500}small{font-size:7px;color:#475569;display:block}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body><h1>مُتَرَبِّي · ${d.title}</h1><p>${d.sub}</p>${d.tables.map((t, i) => (i ? '<h2 style="font-size:12px;margin:10px 0 4px">' + d.heads[1] + '</h2>' : '') + t).join('')}<script>setTimeout(function(){window.print()},400)<\/script></body></html>`);
  w.document.close();
}
function pngCanvas(tb, d, first) {
  const FONT = '"Noto Sans Arabic","Tajawal",Tahoma,Arial,sans-serif';
  const grid = [], cells = []; [...tb.rows].forEach((tr, ri) => { grid[ri] = grid[ri] || []; let ci = 0; [...tr.cells].forEach(c => { while (grid[ri][ci]) ci++; const cs = c.colSpan, rs = c.rowSpan; for (let a = 0; a < rs; a++) for (let b = 0; b < cs; b++) { grid[ri + a] = grid[ri + a] || []; grid[ri + a][ci + b] = 1; } cells.push({ c, r: ri, col: ci, cs, rs }); ci += cs; }); });
  const nc = Math.max(...cells.map(x => x.col + x.cs)), nr = grid.length, fw = 96, cw = 50, rh = 24, pad = 20, hh = first ? 60 : 36;
  const W = pad * 2 + fw + (nc - 1) * cw, H = hh + nr * rh + 50;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2); c.direction = 'rtl'; c.textBaseline = 'middle'; c.textAlign = 'center';
  c.fillStyle = '#f1f5f5'; c.fillRect(0, 0, W, H); c.fillStyle = '#095C44'; c.fillRect(0, 0, W, hh - 8);
  c.fillStyle = '#fff'; c.textAlign = 'right'; if (first) { c.font = `700 17px ${FONT}`; c.fillText('مُتَرَبِّي · ' + d.title, W - pad, 20); c.font = `11px ${FONT}`; c.fillStyle = '#D3EFE2'; c.fillText(d.sub, W - pad, 40); } else { c.font = `700 15px ${FONT}`; c.fillText('وليمة الجمعة', W - pad, 14); } c.textAlign = 'center';
  const rowOf = ri => ri, X = (col, cs) => { const right = W - pad - (col === 0 ? 0 : fw + (col - 1) * cw), w = (col === 0 ? fw : 0) + (col === 0 ? (cs - 1) * cw : cs * cw); return [right - w, w]; };
  cells.forEach(({ c: el, r, col, cs, rs }) => {
    const [x, w] = X(col, cs), y = hh + r * rh, h = rs * rh, k = el.dataset.k, isH = el.tagName === 'TH';
    let bg = '#fff', fg = '#0F172A'; if (isH) { bg = el.classList.contains('g') ? '#095C44' : '#0B7A5A'; fg = '#fff'; } else if (col === 0) bg = '#EAF6F0'; else if (k === 'ok') bg = '#f0fdf4'; else if (k === 'no') bg = '#f8eceb'; else if (k === 'sm') bg = '#EAF6F0'; else if (el.classList.contains('fr')) bg = '#EAF6F0'; else if (r % 2) bg = '#f8fbf6';
    if (el.classList.contains('pk')) bg = '#f6e6e4'; if (!isH && k !== 'ok' && k !== 'no' && col !== 0 && el.parentElement.classList.contains('sm')) bg = '#EAF6F0'; if (!isH && el.classList.contains('fr') && k === 'na') bg = '#EAF6F0';
    c.fillStyle = bg; c.fillRect(x, y, w, h); c.strokeStyle = isH ? '#095C44' : '#E2E8F0'; c.strokeRect(x, y, w, h);
    const cx = x + w / 2, cy = y + h / 2, n = el.dataset.n;
    if ((k === 'ok' || k === 'no') && !(el.dataset.n || '').includes('/') && !el.dataset.t) {
      c.lineWidth = 2; c.lineCap = 'round'; c.lineJoin = 'round'; const ox = n ? -6 : 0;
      if (k === 'ok') { c.strokeStyle = '#0B7A5A'; c.beginPath(); c.moveTo(cx + ox - 5, cy); c.lineTo(cx + ox - 1, cy + 4); c.lineTo(cx + ox + 5, cy - 4); c.stroke(); } else { c.strokeStyle = '#c0605a'; c.beginPath(); c.moveTo(cx + ox - 4, cy - 4); c.lineTo(cx + ox + 4, cy + 4); c.moveTo(cx + ox + 4, cy - 4); c.lineTo(cx + ox - 4, cy + 4); c.stroke(); }
      if (n) { c.fillStyle = '#475569'; c.font = `9px ${FONT}`; c.fillText(String(el.querySelector('small') ? el.querySelector('small').textContent : n), cx + 12, cy, 22); }
    } else { c.fillStyle = el.dataset.t ? (k === 'ok' ? '#0B7A5A' : '#b0524c') : fg; c.font = `${isH || col === 0 || k === 'sm' || el.dataset.t ? '700 ' : ''}${isH ? 10.5 : 11}px ${FONT}`; c.fillText(el.textContent.trim(), cx, cy, w - 4); }
  });
  if (!first) { /* no footer */ }
  return { cv, W, H };
}
function exportPng() {
  const d = reportDoc(), tbs = [...document.querySelectorAll('.rv .tw.main table.rp')], FONT = '"Noto Sans Arabic","Tajawal",Tahoma,Arial,sans-serif';
  const parts = tbs.map((t, i) => pngCanvas(t, d, i === 0)); const W = Math.max(...parts.map(p => p.W)), gap = 12, foot = 30;
  const H = parts.reduce((a, p) => a + p.H - 40 + gap, 0) + foot;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; const c = cv.getContext('2d'); c.scale(2, 2); c.fillStyle = '#f1f5f5'; c.fillRect(0, 0, W, H);
  let y = 0; parts.forEach(p => { c.drawImage(p.cv, 0, 0, p.cv.width, (p.H - 40) * 2, W - p.W, y, p.W, p.H - 40); y += p.H - 40 + gap; });
  c.fillStyle = '#6b7a6f'; c.font = `10px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl'; c.fillText('أُنشئ تلقائيًا من تسجيلات الورد في مُتَرَبِّي · الخانة الفارغة = غير مستحقة', W / 2, H - 14);
  const url = cv.toDataURL('image/png');
  const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:99;background:rgba(0,0,0,.7);overflow:auto;padding:16px';
  o.innerHTML = `<div style="background:#fff;border-radius:14px;padding:12px;max-width:900px;margin:0 auto"><img src="${url}" style="width:100%;border-radius:8px"><div style="display:flex;gap:8px;margin-top:10px"><a id="dl" download="تقرير-الورد.png" href="${url}" style="flex:1;text-align:center;background:#0B7A5A;color:#fff;padding:10px;border-radius:8px;text-decoration:none;font-size:12px">حفظ الصورة</a><button id="sh" style="flex:1;border:1px solid #0B7A5A;color:#0B7A5A;background:#fff;border-radius:8px;font:inherit;font-size:12px">مشاركة</button><button id="cl" style="border:1px solid #ccc;background:#fff;border-radius:8px;padding:0 14px">إغلاق</button></div></div>`;
  document.body.appendChild(o); o.querySelector('#cl').onclick = () => o.remove();
  o.querySelector('#sh').onclick = async () => { try { const b = await (await fetch(url)).blob(), file = new File([b], 'report.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) await navigator.share({ files: [file], title: d.title }); else toast('المشاركة غير مدعومة، استخدم حفظ الصورة'); } catch (e) { } };
}





/* ===== V2 design system (overrides earlier definitions) ===== */
(function () {
  const css = `
html,body{background:#fff!important}
.v2{font-family:var(--font-body);color:#0F1E1B;font-size:15px;line-height:1.7;min-height:100dvh;background:#fff}
.v2 *{box-sizing:border-box}
.v2 h1,.v2 h2,.v2 h3,.v2 p{margin:0}
.v2-top{position:sticky;top:0;z-index:30;background:rgba(255,255,255,.94);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border-bottom:1px solid #E6ECF2;padding:10px 16px;padding-top:calc(10px + env(safe-area-inset-top));display:flex;align-items:center;justify-content:space-between;gap:10px}
.v2-brand{display:flex;align-items:center;gap:10px;text-decoration:none;color:#0F1E1B;font-weight:500;font-size:18.5px}
.v2-logo{width:40px;height:40px;border-radius:12px;background:linear-gradient(145deg,#0B7A5A,#095C44);color:#fff;display:flex;align-items:center;justify-content:center;font-size:19.5px;font-weight:500}
.v2-tools{display:flex;align-items:center;gap:8px}
.v2-ib{width:44px;height:44px;border-radius:50%;border:1px solid #E6ECF2;background:#fff;color:#33454B;display:flex;align-items:center;justify-content:center;font-size:18.5px;cursor:pointer;position:relative;text-decoration:none;font-family:inherit}
.v2-av{background:#EAF6F0;color:#095C44;font-weight:500;font-size:16px;border-color:#B7E1CE}
.v2-dot{position:absolute;top:-3px;left:-3px;min-width:20px;height:20px;border-radius:10px;background:#0B7A5A;color:#fff;font-size:12px;font-weight:500;display:flex;align-items:center;justify-content:center;padding:0 5px}
.v2-main{max-width:760px;margin:0 auto;padding:18px 16px 120px;display:grid;gap:16px}
.v2-card{background:#fff;border:1px solid #E6ECF2;border-radius:20px;padding:18px;box-shadow:0 1px 2px rgba(15,30,27,.04),0 8px 24px rgba(15,30,27,.04)}
.v2-h1{font-size:24.5px;font-weight:500;line-height:1.35}
.v2-h2{font-size:18.5px;font-weight:500;line-height:1.4}
.v2-sub{font-size:13px;color:#52626A;line-height:1.6}
.v2-date{font-size:13px;color:#52626A;font-weight:500}
.v2-hero{background:repeating-linear-gradient(45deg,rgba(255,255,255,.035) 0 2px,transparent 2px 14px),linear-gradient(160deg,#0C6048 0%,#07422F 60%,#05352A 100%);color:#fff;border-radius:26px;padding:20px 18px 14px;box-shadow:0 14px 30px rgba(6,56,42,.28);display:grid;gap:14px}
.v2-chip{justify-self:start;display:inline-flex;align-items:center;gap:6px;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.08);border-radius:999px;padding:6px 14px;font-size:12.5px;font-weight:500;color:#DDF3E8}.v2-hero h1{font-size:26.5px;font-weight:500;line-height:1.3;color:#fff}.v2-hbtns{display:flex;gap:10px;flex-wrap:wrap}.v2-hbtns .v2-btn{height:50px;padding:0 12px;font-size:14px;flex:1 1 0;min-width:0;white-space:nowrap}.v2-btn.g{background:#fff;color:#07422F}.v2-btn.o{background:transparent;color:#fff;border:1.5px solid rgba(255,255,255,.4)}.v2-hst{display:flex;align-items:center;gap:22px;padding:6px 4px}.v2-hst .k b{display:block;font-size:26.5px;font-weight:500;line-height:1.1;color:#fff}.v2-hst .k span{font-size:12.5px;color:#BFE3D2}.v2-hst .k+.k{border-top:1px solid rgba(255,255,255,.18);padding-top:8px;margin-top:8px}.v2-hst .k.g b{color:#fff}.v2-hfoot{display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;font-size:12.5px;color:#BFE3D2;border-top:1px solid rgba(255,255,255,.14);padding-top:10px}.v2-s2{display:grid;grid-template-columns:1fr 1fr;gap:12px}.v2-s2c{background:#fff;border:1px solid #E3EBE6;border-radius:20px;padding:14px;display:grid;gap:4px}.v2-s2c .h{display:flex;align-items:center;gap:8px;font-size:13px;font-weight:500;color:#52626A}.v2-s2c .h i{width:34px;height:34px;border-radius:10px;background:#EAF6F0;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:16.5px}.v2-s2c b{font-size:26.5px;font-weight:500;line-height:1.2}.v2-s2c small{font-size:12.5px;color:#52626A}
.v2-hero p{color:#D3EFE2}
.v2-hero-row{display:flex;align-items:center;gap:18px}
.v2-ring{position:relative;width:104px;height:104px;flex:none}
.v2-ring svg{width:100%;height:100%;transform:rotate(-90deg)}
.v2-ring .c{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1}
.v2-ring b{font-size:26.5px;font-weight:500}.v2-ring small{font-size:12.5px;opacity:.85;margin-top:2px}
.v2-btn{display:flex;align-items:center;justify-content:center;gap:8px;height:56px;border-radius:16px;font-size:16px;font-weight:500;text-decoration:none;border:0;cursor:pointer;font-family:inherit;width:100%}
.v2-btn.w{background:#fff;color:#095C44}
.v2-btn.p{background:#0B7A5A;color:#fff}
.v2-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
.v2-stat{background:#fff;border:1px solid #E6ECF2;border-radius:18px;padding:14px 8px;text-align:center}
.v2-stat i{font-size:21px;color:#0B7A5A}.v2-stat b{display:block;font-size:23px;font-weight:500;line-height:1.2;margin-top:4px}.v2-stat span{font-size:12.5px;color:#52626A;font-weight:500}
.v2-row{display:flex;align-items:center;gap:12px;padding:14px 4px;border-top:1px solid #EEF1F3;text-decoration:none;color:#0F1E1B;font-size:15px;font-weight:500}
.v2-row:first-of-type{border-top:0}
.v2-row .o{width:24px;height:24px;border-radius:50%;border:2.5px solid #A9BDB8;flex:none}
.v2-row .t{flex:1}.v2-row i.ch{color:#8A9AA0;font-size:17.5px}
.v2-quick{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.v2-q{display:flex;align-items:center;gap:12px;background:#fff;border:1px solid #E6ECF2;border-radius:18px;padding:14px;text-decoration:none;color:#0F1E1B;font-size:15px;font-weight:500}
.v2-q .ic{width:44px;height:44px;border-radius:13px;background:#EAF6F0;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}
.v2-note{display:flex;gap:12px;align-items:flex-start;background:#EAF6F0;border:1px solid #B7E1CE;border-radius:18px;padding:14px}
.v2-note .ic{width:40px;height:40px;border-radius:12px;background:#fff;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:18.5px;flex:none}
.v2-note b{font-size:15px;color:#095C44}.v2-note p{font-size:13px;color:#2B4A45}
.v2-picker{display:grid;gap:8px}
.v2-picker label{font-size:13px;font-weight:500;color:#33454B}
.v2-picker select{height:52px;border:1.5px solid #D5DDE0;border-radius:14px;background:#fff;font:inherit;font-size:15px;font-weight:500;padding:0 12px;color:#0F1E1B;width:100%}
.v2-sum{display:grid;gap:14px}
.v2-sum-top{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px;color:#52626A;font-weight:500}
.v2-pill{display:inline-flex;align-items:center;gap:6px;border:1px solid #D5DDE0;background:#fff;color:#095C44;border-radius:999px;padding:7px 14px;font-size:12.5px;font-weight:500;text-decoration:none}
.v2-sum-body{display:flex;align-items:center;gap:16px}
.v2-sum .v2-ring{width:92px;height:92px;color:#0F1E1B}
.v2-mini{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.v2-mini div{border-radius:14px;padding:10px 4px;text-align:center;background:#F3F6FA}
.v2-mini div.a{background:#EAF6F0;color:#095C44}
.v2-mini b{display:block;font-size:19.5px;font-weight:500;line-height:1.2}.v2-mini span{font-size:12.5px;font-weight:500}
.v2-lock{font-size:12.5px;color:#52626A;display:flex;gap:8px;align-items:flex-start;line-height:1.6}
.v2-sec{display:grid;gap:10px}
.v2-sec-h h2{color:var(--ad)}.v2-sec-h{display:flex;align-items:flex-end;justify-content:space-between;padding:0 4px}
.v2-sec-h .c{font-size:13px;font-weight:500;color:var(--ad);background:var(--at);border-radius:999px;padding:2px 12px}
.v2-sec{--ac:#0B7A5A;--at:#EAF6F0;--ad:#095C44}.v2-act{background:#fff;border:1.5px solid #E6ECF2;border-radius:20px;padding:14px;display:grid;gap:12px}
.v2-act.done{border-color:var(--ac);background:var(--at)}
.v2-act-h{display:flex;align-items:center;gap:12px}
.v2-ico{width:46px;height:46px;border-radius:14px;background:var(--at);color:var(--ac);display:flex;align-items:center;justify-content:center;font-size:20px;flex:none}
.done .v2-ico{background:var(--ac);color:#fff}
.v2-act-t{flex:1;min-width:0}
.v2-act-t h3{font-size:16px;font-weight:500;line-height:1.5}
.v2-act-t p{font-size:13px;color:#52626A;line-height:1.55}
.v2-check{width:52px;height:52px;border-radius:50%;flex:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border:2.5px solid #A9BDB8;background:#fff;color:#fff;font-size:24.5px;font-family:inherit;padding:0}
.v2-check{border-color:var(--ac)}.v2-check[aria-pressed=true]{background:var(--ac);border-color:var(--ac)}
.v2-reg{height:46px;padding:0 16px;border-radius:14px;border:2px solid var(--ac);background:#fff;color:var(--ad);font:inherit;font-size:14px;font-weight:500;display:flex;gap:6px;align-items:center;cursor:pointer;flex:none;white-space:nowrap}.v2-reg i{font-size:17.5px}.v2-reg[aria-pressed=true]{background:var(--ac);color:#fff}.v2-tag{display:inline-block;font-size:12px;font-weight:500;color:var(--ad);background:var(--at);border-radius:999px;padding:1px 10px;margin:2px 0}.v2-jr{display:flex;justify-content:space-between;align-items:flex-start;gap:4px;margin-top:10px}.v2-jr div{flex:1;text-align:center;font-size:12px;font-weight:500;color:#52626A}.v2-jr i{display:flex;width:30px;height:30px;border-radius:50%;margin:0 auto 4px;align-items:center;justify-content:center;border:2px solid #CBD5E1;background:#fff;font-style:normal;font-size:12.5px;color:#52626A}.v2-jr .on{color:#095C44}.v2-jr .on i{background:#0B7A5A;border-color:#0B7A5A;color:#fff}.v2-jr .ok i{background:#EAF6F0;border-color:#0B7A5A;color:#095C44}
.v2-check i{opacity:0}.v2-check[aria-pressed=true] i{opacity:1}
.v2-inp{display:flex;align-items:center;justify-content:space-between;gap:12px;background:#F3F6FA;border-radius:16px;padding:12px}
.v2-inp label{font-size:14px;font-weight:500;flex:1}
.v2-inp input{width:104px;height:52px;text-align:center;border:1.5px solid #C6D2D6;border-radius:14px;font:inherit;font-size:19.5px;font-weight:500;background:#fff;color:#0F1E1B}
.v2-cnt{display:flex;align-items:center;gap:14px;background:#F3F6FA;border-radius:16px;padding:12px}
.v2-cnt .big{width:72px;height:72px;border-radius:50%;flex:none;cursor:pointer;display:flex;align-items:center;justify-content:center;border:3px solid var(--ac);background:#fff;color:var(--ad);font:inherit;font-size:24.5px;font-weight:500;padding:0}
.v2-cnt .big.on{background:var(--ac);color:#fff}
.v2-cnt .tx{flex:1;min-width:0}.v2-cnt .tx b{font-size:15px}.v2-cnt .tx p{font-size:12.5px;color:#52626A}
.v2-undo{border:1px solid #C6D2D6;background:#fff;color:#33454B;border-radius:12px;padding:10px 12px;font:inherit;font-size:12.5px;font-weight:500;cursor:pointer}
.v2-bar{height:8px;border-radius:99px;background:#E6ECF2;overflow:hidden}.v2-bar>i{display:block;height:100%;border-radius:99px;background:var(--ac)}
.v2-parts{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.v2-part{display:flex;align-items:center;justify-content:space-between;gap:8px;border:1.5px solid #D5DDE0;background:#fff;border-radius:14px;padding:12px;font:inherit;font-size:14px;font-weight:500;color:#33454B;cursor:pointer}
.v2-part.on{background:var(--at);border-color:var(--ac);color:var(--ad)}
.v2-juz{background:#F3F6FA;border-radius:16px;padding:12px;display:grid;gap:8px}
.v2-bn{position:fixed;inset:auto 0 0 0;z-index:40;background:rgba(255,255,255,.96);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border-top:1px solid #E6ECF2;display:flex;justify-content:space-around;padding:6px 6px calc(8px + env(safe-area-inset-bottom))}
.v2-bn a{flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 2px;text-decoration:none;color:#667880;font-size:12px;font-weight:500;min-width:0}
.v2-bn a i{font-size:22px;line-height:1.1;width:56px;height:34px;display:flex;align-items:center;justify-content:center;border-radius:17px}
.v2-bn a.on{color:#095C44}.v2-bn a.on i{background:#D3EFE2}
.v2-side{display:none}
.v2-hub{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.v2-hub a{display:flex;flex-direction:column;gap:8px;background:#fff;border:1px solid #E6ECF2;border-radius:20px;padding:16px;text-decoration:none;color:#0F1E1B;box-shadow:0 1px 2px rgba(15,30,27,.04)}
.v2-hub .ic{width:50px;height:50px;border-radius:15px;background:#EAF6F0;color:#0B7A5A;display:flex;align-items:center;justify-content:center;font-size:23px}
.v2-hub b{font-size:16px;font-weight:500}.v2-hub span.s{font-size:13px;color:#52626A;line-height:1.5}
@media(min-width:1024px){
 .v2-bn{display:none}.v2-main{max-width:980px;padding-bottom:60px}
 .v2-wrap{display:flex;flex-direction:row-reverse;justify-content:flex-end}
 .v2-side{display:flex;flex-direction:column;gap:6px;width:264px;flex:none;background:#fff;border-left:1px solid #E6ECF2;min-height:100dvh;position:sticky;top:0;align-self:flex-start;padding:20px 14px}
 .v2-side a{display:flex;align-items:center;gap:12px;padding:12px 14px;border-radius:14px;text-decoration:none;color:#33454B;font-size:15px;font-weight:500}
 .v2-side a i{font-size:19.5px}.v2-side a.on{background:#EAF6F0;color:#095C44}.v2-side a:hover{background:#F3F6FA}
 .v2-col{flex:1;min-width:0}
}
`;
  const st = document.createElement('style'); st.id = 'v2css'; st.textContent = css; document.head.appendChild(st);
})();

const V2_ICONS = { '/': 'ri-home-5-line', '/ward': 'ri-checkbox-circle-line', '/progress': 'ri-bar-chart-2-line', '/group': 'ri-team-line', '/sheikh/reports': 'ri-table-line', '/sheikh': 'ri-apps-2-line', '/settings': 'ri-settings-4-line', '/seasons': 'ri-calendar-event-line' };
function v2Nav(all) {
  const staff = isStaff();
  const main = staff ? [['/', 'الرئيسية'], ['/ward', 'وردي'], ['/sheikh/reports', 'التقارير'], ['/sheikh', 'الإدارة'], ['/settings', 'الإعدادات']] : [['/', 'الرئيسية'], ['/ward', 'وردي'], ['/progress', 'تقدمي'], ['/group', 'مجموعتي'], ['/settings', 'الإعدادات']];
  if (!all) return main;
  const extra = staff ? [['/progress', 'تقدمي'], ['/seasons', 'المواسم'], ['/group', 'مجموعتي']] : [['/seasons', 'المواسم']];
  return main.slice(0, -1).concat(extra, main.slice(-1));
}
function shell(inner, opts = {}) {
  const r = route, init = esc((me.full_name || 'م').trim()[0] || 'م');
  const lnk = (arr, cls) => arr.map(([p, l]) => { const on = navOn(r, p); return `<a href="#${p}" class="${on ? 'on' : ''}"><i class="${V2_ICONS[p] || 'ri-circle-line'}"></i><span>${l}</span></a>`; }).join('');
  const notes = NOTIFS.map(([ic, cl, t, s, w, u]) => `<li class="flex gap-3 px-4 py-3"><span class="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${cl}"><i class="${ic} text-base"></i></span><div class="min-w-0 flex-1"><p style="font-size:13px;font-weight:500;line-height:1.5">${t}</p><p style="font-size:12.5px;color:#52626A;line-height:1.55">${s}</p><p style="font-size:12px;color:#8A9AA0">${w}</p></div></li>`).join('');
  return `<div class="v2"><div class="v2-wrap"><aside class="v2-side"><a href="#/" style="padding:6px 10px 16px"><span class="v2-logo">م</span><span style="font-size:19.5px;font-weight:500;color:#0F1E1B">مُتَرَبِّي</span></a>${lnk(v2Nav(true))}</aside>
<div class="v2-col"><header class="v2-top"><a class="v2-brand" href="#/"><span class="v2-logo">م</span><span>مُتَرَبِّي</span></a><div class="v2-tools">${roleBadge()}
<div style="position:relative"><button type="button" id="bellb" class="v2-ib" aria-label="الإشعارات"><i class="ri-notification-3-line"></i><span class="v2-dot">3</span></button>
<div id="bellp" style="display:none"><div id="bello" style="position:fixed;inset:0;z-index:40"></div><div style="position:fixed;left:12px;right:12px;top:68px;z-index:50;background:#fff;border:1px solid #E6ECF2;border-radius:20px;overflow:hidden;box-shadow:0 20px 50px rgba(15,30,27,.18);max-width:420px;margin-inline:auto"><div class="flex items-center justify-between px-4 py-3" style="border-bottom:1px solid #E6ECF2"><div><p style="font-size:16px;font-weight:500">الإشعارات</p><p style="font-size:12.5px;color:#52626A">آخر التحديثات على وردك</p></div><button type="button" id="bellc" class="v2-ib" style="width:38px;height:38px;font-size:16.5px" aria-label="إغلاق"><i class="ri-close-line"></i></button></div><ul style="list-style:none;margin:0;padding:0;max-height:60vh;overflow-y:auto">${notes}</ul><p style="padding:10px;text-align:center;font-size:12px;color:#8A9AA0;background:#F3F6FA">عيّنة توضيحية: الإشعارات الحقيقية تأتي مع تفعيل التذكيرات</p></div></div></div>
<a class="v2-ib v2-av" href="#/more" aria-label="حسابي">${init}</a></div></header>
<main class="v2-main">${inner}</main></div></div>
<nav class="v2-bn">${lnk(v2Nav(false))}</nav></div>`;
}
function draw(inner) { $app.innerHTML = shell(inner); window.scrollTo(0, 0); bellOpen = false; }

const CAT_COL={obligations:['#0B7A5A','#EAF6F0','#095C44'],quran:['#059669','#E7F8EF','#047857'],dhikr:['#0891B2','#E0F7FA','#0E7490'],worship:['#BE123C','#FFE8EE','#9F1239']};
function v2Ring(done, total, color, track, num) {
  const R = 44, C = 2 * Math.PI * R, P = total ? done / total : 0;
  return `<div class="v2-ring" role="img" aria-label="${n2a(done)} من ${n2a(total)}"><svg viewBox="0 0 104 104"><circle cx="52" cy="52" r="${R}" fill="none" stroke="${track}" stroke-width="9"/><circle cx="52" cy="52" r="${R}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - P)).toFixed(1)}"/></svg><div class="c">${num}</div></div>`;
}
function dateCard() { return ''; }
function whiteBanner() {
  const q0 = new URLSearchParams(location.search).get('hj'), hd = q0 ? +q0 : hjDay(new Date()); let t = '', s = '';
  if (hd === 11 || hd === 12) { t = 'الأيام البيض تبدأ ' + (hd === 12 ? 'غدًا' : 'بعد غدٍ'); s = 'الثالث عشر والرابع عشر والخامس عشر من الشهر الهجري. نوِ الصيام من الآن.'; }
  else if (hd >= 13 && hd <= 15) { t = 'اليوم من الأيام البيض (' + n2a(hd) + ' هجري)'; s = 'صيام ثلاثة أيام من كل شهر سنّة مؤكدة. سجّل صيامك في ورد اليوم.'; }
  else return '';
  return `<div class="v2-note" role="status"><span class="ic"><i class="ri-moon-line"></i></span><div><b>${t}</b><p>${s}</p></div></div>`;
}
async function viewHome() {
  await loadMeCtx();
  const [acts, day] = await Promise.all([loadMyActs(), loadDay(me.id, today())]);
  const [st, active] = await Promise.all([stats(acts), activeCount()]);
  const states = acts.map(a => [a, actState(a, day)]), total = acts.length, done = states.filter(s => s[1].done).length, left = states.filter(s => !s[1].done);
  const nm = (me.full_name || '').trim().split(/\s+/)[0] || ''; let stN = '—', grN = '', allSt = []; try { allSt = await q('stages', 'select=id,name,order_index&order=order_index.asc'); } catch (e) { } try { if (me.stage_id) stN = ((await q('stages', 'select=name&id=eq.' + me.stage_id))[0] || {}).name || '—'; } catch (e) { } try { if (me.group_id) grN = ((await q('tarbiyah_groups', 'select=name&id=eq.' + me.group_id))[0] || {}).name || ''; } catch (e) { } let rgM = await myRoster(); let grH = rgM ? ' · <span style="color:#FACC15;font-weight:600">' + esc(rgM.name) + '</span>' + (rgM.leader ? ' · <span style="color:#FACC15;font-weight:600">قائد المجموعة</span>' : '') : (grN ? ' · ' + esc(grN) : '');
  const d = new Date(), hij = fH.format(d).replace(/\u200f?\s?هـ?$/, '') + ' هـ';
  const stat = (ic, v, l) => `<div class="v2-stat"><i class="${ic}"></i><b class="num">${v}</b><span>${l}</span></div>`;
  const qk = (h, ic, t) => `<a class="v2-q" href="#${h}"><span class="ic"><i class="${ic}"></i></span>${t}</a>`;
  draw(`${whiteBanner()}${friBanner()}
<section class="v2-hero"><span class="v2-chip"><i class="ri-shield-check-line"></i>${stN !== '—' ? '<span style="font-size:16px;font-weight:600">' + esc(stN) + '</span>' : esc(ROLE_AR[me.role] || 'مُتَرَبِّي')}${grH}</span><h1>السلام عليكم، ${esc(nm)}</h1><p style="font-size:14px;line-height:1.7">${total ? (left.length ? `بقي ${n2a(left.length)} أوراد من ورد اليوم. خطوة صغيرة الآن، وأثر يبقى.` : 'ما شاء الله، أتممت ورد اليوم كله. ثبّتك الله.') : 'لا توجد أوراد لمرحلتك بعد.'}</p>
<div class="v2-hbtns"><a class="v2-btn g" href="#/ward">متابعة ورد اليوم<i class="ri-arrow-left-line"></i></a><a class="v2-btn o" href="#/progress">رحلتي في المراحل</a></div>
<div class="v2-hst">${v2Ring(done, total, '#FFFFFF', 'rgba(255,255,255,.16)', `<b class="num">${n2a(done)}<span style="font-size:16px;opacity:.8">/${n2a(total)}</span></b><small>أوراد اليوم</small>`)}<div><div class="k"><b class="num">${n2a(total ? Math.round(done / total * 100) : 0)}٪</b><span>إنجاز اليوم</span></div><div class="k g"><b class="num">${n2a(st.streak)}</b><span>يوم متتال</span></div></div></div>
<div class="v2-hfoot"><span>يُغلق تسجيل اليوم بعد منتصف الليل</span><span>${hij}</span></div></section>
<div class="v2-s2"><div class="v2-s2c"><div class="h"><i class="ri-fire-line"></i>أيام متتالية</div><b class="num">${n2a(st.streak)}</b><small>بدون انقطاع</small></div><div class="v2-s2c"><div class="h"><i class="ri-checkbox-circle-line"></i>أوراد اليوم</div><b class="num">${n2a(done)}/${n2a(total)}</b><small>تم إنجازها</small></div><div class="v2-s2c"><div class="h"><i class="ri-team-line"></i>أعضاء نشطون</div><b class="num">${n2a(active)}</b><small>في الحلقة</small></div><div class="v2-s2c"><div class="h"><i class="ri-stairs-line"></i>مرحلتي</div><b style="font-size:17.5px;line-height:1.5">${esc(stN !== '—' ? stN : (ROLE_AR[me.role] || '—'))}</b><small>${grN ? esc(grN) : 'مرحلتك الحالية'}</small></div></div>
${(me.stage_id && allSt.length) ? `<section class="v2-card"><h2 class="v2-h2">رحلة المراحل</h2><p class="v2-sub">أنت في ${esc(stN)} · المرحلة ${n2a(allSt.findIndex(x => x.id === me.stage_id) + 1)} من ${n2a(allSt.length)}</p><div class="v2-jr">${allSt.map((x, i) => { const cur = allSt.findIndex(y => y.id === me.stage_id); return `<div class="${i === cur ? 'on' : i < cur ? 'ok' : ''}"><i>${n2a(i + 1)}</i>${esc(x.name.replace('المرحلة ', ''))}</div>`; }).join('')}</div></section>` : ''}
${false ? `<section class="v2-card"><h2 class="v2-h2" style="margin-bottom:6px">المتبقي من وردك</h2>${left.slice(0, 6).map(([a]) => `<a class="v2-row" href="#/ward"><span class="o"></span><span class="t">${esc(a.title)}</span><i class="ri-arrow-left-s-line ch"></i></a>`).join('')}${left.length > 6 ? `<p class="v2-sub" style="margin-top:8px">و${n2a(left.length - 6)} أوراد أخرى في صفحة وردي.</p>` : ''}</section>` : ''}
<div class="v2-quick">${qk('/progress', 'ri-bar-chart-2-line', 'تقدمي')}${qk('/seasons', 'ri-calendar-event-line', 'المواسم')}${qk('/group', 'ri-team-line', 'مجموعتي')}${qk('/ward/history', 'ri-history-line', 'سجل الشهر')}</div>`);
}
function juzBlock(a) {
  if (!a.monthly_juz) return ''; const l = ctx.day.logs.find(x => x.activity_id === a.id), td = l && l.qiyam_juz ? +l.qiyam_juz : 0, tot = ctx.juzOther + td, P = Math.min(100, pct(tot, a.monthly_juz));
  return `<div class="v2-juz"><div class="v2-inp" style="padding:0;background:none"><label for="jz">كم جزءًا قرأت في قيامك اليوم؟</label><input id="jz" data-j="${a.id}" type="number" inputmode="decimal" min="0" max="30" step="0.5" value="${td || ''}" placeholder="٠"></div><p class="v2-sub">ختمة القيام هذا الشهر: <b class="num">${n2a(tot)}</b> من ${n2a(a.monthly_juz)} جزءًا${tot >= a.monthly_juz ? ' · ما شاء الله، تمّت الختمة' : ''}</p><div class="v2-bar"><i style="width:${P}%"></i></div></div>`;
}
function wardArticle(a) {
  const st = actState(a, ctx.day), done = st.done, ic = iconFor(a);
  const head = (right) => `<div class="v2-act-h"><span class="v2-ico"><i class="${ic}"></i></span><div class="v2-act-t"><h3>${esc(a.title)}</h3><span class="v2-tag">${a.type === 'toggle' ? 'إتمام بسيط' : a.type === 'quran' ? 'ورد قرآن' : 'عدّاد'}</span>${a.description ? `<p>${esc(a.description)}</p>` : ''}<p class="num">${meta(a)}${done ? ' · مكتمل' : ''}</p></div>${right || ''}</div>`;
  const wrap = body => `<article class="v2-act ${done ? 'done' : ''}">${body}</article>`;
  if (a.type === 'toggle') return wrap(head(`<button type="button" class="v2-reg" data-a="${a.id}" data-k="t" aria-pressed="${done}" aria-label="${done ? 'إلغاء تسجيل ' : 'تسجيل '}${esc(a.title)}"><i class="ri-${done ? 'check-line' : 'add-line'}"></i>${done ? 'تم' : 'تسجيل'}</button>`));
  if (st.typed) return wrap(head() + `<div class="v2-inp"><label for="nv${a.id.slice(0, 4)}">اكتب العدد الذي ذكرته <span style="font-weight:500;color:#52626A">(الهدف ${n2a(st.total)})</span></label><input id="nv${a.id.slice(0, 4)}" data-nv="${a.id}" type="number" inputmode="numeric" min="0" max="100000" step="1" value="${st.val || ''}" placeholder="٠"></div>`);
  if (st.sleep) return wrap(head() + `<div class="v2-inp"><label for="sl">كم ساعة نمت؟ <span style="font-weight:500;color:#52626A">(الحد الأقصى ${n2a(st.total)})</span></label><input id="sl" data-h="${a.id}" type="number" inputmode="decimal" min="0" max="24" step="0.5" value="${st.val || ''}" placeholder="٠"></div>`);
  if (a.type === 'counter') { const stp = stepOf(a); return wrap(head() + `<div class="v2-cnt"><button type="button" class="big ${done ? 'on' : ''}" data-a="${a.id}" data-k="p" aria-label="تسجيل ${esc(a.title)}">${n2a(st.val)}</button><div class="tx"><b>${n2a(st.val)} من ${n2a(st.total)} ${esc(UNIT(a))}</b><p>اضغط الدائرة لتسجيل ${n2a(stp)} ${esc(UNIT(a))}</p></div><button type="button" class="v2-undo" data-a="${a.id}" data-k="m" ${st.val <= 0 ? 'disabled' : ''} aria-label="تراجع" style="opacity:${st.val <= 0 ? .4 : 1}">تراجع</button></div><div class="v2-bar"><i style="width:${Math.min(100, pct(st.val, st.total))}%"></i></div>`); }
  const lbl = a._half ? 'نصف جزء' : a.quran_unit === 'pages' ? 'الصفحة' : 'الجزء';
  return wrap(head() + `<p class="v2-sub num">سجّلت ${n2a(st.val)} من ${n2a(st.total)}</p>${ctx.qr ? '' : `<div class="v2-parts">${Array.from({ length: st.total }, (_, i) => { const on = st.got.includes(i); return `<button type="button" class="v2-part ${on ? 'on' : ''}" data-a="${a.id}" data-k="q" data-i="${i}" aria-pressed="${on}"><span>${a._half ? lbl : lbl + ' ' + n2a(i + 1)}</span><i class="ri-${on ? 'checkbox-circle-fill' : 'checkbox-blank-circle-line'}"></i></button>`; }).join('')}</div>`}<div class="v2-bar"><i style="width:${pct(st.val, st.total)}%"></i></div>${ctx.qr && a === ctx.acts.find(x => x.type === 'quran') ? '<div id="qp"></div>' : ''}`);
}
function wardPicker() {
  if (!isStaff() || !ctx.pm) return '';
  return `<div class="v2-card v2-picker"><label for="wp">اختر العضو لعرض وِرده</label><select id="wp"><option value="">أنا (حسابي)</option>${ctx.pm.map(m => `<option value="${m.id}" ${window.__wardFor === m.id ? 'selected' : ''}>${esc(m.full_name)}</option>`).join('')}</select></div>`;
}
async function viewWard() {
  await loadPicker();
  if (isStaff() && window.__wardFor && ctx.pm && ctx.pm.some(m => m.id === window.__wardFor)) return await viewWardOf(window.__wardFor);
  window.__wardFor = null;
  const [acts, day] = await Promise.all([loadMyActs(), loadDay(me.id, today())]);
  ctx.acts = acts; ctx.day = day; ctx.juzOther = 0; ctx.wardFast = false; ctx.qr = null; if (acts.some(a => a.type === 'quran')) { try { await qpLoad(); } catch (e) { } }
  if (acts.some(a => a.monthly_juz)) { try { const t0 = new Date(); t0.setDate(t0.getDate() - (hjDay(t0) - 1)); const rows = await q('wird_logs', `select=log_date,qiyam_juz&member_id=eq.${me.id}&log_date=gte.${ymd(t0)}&log_date=lt.${today()}&qiyam_juz=gt.0`); ctx.juzOther = rows.reduce((a, r) => a + (+r.qiyam_juz || 0), 0); } catch (e) { } }
  const paint = () => {
    const sts = acts.map(a => actState(a, ctx.day)), done = sts.filter(s => s.done).length, partial = sts.filter(s => !s.done && s.val > 0).length, total = acts.length, rem = total - done, d = new Date();
    const sec = CAT_ORDER.map(c => { const l = acts.filter(a => a.category === c); if (!l.length) return ''; const dn = l.filter(a => actState(a, ctx.day).done).length; const cc=CAT_COL[c]||CAT_COL.obligations; return `<section class="v2-sec" style="--ac:${cc[0]};--at:${cc[1]};--ad:${cc[2]}"><div class="v2-sec-h"><div><h2 class="v2-h2">${CATS[c]}</h2><p class="v2-sub">${CAT_SUB[c]}</p></div><span class="c num">${n2a(dn)}/${n2a(l.length)}</span></div>${l.map(wardArticle).join('')}</section>`; }).join('');
    const y = window.scrollY;
    const HTML = wardPicker() + whiteBanner() + `<section class="v2-card v2-sum"><div class="v2-sum-top"><span>${fG.format(d)}</span><span style="display:flex;gap:8px;align-items:center"><a class="v2-pill" href="#/ward/history"><i class="ri-calendar-2-line"></i>سجل الشهر</a><span id="sync"></span></span></div>
<div class="v2-sum-body">${v2Ring(done, total, '#0B7A5A', '#E6ECF2', `<b class="num" style="font-size:23px">${n2a(done)}<span style="font-size:13px;color:#8A9AA0">/${n2a(total)}</span></b><small style="color:#52626A">مكتمل</small>`)}<div><p class="v2-sub">${esc(me.full_name)}</p><h1 class="v2-h1">${window.__fri ? 'العبادات الموسمية' : 'ورد اليوم'}</h1><p class="v2-sub">بقي ${n2a(rem)} أوراد · ${fH.format(d)}</p></div></div>
<div class="v2-mini"><div class="a"><b class="num">${n2a(done)}</b><span>مكتمل</span></div><div><b class="num">${n2a(partial)}</b><span>قيد الإنجاز</span></div><div><b class="num">${n2a(total - done - partial)}</b><span>لم يبدأ</span></div></div>
<p class="v2-lock"><i class="ri-lock-line"></i><span>القالب معتمد من شيخك ولا يمكن تعديله. الورد غير المسجل لا يُحتسب تلقائيًا، وسجل اليوم يُغلق بعد منتصف الليل.</span></p></section>` + (sec || '<div class="v2-card" style="text-align:center"><p class="v2-sub">لا توجد أوراد بعد. سيضيفها الشيخ.</p></div>');
    const wr = document.getElementById('wr'); if (ctx.wardFast && wr) { wr.innerHTML = HTML; } else { draw('<div id="wr" style="display:grid;gap:16px">' + HTML + '</div>'); window.scrollTo(0, y); }
    ctx.wardFast = true; setSync(ctx.syncState || 'idle'); bindWard(paint);
  };
  paint();
}
function hubGrid() {
  const t = (h, ic, n, s) => `<a href="#${h}"><span class="ic"><i class="${ic}"></i></span><b>${n}</b><span class="s">${s}</span></a>`;
  return `<section><div class="v2-hub">${t('/sheikh/stages', 'ri-stairs-line', 'المراحل', 'أوراد كل مرحلة وأهدافها')}${me.role === 'supervisor' ? '' : t('/sheikh/wird', 'ri-list-check-2', 'الأوراد', 'إضافة وتعديل الأوراد')}${t('/sheikh/members', 'ri-team-line', 'الأعضاء', 'بيانات الأعضاء وملاحظاتهم')}${t('/sheikh/roster', 'ri-group-2-line', 'المجموعات', 'الحلقات والأسر')}${t('/sheikh/requests', 'ri-user-add-line', 'الطلبات', 'طلبات الانضمام')}${t('/sheikh/promotions', 'ri-medal-line', 'الترقيات', 'ترقية الأعضاء بين المراحل')}</div></section>`;
}

/* ---- V2 auth + welcome ---- */
(function () {
  const st = document.createElement('style'); st.id = 'v2auth'; st.textContent = `
.ra2 .brand{display:flex;align-items:center;justify-content:center;font-weight:500}.ra2 label{display:block}.ra2 input,.ra2 select,.ra2 textarea{width:100%;box-sizing:border-box;font-family:inherit}.ra2 .btn{display:block;width:100%;box-sizing:border-box;text-align:center;text-decoration:none;border:0;cursor:pointer;font-family:inherit}.ra2 .btn.sec{border:2px solid #0B7A5A}.ra2 .feat{display:flex;align-items:center;margin-bottom:10px}.ra2 .feat i{display:flex;align-items:center;justify-content:center;flex:none}.ra2 .muted{opacity:1}.ra2 .center{text-align:center}.ra2 .lnk{text-decoration:none;font-weight:500}
.ra.ra2{background:#fff;min-height:100dvh;padding:calc(28px + env(safe-area-inset-top)) 18px 40px;font-size:15px}
.ra2 .box{max-width:440px}
.ra2 .brand{width:84px;height:84px;border-radius:26px;margin-top:10px;font-size:37px;background:linear-gradient(145deg,#10A37A,#095C44);color:#fff;box-shadow:0 16px 36px rgba(11,122,90,.32)}
.ra2 h2{font-size:30px;font-weight:500;margin:16px 0 6px;color:#0F1E1B}
.ra2 .sub{font-size:15px;opacity:1;color:#52626A;margin:0 0 22px;line-height:1.7}
.ra2 .card,.ra2 form.card{background:#fff;border:1.5px solid #E6ECF2;border-radius:22px;padding:20px;box-shadow:0 10px 30px rgba(15,30,27,.06)}
.ra2 label{font-size:14px;font-weight:500;margin:14px 0 6px;color:#0F1E1B}
.ra2 input,.ra2 select,.ra2 textarea{font-size:15px;padding:14px;border-radius:14px;border:1.5px solid #D5DDE5;background:#fff;color:#0F1E1B}
.ra2 input:focus,.ra2 select:focus,.ra2 textarea:focus{outline:3px solid #B7E1CE;border-color:#0B7A5A}
.ra2 .btn{margin-top:18px;padding:16px;border-radius:16px;font-size:16px;font-weight:500;background:#0B7A5A;color:#fff;box-shadow:0 8px 20px rgba(11,122,90,.28)}
.ra2 .btn.sec{background:#fff;color:#095C44;box-shadow:none}
.ra2 .err{font-size:13px;color:#BE123C}
.ra2 .lnk{color:#0B7A5A;font-size:14px}.ra2 p.center{font-size:14px}
.ra2 .feat{border:1.5px solid #E6ECF2;border-radius:18px;background:#fff;padding:14px;font-size:15px;gap:14px}
.ra2 .feat b{font-size:16px}.ra2 .feat .small{font-size:13px;opacity:1;color:#52626A;line-height:1.6}
.ra2 .feat i{width:48px;height:48px;border-radius:14px;font-size:21px;background:#EAF6F0;color:#0B7A5A}
.ra2 .feat.i2 i{background:#E7F8EF;color:#047857}.ra2 .feat.i3 i{background:#E0F7FA;color:#0E7490}.ra2 .feat.i4 i{background:#FFE8EE;color:#BE123C}
.ra2 .verse{background:#EAF6F0;border:1.5px solid #B7E1CE;border-radius:18px;padding:16px;text-align:center;font-size:16px;font-weight:500;color:#095C44;margin-bottom:14px;line-height:1.8}
`; document.head.appendChild(st);
})();
function authShell(inner, head) { return `<div class="ra ra2"><div class="box"><div style="display:flex;flex-direction:column;align-items:center"><div class="brand">م</div><h2>مُتَرَبِّي</h2><p class="sub">${head || 'ورد يومي تلقى به ربك'}</p></div>${inner}</div></div>`; }
function viewWelcome() {
  $app.innerHTML = authShell(`<div class="verse">أهلًا بك في مُتَرَبِّي.<br>ورد يومي منظّم وواضح، نلقى به الله.</div>
<div class="feat"><i class="ri-checkbox-circle-line"></i><div><b>ورد يومي منظّم</b><div class="muted small">سجّل أورادك كل يوم في ثوانٍ</div></div></div>
<div class="feat i2"><i class="ri-notification-3-line"></i><div><b>تذكيرات على الفون</b><div class="muted small">الورد وأذكار الصلاة وصيام الاثنين والخميس والأيام البيض</div></div></div>
<div class="feat i3"><i class="ri-team-line"></i><div><b>مجموعتك وشيخك</b><div class="muted small">متابعة مرحلتك وتقدّمك وسط إخوانك</div></div></div>
<a class="btn" href="#/login">تسجيل الدخول</a><a class="btn sec" href="#/register">إنشاء حساب جديد</a>`, 'السلام عليكم ورحمة الله وبركاته');
}

/* ===== V2 reports + settings ===== */
(function () {
  const st = document.createElement('style'); st.id = 'v2rcss';
  st.textContent = '.rp2 h2{margin:0 0 10px;font-size:17.5px;font-weight:500}.rp2 section{background:#fff;border:1.5px solid #E2E8F0;border-radius:18px;padding:16px;margin-bottom:14px}.rp2 .tot{font-size:35px;font-weight:500;color:#0B7A5A;line-height:1.1}.rp2 .row{display:flex;align-items:center;gap:10px;padding:11px 0;border-top:1px solid #EEF2F7;font-size:15px}.rp2 .row:first-of-type{border-top:0}.rp2 .nm{flex:1;font-weight:500}.rp2 .no{width:30px;height:30px;border-radius:50%;background:#D3EFE2;color:#095C44;font-weight:500;display:flex;align-items:center;justify-content:center;font-size:13px;flex:none}.rp2 .n{font-weight:500;font-size:16px;color:#0F172A}.rp2 .pill{border:2px solid #0B7A5A;background:#fff;color:#095C44;border-radius:999px;padding:9px 18px;font:inherit;font-size:14px;font-weight:500;cursor:pointer}.rp2 .pill.on{background:#0B7A5A;color:#fff}.rp2 .sub{font-size:13px;color:#475569;margin:0 0 6px}';
  st.textContent+='.sp{width:100%;max-width:100%;min-width:0;box-sizing:border-box}.sp .chips{display:flex;flex-wrap:wrap;gap:8px;max-width:100%}.sp .chip{font-size:14px;padding:9px 14px}.sp>*,.sp div{min-width:0}';document.head.appendChild(st);
})();
window.__rp2 = window.__rp2 || { days: 30 };
async function viewReports() {
  const days = window.__rp2.days, tdy = new Date(), from = new Date(tdy); from.setDate(from.getDate() - (days - 1));
  const f = ymd(from), t = ymd(tdy);
  let [members, acts, logs, parts] = await Promise.all([q('profiles', 'select=id,full_name,role&status=eq.active&order=full_name'), q('wird_activities', 'select=id,title,type&is_active=eq.true'), q('wird_logs', `select=member_id,activity_id,log_date,completed,counter_value&log_date=gte.${f}&log_date=lte.${t}&limit=20000`), q('wird_part_logs', `select=member_id,activity_id,log_date&completed=eq.true&log_date=gte.${f}&log_date=lte.${t}&limit=20000`)]);
  { const only = members.filter(m => m.role === 'member'); if (only.length) members = only; }
  const fajr = acts.find(a => a.title === 'الفجر'); const qset = new Set(acts.filter(a => a.type === 'quran').map(a => a.id));
  const rows = members.map(m => {
    const L = logs.filter(x => x.member_id === m.id && (x.completed || (+x.counter_value || 0) > 0));
    const P = parts.filter(x => x.member_id === m.id);
    const total = L.filter(x => !qset.has(x.activity_id)).length + P.length;
    const fj = fajr ? L.filter(x => x.activity_id === fajr.id).length : 0;
    const dset = new Set(L.map(x => x.log_date)); P.forEach(x => dset.add(x.log_date));
    return { n: m.full_name, total, fj, dd: dset.size };
  });
  const list = (key, unit) => [...rows].sort((a, b) => b[key] - a[key]).map((r, i) => `<div class="row"><span class="no">${n2a(i + 1)}</span><span class="nm">${esc(r.n)}</span><span class="n">${n2a(r[key])}</span><span style="font-size:12.5px;color:#64748B">${unit}</span></div>`).join('') || '<p class="sub">لا توجد بيانات بعد.</p>';
  const sum = rows.reduce((a, r) => a + r.total, 0);
  const pill = (d, l) => `<button type="button" class="pill ${days === d ? 'on' : ''}" data-d="${d}">${l}</button>`;
  $app.innerHTML = sheikhPage('/sheikh/reports', 'التقارير', `<div class="rp2"><div style="display:flex;gap:8px;margin-bottom:14px">${pill(7, 'آخر ٧ أيام')}${pill(30, 'آخر ٣٠ يومًا')}</div>
<section><h2>١. مجموع العبادات</h2><p class="sub">كل ما سجّله الأعضاء في هذه الفترة</p><div class="tot">${n2a(sum)}</div>${list('total', 'عبادة')}</section>
<section><h2>٢. صلاة الفجر</h2><p class="sub">عدد الأيام التي صُلّي فيها الفجر</p>${list('fj', 'يوم')}</section>
<section><h2>٣. الأكثر حضورًا وتسجيلًا</h2><p class="sub">عدد الأيام التي سجّل فيها العضو</p>${list('dd', 'يوم')}</section></div>`);
  $app.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { window.__rp2.days = +b.dataset.d; viewReports(); });
}
{
  const _vs = viewSettings;
  viewSettings = async function () {
    await _vs();
    try {
      if (!(me && me.role === 'super_admin')) return;
      const box = document.getElementById('lo2'); if (!box || document.getElementById('v2ed')) return;
      const l = [['/sheikh/stages', 'المراحل وأوراد كل مرحلة'], ['/sheikh/wird', 'الأوراد'], ['/sheikh/members', 'الأعضاء'], ['/sheikh/roster', 'المجموعات'], ['/sheikh/requests', 'الطلبات'], ['/sheikh/promotions', 'الترقيات']].filter(x => !(x[0] === '/sheikh/wird' && me.role === 'supervisor'));
      const d = document.createElement('section'); d.id = 'v2ed'; d.style.cssText = 'background:#fff;border:1.5px solid #B7E1CE;border-radius:18px;padding:16px;margin-bottom:14px';
      d.innerHTML = '<h2 style="margin:0 0 10px;font-size:17.5px;font-weight:500">التعديلات</h2><div style="display:grid;gap:8px">' + l.map(x => `<a href="#${x[0]}" style="display:block;padding:14px;border-radius:14px;background:#EAF6F0;color:#095C44;font-weight:500;font-size:15px;text-decoration:none">${x[1]}</a>`).join('') + '</div>';
      box.parentNode.insertBefore(d, box.previousElementSibling || box);
    } catch (e) { }
  };
}

;(function(){
  try{ if(localStorage.getItem('font3')!=='1'){ localStorage.setItem('font2','plex'); localStorage.setItem('font3','1'); } }catch(e){}
  const l=document.createElement('link'); l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500&display=swap'; document.head.appendChild(l);
  const s=document.createElement('style'); s.id='v3font';
  s.textContent=`body,body *:not(i):not([class^="ri-"]):not([class*=" ri-"]){font-weight:400!important}
b,strong,h1,h2,h3,h4,button,.num,.v2-h2,.v2-tag,.v2-reg,.v2-stat b,.v2-s2c b,th{font-weight:500!important}
small,.v2-sub,p,.mt,.muted{font-weight:300!important}
body{font-size:15px;line-height:1.7;letter-spacing:0}
.v2-sub,small{font-weight:300!important}`;
  document.head.appendChild(s);
  try{ if(typeof applyFont==='function') applyFont(); }catch(e){}
})();

/* ===== V4: circle toggles, stage amounts, page-based quran, reports nav ===== */
(function () {
  const st = document.createElement('style'); st.id = 'v4css';
  st.textContent = `
.v2-chk{width:48px;height:48px;border-radius:50%;border:2px solid var(--ac);background:#fff;color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:26px;cursor:pointer;flex:none;padding:0;transition:background .15s,transform .1s}
.v2-chk i{opacity:0}.v2-chk.on{background:var(--ac)}.v2-chk.on i{opacity:1}.v2-chk:active{transform:scale(.92)}
.v2-amt{display:inline-block;margin-top:4px;padding:3px 12px;border-radius:999px;background:var(--at);color:var(--ad);font-size:13px}
.qv{display:grid;gap:12px}
.qv .top{display:flex;align-items:baseline;justify-content:space-between;gap:10px}
.qv .big{font-size:26px;color:#0F1E1B}.qv .big small{font-size:14px;color:#52626A}
.qv .bar{height:10px;border-radius:99px;background:#E6ECF2;overflow:hidden}.qv .bar i{display:block;height:100%;background:var(--ac);border-radius:99px}
.qv .tg{background:var(--at);border-radius:16px;padding:12px 14px;color:var(--ad);line-height:1.8;font-size:14.5px}
.qv .tg b{font-size:17px}
.qv .fr{display:grid;grid-template-columns:1fr 1fr;gap:10px}
.qv label{display:block;font-size:13.5px;color:#52626A;margin-bottom:6px}
.qv input{width:100%;box-sizing:border-box;height:54px;border:1.5px solid #D5DDE5;border-radius:14px;text-align:center;font:inherit;font-size:22px;background:#fff;color:#0F1E1B}
.qv input:focus{outline:3px solid #D7D9FA;border-color:var(--ac)}
.qv .pv{font-size:13.5px;color:#52626A;text-align:center;min-height:22px;line-height:1.6}
.qv .sv{height:52px;border:0;border-radius:16px;background:var(--ac);color:#fff;font:inherit;font-size:16px;cursor:pointer}
.qv .er{color:#BE123C;font-size:13px;min-height:0}
.qv ul{list-style:none;margin:0;padding:0;display:grid;gap:8px}
.qv li{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid #E6ECF2;border-radius:14px;background:#fff;font-size:14px}
.qv li span{flex:1}.qv li small{display:block;color:#52626A;font-size:12.5px}
.qv li button{border:1px solid #F5C2CC;background:#FFF1F4;color:#BE123C;border-radius:10px;padding:6px 12px;font:inherit;font-size:13px;cursor:pointer}
.rp2 .dl{display:grid;gap:10px}.rp2 .dl .m{border:1px solid #E6ECF2;border-radius:14px;padding:10px 12px}
.rp2 .dl .m b{font-size:15px;display:block;margin-bottom:8px}
.rp2 .dl .g{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center}
.rp2 .dl .g div{border-radius:10px;background:#F3F6FA;padding:5px 0;font-size:15px;color:#0F1E1B}.rp2 .dl .g div.z{color:#9AA7AD}.rp2 .dl .g div.on{background:#D3EFE2;color:#095C44}
.rp2 .dl .g small{display:block;font-size:10.5px;color:#52626A}
`;
  document.head.appendChild(st);
})();
const _wa4 = wardArticle;
const isStepped = a => a.type === 'counter' && a.max_val == null && (a.target_count || 0) < 100;
const rak = n => n2a(n) + ' ' + (n >= 3 && n <= 10 ? 'ركعات' : 'ركعة');
const qNeedPages = a => a._half ? 10 : (a.quran_unit === 'pages' ? (a.quran_parts || 1) : (a.quran_parts || 1) * 20);
wardArticle = function (a) {
  const stt = actState(a, ctx.day), done = stt.done, ic = iconFor(a);
  const tag = t => `<span class="v2-tag">${t}</span>`; if (a.type === 'quran') a = Object.assign({}, a, { description: '' });
  const head = (right, tg, sub) => `<div class="v2-act-h"><span class="v2-ico"><i class="${ic}"></i></span><div class="v2-act-t"><h3>${esc(a.title)}</h3>${tg || ''}${a.description ? `<p>${esc(a.description)}</p>` : ''}${sub || ''}</div>${right || ''}</div>`;
  const wrap = body => `<article class="v2-act ${done ? 'done' : ''}">${body}</article>`;
  if (a.type === 'toggle') {
    const wit = /وتر/.test(a.title || '');
    const sub = wit ? `<span class="v2-amt num">${rak(1)}</span>` : `<p>إتمام مرة واحدة${done ? ' · مكتمل' : ''}</p>`;
    return wrap(head(`<button type="button" class="v2-chk ${done ? 'on' : ''}" data-a="${a.id}" data-k="t" aria-pressed="${done}" aria-label="${esc(a.title)}"><i class="ri-check-line"></i></button>`, '', sub));
  }
  if (isStepped(a)) {
    const t = a.target_count || 1;
    return wrap(head(`<button type="button" class="v2-chk ${done ? 'on' : ''}" data-a="${a.id}" data-k="s" aria-pressed="${done}" aria-label="${esc(a.title)}"><i class="ri-check-line"></i></button>`, '', `<span class="v2-amt num">${rak(t)}${done ? ' · تم' : ''}</span><p>المطلوب في مرحلتك</p>`));
  }
  if (a.type === 'quran') {
    const np = qNeedPages(a), parts = a._half ? 'نصف جزء' : (a.quran_unit === 'pages' ? n2a(a.quran_parts || 1) + ' صفحات' : (a.quran_parts === 1 ? 'جزء واحد' : a.quran_parts === 2 ? 'جزءان' : n2a(a.quran_parts) + ' أجزاء'));
    return wrap(head('', '', `<span class="v2-amt num">${parts} · ${n2a(np)} صفحة</span>`) + '<div id="qp"></div>');
  }
  return _wa4(a);
};
/* page-based quran */
const qpAbSA = ab => { const s = qIdx(QOFF, ab) + 1; return { s, a: ab - QOFF[s - 1] + 1 }; };
const qpRange = r => [qPage(qAbs(r.surah, r.from_ayah)), qPage(qAbs(r.surah, r.to_ayah))];
const qpDayPages = reads => { const set = new Set(); reads.forEach(r => { const [x, y] = qpRange(r); for (let p = x; p <= y; p++) set.add(p); }); return set; };
async function qSync(a) {
  const R = ctx.qr, td = today(), pg = qpDayPages(R.reads.filter(r => r.read_date === td)).size, unit = a._half ? 10 : (a.quran_unit === 'pages' ? 1 : 20), total = a._half ? 1 : (a.quran_parts || 1);
  const n = Math.min(total, Math.floor(pg / unit)), done = n >= total, day = ctx.day;
  day.parts = day.parts.filter(p => p.activity_id !== a.id).concat(Array.from({ length: n }, (_, i) => ({ activity_id: a.id, part_index: i, completed: true })));
  const l = day.logs.find(x => x.activity_id === a.id); if (l) { l.completed = done; l.counter_value = 0; } else day.logs.push({ activity_id: a.id, completed: done, counter_value: 0 });
  await del('wird_part_logs', `member_id=eq.${me.id}&activity_id=eq.${a.id}&log_date=eq.${td}`);
  for (let i = 0; i < n; i++) await api('/rest/v1/wird_part_logs?on_conflict=member_id,activity_id,log_date,part_index', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=representation' }, body: { tenant_id: TENANT, member_id: me.id, activity_id: a.id, log_date: td, part_index: i, completed: true } });
  await setLog(a, done, 0);
  return { pg, done };
}
function qStatusHtml(a) { return ''; }
function qpPaint() {
  const box = document.getElementById('qp'); if (!box || !ctx.qr) return;
  const qa = ctx.acts.find(x => x.type === 'quran'), R = ctx.qr, reads = R.reads, td = today();
  const need = qNeedPages(qa), todayR = reads.filter(r => r.read_date === td), pg = qpDayPages(todayR).size, pct0 = Math.min(100, Math.round(pg / need * 100));
  const prior = reads.find(r => r.read_date < td), ds = prior ? Math.min(604, qpRange(prior)[1] + 1) : 1, te = Math.min(604, ds + need - 1);
  const maxToday = todayR.length ? Math.max(...todayR.map(r => qpRange(r)[1])) : 0;
  const defF = todayR.length ? Math.min(604, maxToday + 1) : ds, defT = Math.min(604, defF + Math.max(1, need - pg) - 1);
  const sel = R.sel || (R.sel = { f: defF, t: defT });
  const nameAt = p => { const x = qpAbSA(QPG[p - 1]); return 'سورة ' + SURAH[x.s - 1][0] + ' آية ' + n2a(x.a); };
  const groups = []; todayR.slice().sort((x, y) => String(x.created_at).localeCompare(String(y.created_at))).forEach(r => { const g = groups[groups.length - 1]; if (g && g.at === r.created_at) g.rows.push(r); else groups.push({ at: r.created_at, rows: [r] }); });
  const gl = groups.map(g => { const ps = g.rows.map(qpRange), a1 = Math.min(...ps.map(x => x[0])), b1 = Math.max(...ps.map(x => x[1])); return `<li><span>من صفحة ${n2a(a1)} إلى صفحة ${n2a(b1)}<small>${n2a(b1 - a1 + 1)} صفحة</small></span><button type="button" data-qdel="${g.rows.map(r => r.id).join(',')}">حذف</button></li>`; }).join('');
  box.innerHTML = `<div class="qv"><div class="top"><div class="big num">${n2a(pg)}<small> من ${n2a(need)} صفحة</small></div><span class="v2-sub num">${pct0 >= 100 ? 'مكتمل' : 'بقي ' + n2a(Math.max(0, need - pg)) + ' صفحة'}</span></div>
<div class="bar"><i style="width:${pct0}%"></i></div>
<div class="tg">المطلوب اليوم: من صفحة <b class="num">${n2a(ds)}</b> إلى صفحة <b class="num">${n2a(te)}</b><br><span class="num">تبدأ من ${nameAt(ds)}</span></div>
<div class="fr"><div><label for="qf">من صفحة</label><input id="qf" type="number" inputmode="numeric" min="1" max="604" value="${sel.f}"></div><div><label for="qt">إلى صفحة</label><input id="qt" type="number" inputmode="numeric" min="1" max="604" value="${sel.t}"></div></div>
<div class="pv num" id="qpv"></div><button type="button" class="sv" id="qsv">سجّل القراءة</button><div class="er" id="qe"></div>
${gl ? `<ul>${gl}</ul>` : ''}</div>`;
  const qf = document.getElementById('qf'), qt = document.getElementById('qt');
  const ok = () => { const f = Math.round(+qf.value), t = Math.round(+qt.value); return f >= 1 && t >= f && t <= 604 ? [f, t] : null; };
  const pv = () => { const r = ok(); sel.f = qf.value; sel.t = qt.value; document.getElementById('qpv').textContent = r ? `${nameAt(r[0])} ← إلى نهاية صفحة ${n2a(r[1])} · ${n2a(r[1] - r[0] + 1)} صفحة` : ''; }; qf.oninput = pv; qt.oninput = pv; pv();
  document.getElementById('qsv').onclick = async () => {
    const r = ok(), e = document.getElementById('qe'); if (!r) { e.textContent = 'اكتب رقم صفحة البداية أقل من أو تساوي صفحة النهاية (من ١ إلى ٦٠٤).'; return; }
    const ab1 = QPG[r[0] - 1], ab2 = (r[1] < 604 ? QPG[r[1]] : 6236) - 1, s1 = qpAbSA(ab1), s2 = qpAbSA(ab2), rows = [];
    for (let s = s1.s; s <= s2.s; s++) rows.push({ tenant_id: TENANT, member_id: me.id, read_date: td, surah: s, from_ayah: s === s1.s ? s1.a : 1, to_ayah: s === s2.s ? s2.a : SURAH[s - 1][1] });
    try { await ins('quran_reads', rows); R.sel = null; await qpLoad(); await qSync(qa); if (ctx.wardPaint) ctx.wardPaint(); toast('تم الحفظ'); } catch (er) { toast('تعذّر الحفظ: ' + errAr(er)); }
  };
  box.querySelectorAll('[data-qdel]').forEach(b => b.onclick = async () => { try { await del('quran_reads', 'id=in.(' + b.dataset.qdel + ')'); R.sel = null; await qpLoad(); await qSync(qa); if (ctx.wardPaint) ctx.wardPaint(); } catch (er) { toast('تعذّر الحذف'); } });
}
/* nav + reports */
const _st4 = sheikhTabs;
sheikhTabs = function (a) { if (a === '/sheikh/reports') return ''; return _st4(a).replace(/<a class="chip [^"]*" href="#\/sheikh\/reports">.*?<\/a>/, ''); };
const _vr4 = viewReports;
viewReports = async function () {
  await _vr4();
  try {
    const rp = document.querySelector('.rp2'); if (!rp) return;
    const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); days.push(ymd(d)); }
    const [members, acts, logs, parts] = await Promise.all([q('profiles', 'select=id,full_name,role&status=eq.active&order=full_name'), q('wird_activities', 'select=id,type&is_active=eq.true'), q('wird_logs', `select=member_id,activity_id,log_date,completed,counter_value&log_date=gte.${days[0]}&log_date=lte.${days[6]}&limit=20000`), q('wird_part_logs', `select=member_id,activity_id,log_date&completed=eq.true&log_date=gte.${days[0]}&log_date=lte.${days[6]}&limit=20000`)]);
    let ms = members.filter(m => m.role === 'member'); if (!ms.length) ms = members;
    const qset = new Set(acts.filter(a => a.type === 'quran').map(a => a.id));
    const cnt = (m, d) => logs.filter(x => x.member_id === m.id && x.log_date === d && (x.completed || (+x.counter_value || 0) > 0) && !qset.has(x.activity_id)).length + parts.filter(x => x.member_id === m.id && x.log_date === d).length;
    const html = `<section><h2>٤. سجل الورد اليومي</h2><p class="sub">عدد ما سجّله كل عضو في كل يوم، آخر ٧ أيام</p><div class="dl">${ms.map(m => `<div class="m"><b>${esc(m.full_name)}</b><div class="g">${days.map(d => { const c = cnt(m, d); return `<div class="${c ? 'on' : 'z'} num">${n2a(c)}<small>${n2a(+d.slice(8))}/${n2a(+d.slice(5, 7))}</small></div>`; }).join('')}</div></div>`).join('') || '<p class="sub">لا توجد بيانات بعد.</p>'}</div></section>`;
    rp.insertAdjacentHTML('beforeend', html + '<section><h2>٥. جدول الورد</h2><p class="sub">الأعضاء والأوراد بعلامات ✓ و –، مرّر الجدول جانبيًا</p><div id="tblhost"></div></section>');
    window.__rp = null; await viewReportsTbl();
  } catch (e) { console.error(e); }
};

async function viewProgress2() {
  await loadMeCtx();
  const NAVC = 'style="font-size:15px"';
  const stages = await q('stages', 'select=id,name,order_index,min_days&order=order_index.asc').catch(() => []);
  const cur = stages.find(s => s.id === me.stage_id), idx = cur ? stages.indexOf(cur) : -1, next = idx >= 0 ? stages[idx + 1] : null;
  if (!cur) { draw(`${whiteBanner()}<section class="v2-card"><h1 class="v2-h1">تقدمي</h1><p class="v2-sub" style="margin-top:8px;font-size:15px">${isStaff() ? 'هذه الصفحة لمتابعة تقدّم الأعضاء في مراحلهم. حسابك إداري، ويمكنك متابعة الأعضاء من تبويب التقارير.' : 'لم يحدّد الشيخ مرحلتك بعد. سيظهر تقدمك هنا بمجرد تحديدها.'}</p></section>`); return; }
  let start = null;
  try { const r = await q('stage_records', `select=started_at&member_id=eq.${me.id}&stage_id=eq.${cur.id}&order=started_at.desc&limit=1`); if (r[0] && r[0].started_at) start = String(r[0].started_at).slice(0, 10); } catch (e) { }
  if (!start) start = String(me.created_at || today()).slice(0, 10);
  const [logs, parts] = await Promise.all([q('wird_logs', `select=log_date,completed,counter_value&member_id=eq.${me.id}&log_date=gte.${start}&limit=5000`), q('wird_part_logs', `select=log_date&member_id=eq.${me.id}&completed=eq.true&log_date=gte.${start}&limit=5000`)]).catch(() => [[], []]);
  const ds = new Set(); logs.forEach(l => { if (l.completed || (+l.counter_value || 0) > 0) ds.add(l.log_date); }); parts.forEach(p => ds.add(p.log_date));
  const need = cur.min_days || 30, got = Math.min(ds.size, need), left = Math.max(0, need - ds.size), p = Math.round(got / need * 100);
  const line = next ? (left > 0 ? `للانتقال إلى ${esc(next.name)}: بقي ${n2a(left)} ${left === 1 ? 'يوم' : 'يومًا'} من الورد، ثم يعتمد الشيخ ترقيتك.` : `أنهيت أيام ${esc(cur.name)}. بانتظار اعتماد الشيخ لترقيتك إلى ${esc(next.name)}.`) : 'أنت في المرحلة الأخيرة. بارك الله فيك.';
  const rows = stages.map((s, i) => `<div style="display:flex;align-items:center;gap:12px;padding:12px 0;${i ? 'border-top:1px solid #E6ECF2' : ''}"><span style="width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;flex:none;${i < idx ? 'background:#0B7A5A;color:#fff' : i === idx ? 'border:2px solid #0B7A5A;color:#0B7A5A' : 'border:2px solid #D5DDE5;color:#8A9AA0'}"><i class="${i < idx ? 'ri-check-line' : ''}">${i < idx ? '' : n2a(i + 1)}</i></span><span style="flex:1;font-size:15px;${i === idx ? 'color:#095C44' : i > idx ? 'color:#8A9AA0' : ''}">${esc(s.name)}</span>${i === idx ? '<span class="v2-tag">مرحلتك الآن</span>' : ''}</div>`).join('');
  draw(`${whiteBanner()}<section class="v2-card"><p class="v2-sub">مرحلتك الحالية</p><h1 class="v2-h1" style="margin:4px 0 14px">${esc(cur.name)}</h1>
<div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:8px"><span style="font-size:15px">أيام الورد</span><span class="num" style="font-size:20px">${n2a(got)} <span style="font-size:14px;color:#52626A">من ${n2a(need)} يومًا</span></span></div>
<div style="height:12px;border-radius:99px;background:#E6ECF2;overflow:hidden"><i style="display:block;height:100%;width:${p}%;background:#0B7A5A;border-radius:99px"></i></div>
<p class="v2-sub" style="margin-top:14px;font-size:15px;line-height:1.9">${line}</p></section>
<section class="v2-card"><h2 class="v2-h2">المراحل</h2>${rows}</section>`);
}

/* ---- Friday feast window ---- */
function maghribAt(d) {
  const r = Math.PI / 180, lat = 30.04, lon = 31.24, N = Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5);
  const dec = 23.44 * r * Math.sin(2 * Math.PI * (284 + N) / 365), B = 2 * Math.PI * (N - 81) / 364, eot = 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
  const H = Math.acos((Math.sin(-0.833 * r) - Math.sin(lat * r) * Math.sin(dec)) / (Math.cos(lat * r) * Math.cos(dec))) / r;
  const utcMin = 720 - 4 * lon - eot + 4 * H + 2;
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) + utcMin * 60000);
}
function friWindow() {
  if (window.__friForce) return true;
  const n = new Date(), w = n.getDay(); return w === 5 || (w === 4 && n >= maghribAt(n));
}
function friDate() { const n = new Date(); if (n.getDay() === 4) n.setDate(n.getDate() + 1); return ymd(n); }
function friBanner() {
  if (!friWindow() || window.__friHas === false) return '';
  return `<a href="#/friday" class="fri-b"><span class="ic"><i class="ri-moon-clear-line"></i></span><span class="t"><b>العبادات الموسمية</b><small>ورد الجمعة. اضغط للتسجيل</small></span><i class="ri-arrow-left-s-line"></i></a>`;
}
(function () { const st = document.createElement('style'); st.textContent = `.fri-b{display:flex;align-items:center;gap:12px;background:#fff;border:2px solid #0B7A5A;border-radius:20px;padding:12px 14px;text-decoration:none;color:#0F1E1B;box-shadow:0 10px 24px rgba(11,122,90,.18);margin-bottom:14px}.fri-b .ic{width:44px;height:44px;border-radius:14px;background:#0B7A5A;color:#fff;display:flex;align-items:center;justify-content:center;font-size:21px}.fri-b .t{flex:1;display:grid;gap:2px}.fri-b b{font-size:15.5px;font-weight:500;color:#095C44}.fri-b small{font-size:12.5px;color:#52626A;line-height:1.6}.fri-b>i{font-size:22px;color:#0B7A5A}`; document.head.appendChild(st); })();
async function viewFriday() {
  if (!friWindow()) { draw(`${whiteBanner()}<section class="v2-card" style="text-align:center"><h1 class="v2-h1">العبادات الموسمية</h1><p class="v2-sub">تُسجَّل من مغرب الخميس إلى نهاية الجمعة.</p><a class="v2-btn" href="#/">الرئيسية</a></section>`); return; }
  window.__fri = true; window.__fd = friDate(); return await viewWard();
}

function tblIn(r, t, h, note) { return document.getElementById('tblhost') ? h + (note ? `<p class="sub" style="margin-top:8px">${note}</p>` : '') : sheikhPage(r, t, h, note); }
function tblOut(h) { const t = document.getElementById('tblhost'); if (t) t.innerHTML = h; else $app.innerHTML = h; }

/* ---- المنافسة ---- */
(function () { const st = document.createElement('style'); st.textContent = `.cp-row{display:grid;grid-template-columns:34px 1fr auto;gap:6px 12px;align-items:center;padding:14px 0;border-top:1px solid #E6ECF2}.cp-row:first-child{border-top:0}.cp-no{width:34px;height:34px;border-radius:50%;background:#EAF6F0;color:#095C44;display:flex;align-items:center;justify-content:center;font-size:14px}.cp-row.one .cp-no{background:#0B7A5A;color:#fff;font-size:18px}.cp-nm{font-size:15.5px;display:flex;align-items:center;gap:6px}.cp-nm i{color:#0B7A5A;font-size:17px}.cp-n{font-size:15px;color:#095C44}.cp-bar{grid-column:2/4;height:10px;border-radius:99px;background:#E6ECF2;overflow:hidden}.cp-bar i{display:block;height:100%;background:#0B7A5A;border-radius:99px}.cp-sel{width:100%;box-sizing:border-box;height:50px;border:1.5px solid #D5DDE5;border-radius:14px;background:#fff;font:inherit;font-size:15px;padding:0 12px;margin-top:10px}.cp-lnk{display:flex;align-items:center;gap:12px;background:#fff;border:1.5px solid #B7E1CE;border-radius:18px;padding:14px;text-decoration:none;color:#095C44;margin-bottom:14px}.cp-lnk .ic{width:42px;height:42px;border-radius:13px;background:#EAF6F0;display:flex;align-items:center;justify-content:center;font-size:20px;color:#0B7A5A}.cp-lnk b{font-size:15.5px;font-weight:500;display:block}.cp-lnk small{font-size:12.5px;color:#52626A}`; document.head.appendChild(st); })();
function hjMonthStarts(n) {
  const out = []; let d = new Date(); d.setHours(12, 0, 0, 0);
  for (let i = 0; i < n; i++) { while (hjDay(d) > 1) d.setDate(d.getDate() - 1); out.push(new Date(d)); d = new Date(d); d.setDate(d.getDate() - 1); }
  return out;
}
async function viewCompete() {
  const starts = hjMonthStarts(6), k = Math.min(Math.max(+(window.__cpm || 0), 0), starts.length - 1); window.__cpm = k;
  const s0 = starts[k], nxt = new Date(s0); nxt.setDate(nxt.getDate() + 29); while (hjDay(nxt) > 1 || nxt <= s0) nxt.setDate(nxt.getDate() + 1);
  const tdy = new Date(), endD = new Date(Math.min(nxt.getTime() - 864e5, tdy.getTime())), f = ymd(s0), t = ymd(endD), elapsed = Math.max(1, Math.round((endD - s0) / 864e5) + 1);
  let members = [], acts = [], sw = [], logs = [], parts = [];
  try { [members, acts, sw, logs, parts] = await Promise.all([q('profiles', 'select=id,full_name,role,stage_id&status=eq.active&order=full_name'), q('wird_activities', 'select=id,type,day_rule,grp&is_active=eq.true'), q('stage_wird', 'select=stage_id,activity_id,enabled&limit=2000'), q('wird_logs', `select=member_id,activity_id,log_date,completed,counter_value&log_date=gte.${f}&log_date=lte.${t}&limit=30000`), q('wird_part_logs', `select=member_id,activity_id,log_date&completed=eq.true&log_date=gte.${f}&log_date=lte.${t}&limit=30000`)]); } catch (e) { }
  { const only = members.filter(m => m.role === 'member'); if (only.length) members = only; }
  const day = acts.filter(a => a.day_rule !== 'fri' && a.day_rule !== 'fast' && a.type !== 'quran'), dset = new Set(day.map(a => a.id)), swm = {}; sw.forEach(r => swm[r.stage_id + '|' + r.activity_id] = r.enabled);
  const rows = members.map(m => {
    const en = day.filter(a => !m.stage_id || !sw.length || swm[m.stage_id + '|' + a.id]).length;
    const c = logs.filter(x => x.member_id === m.id && dset.has(x.activity_id) && (x.completed || (+x.counter_value || 0) > 0)).length + parts.filter(x => x.member_id === m.id && dset.has(x.activity_id)).length;
    const exp = Math.max(1, en * elapsed); return { n: m.full_name, c, p: Math.min(100, Math.round(c / exp * 100)) };
  }).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n, 'ar'));
  const list = rows.map((r, i) => `<div class="cp-row ${i === 0 && r.c ? 'one' : ''}"><span class="cp-no num">${i === 0 && r.c ? '<i class="ri-vip-crown-2-fill"></i>' : n2a(i + 1)}</span><span class="cp-nm">${esc(r.n)} <i class="${i < 3 && r.c ? 'ri-star-fill' : 'ri-star-line'}"></i></span><span class="cp-n num">${n2a(r.c)} <small style="font-size:12px;color:#52626A">عبادة · ${n2a(r.p)}٪</small></span><span class="cp-bar"><i style="width:${r.p}%"></i></span></div>`).join('') || '<p class="v2-sub">لا توجد بيانات بعد.</p>';
  draw(`${whiteBanner()}<section class="v2-card"><h1 class="v2-h1">المنافسة</h1><p class="v2-sub" style="margin-top:6px">ترتيب الأعضاء بعدد ما سجّلوه من أوراد في الشهر</p><select id="cpm" class="cp-sel">${starts.map((d, i) => `<option value="${i}" ${i === k ? 'selected' : ''}>${esc(hjTitle(d))}</option>`).join('')}</select></section><section class="v2-card">${list}</section>`);
  document.getElementById('cpm').onchange = e => { window.__cpm = +e.target.value; viewCompete(); };
}
function cpLink() { return `<a class="cp-lnk" href="#/compete"><span class="ic"><i class="ri-trophy-line"></i></span><span><b>المنافسة</b><small>ترتيب الأعضاء ونسبة تسجيلهم هذا الشهر</small></span></a>`; }
(function () { const st = document.createElement('style'); st.textContent = `.rv td.no,.rv td[data-k=no]{background:transparent!important;color:#DC2626!important}.rv td.ok{color:#16A34A!important}.rv td.na{background:#F6F8F7!important}`; document.head.appendChild(st); })();

/* ---- roles, nav, presence ---- */
V2_ICONS['/compete'] = 'ri-trophy-line';
function v2Nav(all) {
  const r = me && me.role;
  if (r === 'super_admin') return [['/', 'الرئيسية'], ['/ward', 'وردي'], ['/sheikh/reports', 'التقارير'], ['/compete', 'المنافسة'], ['/sheikh', 'الإدارة'], ['/settings', 'الإعدادات']];
  if (isStaff()) return [['/', 'الرئيسية'], ['/sheikh/reports', 'التقارير'], ['/compete', 'المنافسة'], ['/settings', 'الإعدادات']];
  return [['/', 'الرئيسية'], ['/ward', 'وردي'], ['/progress', 'تقدمي'], ['/compete', 'المنافسة'], ['/group', 'مجموعتي'], ['/settings', 'الإعدادات']];
}
{
  const _hg = hubGrid; hubGrid = function () { return (window.__home || !(me && me.role === 'super_admin')) ? '' : _hg(); };
  const _st6 = sheikhTabs; sheikhTabs = function (a) { return (window.__home || !(me && me.role === 'super_admin')) ? '' : _st6(a); };
}
(function () {
  const st = document.createElement('style'); st.textContent = `.live{display:flex;align-items:center;gap:8px;background:#EAF6F0;color:#095C44;border-radius:999px;padding:8px 16px;font-size:14px;width:fit-content;margin:0 0 14px}.live i{width:9px;height:9px;border-radius:50%;background:#0B7A5A;box-shadow:0 0 0 4px rgba(11,122,90,.2)}`; document.head.appendChild(st);
  let started = false, since = new Date().toISOString(), nm = {}, tt = {}, seen = {}, queue = [], qt = null;
  const beat = async () => { try { await api('/rest/v1/presence?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: { user_id: me.id, tenant_id: me.tenant_id, seen_at: new Date().toISOString() } }); } catch (e) { } };
  const cnt = async () => { try { const el = document.getElementById('live'); if (!el) return; const r = await q('presence', 'select=user_id&seen_at=gte.' + new Date(Date.now() - 3 * 60000).toISOString()); const n = Math.max(1, r.length); el.innerHTML = `<i></i><span>${n === 1 ? 'نشط واحد الآن' : n === 2 ? 'نشطان الآن' : n2a(n) + ' نشطين الآن'}</span>`; } catch (e) { } };
  const pump = () => { if (qt || !queue.length) return; toast(queue.shift()); qt = setTimeout(() => { qt = null; pump(); }, 3200); };
  const poll = async () => {
    try {
      const rows = await q('wird_logs', `select=member_id,activity_id,completed,counter_value,recorded_at&recorded_at=gt.${encodeURIComponent(since)}&member_id=neq.${me.id}&order=recorded_at.asc&limit=10`);
      if (!rows.length) return; since = rows[rows.length - 1].recorded_at;
      const ms = [...new Set(rows.map(r => r.member_id))].filter(x => !nm[x]), as = [...new Set(rows.map(r => r.activity_id))].filter(x => !tt[x]);
      if (ms.length) (await q('profiles', 'select=id,full_name&id=in.(' + ms.join(',') + ')')).forEach(p => nm[p.id] = (p.full_name || '').trim().split(/\s+/).slice(0, 2).join(' '));
      if (as.length) (await q('wird_activities', 'select=id,title&id=in.(' + as.join(',') + ')')).forEach(a => tt[a.id] = a.title);
      rows.forEach(r => { if (!(r.completed || (+r.counter_value || 0) > 0)) return; const k = r.member_id + r.activity_id, n = Date.now(); if (seen[k] && n - seen[k] < 300000) return; seen[k] = n; if (nm[r.member_id] && tt[r.activity_id]) queue.push(`${nm[r.member_id]} سجّل ${tt[r.activity_id]}`); });
      pump();
    } catch (e) { }
  };
  const ensure = () => {
    if (!S || !me) return;
    window.__cnt = cnt; if (route === '/' && !isStaff()) { const m = document.querySelector('.v2-main'); if (m && !document.getElementById('live')) { m.insertAdjacentHTML('afterbegin', '<div id="live" class="live"></div>'); cnt(); } }
    if (!started) { started = true; beat(); setInterval(() => { if (!document.hidden) beat(); }, 60000); setInterval(() => { if (!document.hidden) { poll(); cnt(); } }, 20000); }
  };
  new MutationObserver(ensure).observe($app, { childList: true });
})();

/* ---- المنافسة v2 ---- */
(function () { const st = document.createElement('style'); st.textContent = `.pd{display:grid;grid-template-columns:1fr 1.15fr 1fr;gap:10px;align-items:end;margin-bottom:6px}.pd .c{background:#fff;border:1.5px solid #B7E1CE;border-radius:20px;padding:14px 8px;text-align:center;display:grid;gap:4px;justify-items:center}.pd .c.f{background:linear-gradient(160deg,#0C6048,#07422F);color:#fff;border:0;padding:20px 8px;box-shadow:0 14px 30px rgba(6,56,42,.28)}.pd .c .m{width:42px;height:42px;border-radius:50%;background:#EAF6F0;color:#095C44;display:flex;align-items:center;justify-content:center;font-size:20px}.pd .c.f .m{width:52px;height:52px;background:#fff;color:#0B7A5A;font-size:28px}.pd .c b{font-size:14px;font-weight:500;line-height:1.5}.pd .c small{font-size:12.5px;opacity:.85}.lb h3{font-size:15.5px;font-weight:500;margin:0 0 6px;display:flex;align-items:center;gap:8px}.lb h3 i{color:#0B7A5A}.lb .r{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid #E6ECF2;font-size:14.5px}.lb .r:first-of-type{border-top:0}.lb .r span:last-child{color:#095C44}`; document.head.appendChild(st); })();
async function viewCompete() {
  const starts = hjMonthStarts(6), k = Math.min(Math.max(+(window.__cpm || 0), 0), starts.length - 1); window.__cpm = k;
  const s0 = starts[k], nxt = new Date(s0); nxt.setDate(nxt.getDate() + 29); while (hjDay(nxt) > 1 || nxt <= s0) nxt.setDate(nxt.getDate() + 1);
  const tdy = new Date(), endD = new Date(Math.min(nxt.getTime() - 864e5, tdy.getTime())), f = ymd(s0), t = ymd(endD), elapsed = Math.max(1, Math.round((endD - s0) / 864e5) + 1);
  let members = [], acts = [], sw = [], logs = [], parts = [];
  try { [members, acts, sw, logs, parts] = await Promise.all([q('profiles', 'select=id,full_name,role,stage_id&status=eq.active&order=full_name'), q('wird_activities', 'select=id,title,type,day_rule&is_active=eq.true'), q('stage_wird', 'select=stage_id,activity_id,enabled&limit=2000'), q('wird_logs', `select=member_id,activity_id,log_date,completed,counter_value&log_date=gte.${f}&log_date=lte.${t}&limit=30000`), q('wird_part_logs', `select=member_id,activity_id,log_date&completed=eq.true&log_date=gte.${f}&log_date=lte.${t}&limit=30000`)]); } catch (e) { }
  { const only = members.filter(m => m.role === 'member'); if (only.length) members = only; }
  const day = acts.filter(a => a.day_rule !== 'fri' && a.day_rule !== 'fast' && a.type !== 'quran'), dset = new Set(day.map(a => a.id)), swm = {}; sw.forEach(r => swm[r.stage_id + '|' + r.activity_id] = r.enabled);
  const fajr = acts.find(a => a.title === 'الفجر'), good = x => x.completed || (+x.counter_value || 0) > 0;
  const rows = members.map(m => {
    const en = day.filter(a => !m.stage_id || !sw.length || swm[m.stage_id + '|' + a.id]).length, L = logs.filter(x => x.member_id === m.id && good(x)), P = parts.filter(x => x.member_id === m.id && dset.has(x.activity_id));
    const c = L.filter(x => dset.has(x.activity_id)).length + P.length, fj = fajr ? L.filter(x => x.activity_id === fajr.id).length : 0, dd = new Set(L.map(x => x.log_date).concat(P.map(x => x.log_date))).size;
    return { n: m.full_name, c, fj, dd, p: Math.min(100, Math.round(c / Math.max(1, en * elapsed) * 100)) };
  }).sort((a, b) => b.c - a.c || a.n.localeCompare(b.n, 'ar'));
  const sh = n => (n || '').trim().split(/\s+/).slice(0, 2).join(' ');
  const pod = rows.slice(0, 3), card = (r, i) => r ? `<div class="c ${i === 0 ? 'f' : ''}"><span class="m num">${i === 0 ? '<i class="ri-vip-crown-2-fill"></i>' : n2a(i + 1)}</span><b>${esc(sh(r.n))}</b><small class="num">${n2a(r.c)} عبادة</small></div>` : '<div></div>';
  const podium = rows.length ? `<div class="pd">${card(pod[1], 1)}${card(pod[0], 0)}${card(pod[2], 2)}</div>` : '';
  const rest = rows.slice(3).map((r, i) => `<div class="cp-row"><span class="cp-no num">${n2a(i + 4)}</span><span class="cp-nm">${esc(r.n)} <i class="ri-star-line"></i></span><span class="cp-n num">${n2a(r.c)} <small style="font-size:12px;color:#52626A">عبادة · ${n2a(r.p)}٪</small></span><span class="cp-bar"><i style="width:${r.p}%"></i></span></div>`).join('');
  const lb = (ic, title, key, unit) => `<section class="v2-card lb"><h3><i class="${ic}"></i>${title}</h3>${[...rows].sort((a, b) => b[key] - a[key]).slice(0, 3).map((r, i) => `<div class="r"><span>${n2a(i + 1)}. ${esc(sh(r.n))}</span><span class="num">${n2a(r[key])} ${unit}</span></div>`).join('') || '<p class="v2-sub">لا توجد بيانات بعد.</p>'}</section>`;
  draw(`${whiteBanner()}<section class="v2-card"><h1 class="v2-h1">المنافسة</h1><p class="v2-sub" style="margin-top:6px">ترتيب الأعضاء بعدد ما سجّلوه من أوراد في الشهر</p><select id="cpm" class="cp-sel">${starts.map((d, i) => `<option value="${i}" ${i === k ? 'selected' : ''}>${esc(hjTitle(d))}</option>`).join('')}</select></section>${podium}${rest ? `<section class="v2-card">${rest}</section>` : ''}${rows.length ? '' : '<section class="v2-card"><p class="v2-sub">لا توجد بيانات بعد.</p></section>'}${lb('ri-sun-foggy-line', 'الأكثر التزامًا بالفجر', 'fj', 'يوم')}${lb('ri-calendar-check-line', 'الأكثر حضورًا', 'dd', 'يوم')}${lb('ri-star-line', 'الأكثر عبادات', 'c', 'عبادة')}`);
  document.getElementById('cpm').onchange = e => { window.__cpm = +e.target.value; viewCompete(); };
}
/* ---- جدول التقارير v3 ---- */
(function () { const st = document.createElement('style'); st.textContent = `.tc{display:grid;gap:10px;margin-bottom:12px}.tc select,.tc input{width:100%;box-sizing:border-box;height:46px;border:1.5px solid #D5DDE5;border-radius:12px;background:#fff;font:inherit;font-size:14.5px;padding:0 10px;color:#0F1E1B}.tc .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tc label{font-size:12.5px;color:#52626A;display:grid;gap:4px}.tc .bt{display:flex;gap:8px}.tc .bt button{flex:1;height:46px;border-radius:14px;border:1.5px solid #0B7A5A;background:#fff;color:#0B7A5A;font:inherit;font-size:14.5px;cursor:pointer}.tc .bt button.p{background:#0B7A5A;color:#fff}.tw3{max-height:68vh;overflow:auto;border:1.5px solid #CFE7DA;border-radius:16px;background:#fff}.t3{border-collapse:separate;border-spacing:0;min-width:100%;font-size:13.5px;direction:rtl}.t3 th{position:sticky;top:0;z-index:2;background:#0B7A5A;color:#fff;font-weight:400;padding:10px 8px;white-space:nowrap;min-width:64px}.t3 th:first-child,.t3 td:first-child{position:sticky;right:0;z-index:3;background:#EAF6F0;color:#0F1E1B;min-width:84px;text-align:right;padding:8px 10px;white-space:nowrap;border-left:1.5px solid #CFE7DA}.t3 th:first-child{background:#095C44;color:#fff;z-index:4}.t3 td{text-align:center;padding:8px 6px;border-bottom:1px solid #EEF3F0;font-size:16px}.t3 tr.fr td{background:#F4FBF7}.t3 td.y{color:#16A34A}.t3 td.n{color:#DC2626}.t3 tfoot td{position:sticky;bottom:0;background:#EAF6F0;color:#095C44;font-size:13.5px;border-top:1.5px solid #CFE7DA}.t3 tfoot td:first-child{z-index:4}.t3 tfoot tr+tr td{bottom:36px}`; document.head.appendChild(st); })();
function rpHtml(d) {
  return `<table class="t3"><thead><tr><th>اليوم</th>${d.acts.map(a => `<th>${esc(a.title)}</th>`).join('')}</tr></thead><tbody>${d.rows.map(r => `<tr class="${r.fr ? 'fr' : ''}"><td>${r.lab}</td>${r.c.map(x => `<td class="${x === 1 ? 'y' : x === 0 ? 'n' : ''}">${x === 1 ? '✓' : x === 0 ? '✗' : ''}</td>`).join('')}</tr>`).join('')}</tbody><tfoot><tr><td>المنجز</td>${d.tot.map(t => `<td class="num">${n2a(t[0])}</td>`).join('')}</tr><tr><td>المستحق</td>${d.tot.map(t => `<td class="num">${n2a(t[1])}</td>`).join('')}</tr></tfoot></table>`;
}
async function viewReportsTbl(st) {
  const host = document.getElementById('tblhost'); if (!host) return;
  st = st || window.__rp3 || {}; window.__rp3 = st; if (st.mi == null) st.mi = 0;
  const starts = hjMonthStarts(6); let from, to;
  if (st.from && st.to && st.from <= st.to) { from = st.from; to = st.to; } else { const s0 = starts[Math.min(st.mi, starts.length - 1)], nx = new Date(s0); nx.setDate(nx.getDate() + 29); while (hjDay(nx) > 1 || nx <= s0) nx.setDate(nx.getDate() + 1); from = ymd(s0); to = ymd(new Date(Math.min(nx.getTime() - 864e5, Date.now()))); }
  const dates = []; for (let d = new Date(from + 'T12:00:00'); ymd(d) <= to && dates.length < 62; d.setDate(d.getDate() + 1)) dates.push(new Date(d));
  let members = [], acts = [], sw = [];
  try { [members, acts, sw] = await Promise.all([q('profiles', 'select=id,full_name,role,stage_id&status=eq.active&order=full_name'), q('wird_activities', 'select=id,title,type,day_rule,order_index&is_active=eq.true&order=order_index.asc'), q('stage_wird', 'select=stage_id,activity_id,enabled&limit=2000')]); } catch (e) { }
  { const only = members.filter(m => m.role === 'member'); if (only.length) members = only; }
  if (!members.length) { host.innerHTML = '<p class="v2-sub">لا يوجد أعضاء بعد.</p>'; return; }
  if (!members.some(m => m.id === st.member)) st.member = members[0].id;
  const m = members.find(x => x.id === st.member), swm = {}; sw.forEach(r => swm[r.stage_id + '|' + r.activity_id] = r.enabled);
  const allMine = acts.filter(a => !m.stage_id || !sw.length || swm[m.stage_id + '|' + a.id]), mine = allMine.filter(a => a.day_rule !== 'fri'), friA = allMine.filter(a => a.day_rule === 'fri');
  let logs = [], parts = [];
  try { [logs, parts] = await Promise.all([q('wird_logs', `select=activity_id,log_date,completed,counter_value&member_id=eq.${m.id}&log_date=gte.${from}&log_date=lte.${to}&limit=5000`), q('wird_part_logs', `select=activity_id,log_date&member_id=eq.${m.id}&completed=eq.true&log_date=gte.${from}&log_date=lte.${to}&limit=5000`)]); } catch (e) { }
  const got = {}; logs.forEach(l => { if (l.completed) got[l.activity_id + l.log_date] = 1; }); parts.forEach(p => { got[p.activity_id + p.log_date] = 1; });
  const todayS = ymd(new Date()), DN = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], tot = mine.map(() => [0, 0]);
  const rows = dates.map(d => { const k = ymd(d), fr = d.getDay() === 5; return { fr, lab: `${n2a(d.getDate())}/${n2a(d.getMonth() + 1)} ${DN[d.getDay()]}`, c: mine.map((a, i) => { const ok = got[a.id + k]; if (a.day_rule === 'fri' && !fr) return null; if (a.day_rule === 'fast') { if (ok) { tot[i][0]++; tot[i][1]++; return 1; } return null; } if (k > todayS) return null; tot[i][1]++; if (ok) { tot[i][0]++; return 1; } return 0; }) }; });
  const fcols = friA.map(a => ({ a, c: [0, 0] })); const frows = dates.filter(d => d.getDay() === 5 && ymd(d) <= todayS).map(d => ({ fr: true, lab: `${n2a(d.getDate())}/${n2a(d.getMonth() + 1)} الجمعة`, c: friA.map((a, i) => { const ok = got[a.id + ymd(d)]; fcols[i].c[1]++; if (ok) fcols[i].c[0]++; return ok ? 1 : 0; }) }));
  const friHtml = friA.length ? `<p class="v2-sub" style="margin:14px 2px 6px">العبادات الموسمية (الجمعة)</p><div class="tw3" style="max-height:none">${rpHtml({ acts: friA, rows: frows, tot: fcols.map(x => x.c) })}</div>` : '';
  const d = { acts: mine, rows, tot }; window.__rp3d = { d, name: m.full_name, from, to, title: (st.from && st.to) ? `الورد: من ${from} إلى ${to}` : `الورد: شهر ${hjTitle(starts[Math.min(st.mi, starts.length - 1)])}` };
  const fi = mine.findIndex(a => a.title === 'الفجر'), fjTxt = fi >= 0 ? `الفجر: ${n2a(tot[fi][0])} من ${n2a(tot[fi][1])} يومًا` : '';
  host.innerHTML = `<div class="tc"><label>العضو<select id="r3m">${members.map(x => `<option value="${x.id}" ${x.id === m.id ? 'selected' : ''}>${esc(x.full_name)}</option>`).join('')}</select></label><label>الشهر<select id="r3mi">${starts.map((s, i) => `<option value="${i}" ${!st.from && i === st.mi ? 'selected' : ''}>${esc(hjTitle(s))}</option>`).join('')}</select></label><div class="two"><label>من<input type="date" id="r3f" value="${from}"></label><label>إلى<input type="date" id="r3t" value="${to}"></label></div><div class="bt"><button class="p" id="r3pdf">تصدير PDF</button><button id="r3png">تصدير صورة</button></div></div><p class="v2-sub" style="margin:0 2px 8px">${esc(m.full_name)} · ${fjTxt}</p><div class="tw3">${rpHtml(d)}</div>${friHtml}`;
  document.getElementById('r3m').onchange = e => { st.member = e.target.value; viewReportsTbl(st); };
  document.getElementById('r3mi').onchange = e => { st.mi = +e.target.value; st.from = st.to = null; viewReportsTbl(st); };
  const g = () => { const a = document.getElementById('r3f').value, b = document.getElementById('r3t').value; if (a && b && a <= b) { st.from = a; st.to = b; viewReportsTbl(st); } };
  document.getElementById('r3f').onchange = g; document.getElementById('r3t').onchange = g;
  const wrap = () => { const w = window.__rp3d; return `<div dir="rtl" style="background:#fff;padding:26px;width:max-content"><div style="text-align:center;margin-bottom:16px"><div style="font-size:38px;color:#095C44;font-weight:500;line-height:1.5">${esc(w.name)}</div><div style="font-size:22px;color:#0F1E1B;font-weight:400">${esc(w.title)}</div><div style="font-size:14px;color:#52626A">مُتَرَبِّي · متابعة الورد</div></div>${rpHtml(w.d)}</div>`; };
  document.getElementById('r3png').onclick = async () => {
    try {
      toast('جارٍ تجهيز الصورة...');
      if (!window.html2canvas) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/html2canvas@1.4.1/dist/html2canvas.min.js'; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
      const css = `body{margin:0;background:#fff;font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;font-weight:300;color:#0F1E1B}.t3{border-collapse:collapse;direction:rtl;font-size:14px}.t3 th{background:#0B7A5A;color:#fff;font-weight:400;padding:10px 12px;white-space:nowrap}.t3 td{text-align:center;padding:8px 12px;border-bottom:1px solid #DCE9E2;font-size:17px}.t3 td:first-child{text-align:right;background:#EAF6F0;white-space:nowrap;font-size:14px}.t3 th:first-child{background:#095C44}.t3 tr.fr td{background:#F4FBF7}.t3 td.y{color:#16A34A}.t3 td.n{color:#DC2626}.t3 tfoot td{background:#EAF6F0;color:#095C44;font-size:14px}`;
      const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-99999px;top:0;width:1600px;height:900px;border:0';
      fr.srcdoc = `<!doctype html><html dir="rtl"><head><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500&display=swap"><style>${css}</style></head><body>${wrap()}</body></html>`;
      document.body.appendChild(fr); await new Promise(r => { fr.onload = r; }); await new Promise(r => setTimeout(r, 900));
      const c0 = await window.html2canvas(fr.contentDocument.body, { scale: 2, backgroundColor: '#ffffff', windowWidth: 1600 }); fr.remove(); const cv = document.createElement('canvas'); cv.width = 3508; cv.height = 2480; const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 3508, 2480); const k = Math.min(3508 / c0.width, 2480 / c0.height); cx.drawImage(c0, (3508 - c0.width * k) / 2, 0, c0.width * k, c0.height * k);
      window.__rpPng = cv.toDataURL('image/png'); const a = document.createElement('a'); a.href = window.__rpPng; a.download = 'wird-report.png'; document.body.appendChild(a); a.click(); a.remove(); toast('تم تجهيز الصورة');
    } catch (e) { toast('تعذّر تصدير الصورة'); }
  };
  document.getElementById('r3pdf').onclick = () => {
    const w = window.open('', '_blank'); if (!w) { toast('اسمح بالنوافذ المنبثقة للتصدير'); return; }
    w.document.write(`<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>تقرير الورد</title><style>body{font-family:'IBM Plex Sans Arabic',Tahoma,sans-serif;margin:16px;color:#0F1E1B;font-weight:300}table{border-collapse:collapse;width:100%;font-size:8px;table-layout:fixed}th{background:#0B7A5A;color:#fff;font-weight:400;padding:3px 1px;-webkit-print-color-adjust:exact;print-color-adjust:exact}td{border:1px solid #DCE9E2;text-align:center;padding:1px}td:first-child{text-align:right;background:#EAF6F0;-webkit-print-color-adjust:exact;print-color-adjust:exact}td.y{color:#16A34A}td.n{color:#DC2626}tr.fr td{background:#F4FBF7}tfoot td{background:#EAF6F0;color:#095C44}h2{color:#095C44;font-weight:500}@page{size:A4 landscape;margin:6mm}</style></head><body><div style="text-align:center;margin-bottom:8px"><div style="font-size:26px;color:#095C44;font-weight:500">${esc(window.__rp3d.name)}</div><div style="font-size:15px">${esc(window.__rp3d.title)}</div></div>${rpHtml(window.__rp3d.d)}<script>setTimeout(()=>print(),400)<\/script></body></html>`); w.document.close();
  };
}
(function () { const st = document.createElement('style'); st.textContent = `.pd .c.f .m i,.cp-row.one .cp-no i{color:#E0A800!important}.pd .c.f .m{background:#fff!important}.cp-row.one .cp-no{background:#fff!important;border:1.5px solid #E0A800}`; document.head.appendChild(st); })();


async function myRoster() { try { const r = (await q('roster_members', 'select=group_id,is_leader&user_id=eq.' + me.id + '&limit=1'))[0]; if (!r) return null; const g = (await q('roster_groups', 'select=name&id=eq.' + r.group_id))[0]; return { name: g ? g.name : '', leader: !!r.is_leader }; } catch (e) { return null; } }
/* ---- staff home hero ---- */
{
  const _vs7 = viewSheikh;
  viewSheikh = async function () {
    const _pre = (window.__home && me) ? (() => { const cur = me; return Promise.all([
      q('profiles', 'select=id&role=eq.member&status=eq.active'),
      q('wird_logs', `select=member_id&log_date=eq.${today()}&completed=eq.true&limit=5000`),
      (async () => { try { if (cur.stage_id) return ((await q('stages', 'select=name&id=eq.' + cur.stage_id))[0] || {}).name || ''; } catch (e) { } return ''; })(),
      myRoster(),
      (async () => { if (cur.role === 'super_admin') { try { const [ma, md] = await Promise.all([loadMyActs(), loadDay(cur.id, today())]); const sts = ma.map(a => actState(a, md)); return { done: sts.filter(x => x.done).length, total: ma.length }; } catch (e) { } } return null; })()
    ]); })() : null; if (_pre) _pre.catch(() => { });
    await _vs7();
    try {
      if (!window.__home) return; const m = document.querySelector('.v2-main'); if (!m || m.querySelector('.v2-hero')) return;
      const [ms, lg, stN, rg, own] = await _pre;
       const big = t => '<span style="font-size:16px;font-weight:600">' + esc(t) + '</span>'; const yl = t => '<span style="color:#FACC15;font-weight:600">' + esc(t) + '</span>'; const chipT = ((me.role === 'super_admin' && stN) ? [big(stN)] : [esc(ROLE_AR[me.role] || ''), stN && big(stN)]).concat([rg && rg.name && yl(rg.name), rg && rg.leader && yl('قائد المجموعة')]).filter(Boolean).join(' · ');
      
      const tot0 = ms.length, done0 = new Set(lg.map(x => x.member_id).filter(i => ms.some(m => m.id === i))).size, tot = own ? own.total : tot0, done = own ? own.done : done0, nm = (me.full_name || '').trim().split(/\s+/)[0] || '', d = new Date(), hij = fH.format(d).replace(/\u200f?\s?هـ?$/, '') + ' هـ';
      m.insertAdjacentHTML('afterbegin', `<section class="v2-hero" style="margin-bottom:14px"><span class="v2-chip"><i class="ri-shield-check-line"></i>${chipT}</span><h1>السلام عليكم، ${esc(nm)}</h1><p style="font-size:14px;line-height:1.7">${own ? 'وردك اليوم: ' + n2a(done) + ' من ' + n2a(tot) + (tot0 ? ' · ' + n2a(done0) + ' من ' + n2a(tot0) + ' أعضاء سجّلوا' : '') : 'متابعة اليوم: ' + n2a(done) + ' من ' + n2a(tot) + ' أعضاء سجّلوا ورد اليوم.'}</p><div class="v2-hero-row">${v2Ring(done, Math.max(tot, 1), '#fff', 'rgba(255,255,255,.22)', `<b class="num" style="font-size:22px">${n2a(done)}<span style="font-size:13px;opacity:.8">/${n2a(tot)}</span></b><small>${own ? 'وردي اليوم' : 'سجّلوا اليوم'}</small>`)}<div id="live" class="live" style="background:rgba(255,255,255,.14);color:#fff;margin:0"></div></div><div class="v2-hfoot"><span>${hij}</span></div></section>`);
      if (window.__cnt) window.__cnt();
    } catch (e) { console.error(e); }
  };
}

/* ---- speed: request cache + busy bar ---- */
{
  const _api = api, _c = new Map(), REF = /\/rest\/v1\/(stages|wird_activities|stage_wird|tarbiyah_groups|roster_groups|roster_members)\?/;
  api = function (path, o) {
    o = o || {}; const m = o.method || 'GET';
    if (m !== 'GET') { if (!/\/presence\?/.test(path)) _c.clear(); return _api(path, o); }
    if (!/\/rest\/v1\//.test(path)) return _api(path, o);
    const k = (S && S.uid) + '|' + path, h = _c.get(k), ttl = REF.test(path) ? 300000 : 20000;
    if (h && Date.now() - h.t < ttl) return h.p;
    const p = _api(path, o); _c.set(k, { t: Date.now(), p }); p.catch(() => _c.delete(k)); return p;
  };
  window.__apiClear = () => _c.clear();
  const st = document.createElement('style'); st.textContent = '.navbusy body::before{content:"";position:fixed;top:0;left:0;height:3px;width:40%;background:#0B7A5A;z-index:99999;animation:nbar 1s ease-in-out infinite}@keyframes nbar{0%{left:-40%}100%{left:100%}}.navbusy #app{opacity:.55;transition:opacity .15s}'; document.head.appendChild(st);
}

;(function(){ try { if (S && S.uid) { q('wird_activities', 'select=*&is_active=eq.true&order=order_index.asc,created_at.asc').catch(() => { }); q('stages', 'select=id,name,order_index&order=order_index.asc').catch(() => { }); } } catch (e) { } })();

/* ===== iOS look pass (v75): iPhone-style grouped background, borderless cards, frosted bars ===== */
(function () {
  const st = document.createElement('style'); st.id = 'ioscss'; st.textContent = `
html,body{background:#fff!important}
body{-webkit-font-smoothing:antialiased;text-rendering:optimizeLegibility}
.v2{background:transparent}
.ra,.ra.ra2{background:#fff}
.v2-top{background:rgba(255,255,255,.88);-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%);border-bottom:.5px solid rgba(60,60,67,.16)}
.v2-ib{border:0;background:rgba(118,118,128,.1);color:#0F1E1B}
.v2-ib:active{opacity:.55}
.v2-card,.v2-s2c,.v2-stat,.v2-q,.v2-hub a,.cp-lnk,.pd .c,.ra .card,.ra form.card,.ra2 .card,.ra2 form.card{border:0;background:#fff;border:.5px solid rgba(60,60,67,.09);box-shadow:0 1px 3px rgba(0,0,0,.06),0 6px 20px rgba(0,0,0,.06)}
.v2-act:not(.done),.sp .tile,.sp .panel,.sp .cd{border:0;background:#fff;border:.5px solid rgba(60,60,67,.09);box-shadow:0 1px 3px rgba(0,0,0,.06),0 6px 20px rgba(0,0,0,.06)}
.v2-act.done{box-shadow:0 1px 3px rgba(0,0,0,.06),0 6px 20px rgba(0,0,0,.06)}
.v2-note{border:0;box-shadow:0 .5px 1.5px rgba(0,0,0,.05)}
.fri-b{border:0;box-shadow:0 8px 24px rgba(11,122,90,.16)}
.v2-bn{background:rgba(255,255,255,.9);-webkit-backdrop-filter:blur(20px) saturate(180%);backdrop-filter:blur(20px) saturate(180%);border-top:.5px solid rgba(60,60,67,.16);padding:5px 6px calc(6px + env(safe-area-inset-bottom))}
.v2-bn a{color:#8E8E93;font-size:10.5px;font-weight:500;gap:3px;transition:opacity .15s ease}
.v2-bn a:active{opacity:.55}
.v2-bn a i{font-size:23px;width:auto;height:26px;border-radius:0;background:transparent}
.v2-bn a.on{color:#0B7A5A}
.v2-bn a.on i{background:transparent;color:#0B7A5A}
.v2-btn{border-radius:14px;font-weight:600;height:54px}
.v2-btn:active{opacity:.75}
.v2-q,.v2-hub a,.v2-row,.v2-pill,.sp .chip{transition:opacity .15s ease}
.v2-q:active,.v2-hub a:active,.v2-row:active,.v2-pill:active{opacity:.55}
.v2-row{border-top:.5px solid rgba(60,60,67,.12)}
.cp-row{border-top:.5px solid rgba(60,60,67,.12)}
.lb .r{border-top:.5px solid rgba(60,60,67,.12)}
.v2-mini div:not(.a),.v2-inp,.v2-cnt,.v2-juz{background:rgba(118,118,128,.07)}
.v2-bar,.qv .bar,.cp-bar{background:rgba(118,118,128,.14)}
.sp .chip{border:0;background:#fff;box-shadow:0 .5px 1.5px rgba(0,0,0,.06)}
.sp .chip.on{background:#0B7A5A;color:#fff;box-shadow:none}
.sp .pl{border:0;background:#fff;box-shadow:0 .5px 1.5px rgba(0,0,0,.06)}
.sp .pl.on{background:#0B7A5A;border-color:#0B7A5A;box-shadow:none}
.sp .it,.sp .cd,.tc select,.tc input,.qv input,.v2-picker select,.cp-sel,.v2-inp input,.ra input,.ra select,.ra textarea,.ra2 input,.ra2 select,.ra2 textarea{border-color:rgba(60,60,67,.16)}
.sp .tile,.sp .panel,.sp .cd{border-radius:16px}
.sp .em{border-style:dashed;border-color:rgba(60,60,67,.2);background:transparent;box-shadow:none}
.v2-hero{box-shadow:0 16px 34px rgba(6,56,42,.3)}
.toast,.lg .toast{background:rgba(28,28,30,.92);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);border-radius:14px;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.22)}
.v2-side{border-left:.5px solid rgba(60,60,67,.16)}
.v2-side a.on{background:rgba(11,122,90,.12)}
::selection{background:rgba(11,122,90,.22)}
`;
  document.head.appendChild(st);
})();
