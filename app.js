const $ = (id) => document.getElementById(id);
let supabase = null;
let currentUser = null;
let config = window.CANADA_CAREER_PILOT_CONFIG || {};
let supabaseLoadError = '';

function showWorkspace(user) {
  currentUser = user;
  $('auth-screen').classList.add('hidden');
  $('workspace').classList.remove('hidden');
  $('signout').classList.remove('hidden');
  $('account-label').textContent = user?.email || 'Signed in';
}
function showAuth(message) {
  $('workspace').classList.add('hidden');
  $('auth-screen').classList.remove('hidden');
  $('signout').classList.add('hidden');
  $('account-label').textContent = 'Not signed in';
  if (message) $('auth-message').textContent = message;
}

async function init() {
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    try {
      const response = await fetch('/api/config', { cache: 'no-store' });
      if (response.ok) config = { ...config, ...(await response.json()) };
    } catch (error) { console.error('Could not load Supabase configuration:', error); }
  }
  if (!config.supabaseUrl || !config.supabaseAnonKey) {
    showAuth('Supabase settings could not be loaded. Check the /api/config endpoint and Vercel environment variables.');
    $('supabase-status').textContent = 'Configuration missing';
    return;
  }
  let createClient = window.supabase?.createClient;
  if (!createClient) {
    try {
      const supabaseModule = await import('https://esm.sh/@supabase/supabase-js@2');
      createClient = supabaseModule.createClient;
    } catch (error) { supabaseLoadError = String(error?.message || error); }
  }
  if (createClient) {
    supabase = createClient(config.supabaseUrl, config.supabaseAnonKey);
    $('supabase-status').textContent = 'Configured';
    $('supabase-status').classList.remove('warning');
    $('supabase-status').classList.add('success');
    const { data: { session } } = await supabase.auth.getSession();
    if (session?.user) showWorkspace(session.user);
    supabase.auth.onAuthStateChange((_event, session) => session?.user ? showWorkspace(session.user) : showAuth('Please sign in to continue.'));
    $('auth-message').textContent = 'Sign in with your private workspace account.';
  } else {
    $('supabase-status').textContent = 'Library failed to load';
    showAuth('Supabase settings loaded, but the Supabase JavaScript library did not load. ' + (supabaseLoadError || 'Check browser network access.'));
  }
}

$('signin').addEventListener('click', async () => {
  if (!supabase) return showAuth('Supabase configuration is still pending.');
  const email = $('email').value.trim(), password = $('password').value;
  if (!email || !password) return showAuth('Enter your email and password.');
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) showAuth(error.message);
});
$('signup').addEventListener('click', async () => {
  if (!supabase) return showAuth('Supabase configuration is still pending.');
  const email = $('email').value.trim(), password = $('password').value;
  if (!email || password.length < 8) return showAuth('Enter a valid email and a password of at least 8 characters.');
  const { error } = await supabase.auth.signUp({ email, password });
  showAuth(error ? error.message : 'Account request submitted. Check your email if confirmation is enabled, then sign in.');
});
$('signout').addEventListener('click', async () => { if (supabase) await supabase.auth.signOut(); showAuth('You have signed out.'); });

document.querySelectorAll('.tab').forEach(btn => btn.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('active', x === btn));
  document.querySelectorAll('.tab-panel').forEach(x => x.classList.add('hidden'));
  $('tab-' + btn.dataset.tab).classList.remove('hidden');
}));
$('search-jobs').addEventListener('click', async () => {
  $('search-status').textContent = 'Searching configured job sources…';
  $('job-results').innerHTML = '<div class="empty-icon">⌕</div><h3>Searching finance leadership roles</h3><p>Checking available job feeds.</p>';
  try {
    const selectedRoles = [...document.querySelectorAll('.role-picks input[type="checkbox"]:checked')].map(x => x.value);
    const params = new URLSearchParams({ what: $('keywords').value, where: $('location').value, salary: $('salary').value, max_days_old: $('age').value, roles: selectedRoles.join('|'), visa_sponsorship: $('visa-sponsorship')?.checked ? '1' : '0' });
    const response = await fetch('/api/jobs?' + params.toString());
    const result = await response.json();
    if (!response.ok) throw new Error(result.message || 'Job provider is not configured.');
    const jobs = (result.jobs || []).filter(job => isRelevantFinanceLeadershipTitle(job.title) && (!job.salary_min || Number(job.salary_min) >= Number($('salary').value || 0)) && (!$('visa-sponsorship')?.checked || String(job.visa_sponsorship || '').toLowerCase().includes('mentioned')));
    $('result-count').textContent = `${jobs.length} matching jobs`;
    $('search-status').textContent = `Source: ${result.source || 'Configured provider'} · ${result.note || 'Role-relevant results'}`;
    $('job-results').innerHTML = jobs.length ? jobs.map(job => `<article class="job-row"><h3>${escapeHtml(job.title)}</h3><p>${escapeHtml(job.company)} · ${escapeHtml(job.location)}</p><p>${job.salary_min ? 'CAD ' + Number(job.salary_min).toLocaleString() : 'Salary undisclosed'}${job.salary_max ? ' – CAD ' + Number(job.salary_max).toLocaleString() : ''}</p><p><strong>Visa sponsorship:</strong> ${escapeHtml(job.visa_sponsorship || 'Not mentioned')}</p><p class="muted small">${escapeHtml(job.source || '')}${job.created ? ' · ' + escapeHtml(new Date(job.created).toLocaleDateString()) : ''}</p><a href="${safeUrl(job.url)}" target="_blank" rel="noopener">View employer posting</a></article>`).join('') : '<div class="empty"><h3>No matching leadership jobs found</h3><p>No results matched the selected senior finance titles. Try a longer posting window or review the role selections.</p></div>';
  } catch (err) {
    $('result-count').textContent = 'Not connected';
    $('search-status').textContent = err.message;
    $('job-results').innerHTML = `<div class="empty"><h3>Live job search could not complete</h3><p>${escapeHtml(err.message)}</p></div>`;
  }
});
$('add-application').addEventListener('click', () => {
  const title = prompt('Job title?'); if (!title) return;
  const company = prompt('Employer?'); if (!company) return;
  const node = document.createElement('div'); node.className = 'setup-row';
  const left = document.createElement('div'); const strong = document.createElement('strong'); strong.textContent = title; const p = document.createElement('p'); p.className = 'muted small'; p.textContent = company; left.append(strong,p);
  const status = document.createElement('span'); status.className = 'pill neutral'; status.textContent = 'To review'; node.append(left,status);
  const list = $('application-list'); if (list.classList.contains('empty')) list.innerHTML = ''; list.append(node);
});
function isRelevantFinanceLeadershipTitle(title='') { const t=String(title).toLowerCase().replace(/[–—]/g,'-'); const allow=/(\bfinance director\b|\bdirector of finance\b|\bsenior director.{0,35}finance\b|\bfinance.{0,35}senior director\b|\bvp.{0,20}finance\b|\bvice president.{0,25}finance\b|\bhead of finance\b|\bfinance transformation director\b|\bdirector.{0,25}finance transformation\b|\bchief financial officer\b|\bcfo\b|\bcorporate controller\b|\bfinancial controller\b|\bdirector of financial control\b)/i; const deny=/(\badmin(?:istrator|istration)?\b|\boffice manager\b|\bexecutive assistant\b|\bpersonal assistant\b|\breceptionist\b|\bclerk\b|\bbookkeeper\b|\baccounting assistant\b|\bpayroll clerk\b|\bfinance assistant\b|\bjunior accountant\b|\bstaff accountant\b|\bfp&a manager\b|\bfinance manager\b|\baccounting manager\b)/i; return allow.test(t) && !deny.test(t); }
function escapeHtml(value='') { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function safeUrl(value='') { try { const u = new URL(value); return ['https:','http:'].includes(u.protocol) ? u.href : '#'; } catch { return '#'; } }
init();
