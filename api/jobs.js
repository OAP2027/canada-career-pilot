export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed.' });
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = process.env;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) return res.status(503).json({ message: 'Adzuna credentials are not configured in Vercel yet.' });

  const q = req.query || {};
  const where = String(q.where || 'Canada').slice(0, 80);
  const salary = Math.max(0, Number(q.salary || 120000));
  const maxDays = Math.min(90, Math.max(1, Number(q.max_days_old || 30)));
  const visaOnly = String(q.visa_sponsorship || '0') === '1';
  const requestedRoles = String(q.roles || 'Finance Director|Senior Director Finance|VP Finance|Head of Finance|Finance Transformation Director')
    .split('|').map(x => x.trim()).filter(Boolean).slice(0, 8);
  const roles = requestedRoles.length ? requestedRoles : ['Finance Director', 'Senior Director Finance', 'VP Finance', 'Head of Finance', 'Finance Transformation Director'];
  const allow = /\b(finance director|director of finance|senior director.*finance|finance.*senior director|vp.*finance|vice president.*finance|head of finance|finance transformation director|chief financial officer|cfo)\b/i;
  const deny = /\b(admin(istrator|istration)?|office manager|executive assistant|personal assistant|receptionist|clerk|bookkeeper|accounting assistant|fp&a manager|finance manager|accounting manager)\b/i;
  const sponsorship = /\b(visa sponsorship|sponsor(?:ship)? (?:for )?(?:a )?work permit|LMIA|Labour Market Impact Assessment|work permit support|immigration support|relocation and visa|employer-sponsored)\b/i;
  const seen = new Set(), jobs = [];

  try {
    for (const role of roles) {
      const searchTerms = visaOnly ? role + ' visa sponsorship LMIA work permit' : role;
      const params = new URLSearchParams({
        app_id: ADZUNA_APP_ID, app_key: ADZUNA_APP_KEY, what: searchTerms,
        results_per_page: '50', 'content-type': 'application/json',
        max_days_old: String(maxDays), sort_by: 'date'
      });
      if (where && where.toLowerCase() !== 'canada') params.set('where', where);
      const response = await fetch(`https://api.adzuna.com/v1/api/jobs/ca/search/1?${params}`);
      if (!response.ok) continue;
      const data = await response.json();
      for (const j of (data.results || [])) {
        const title = String(j.title || 'Untitled role').trim();
        if (!allow.test(title) || deny.test(title)) continue;
        const salaryMin = Number(j.salary_min || 0);
        if (salaryMin && salaryMin < salary) continue;
        const description = String(j.description || '');
        const visaStatus = sponsorship.test(description + ' ' + title) ? 'Likely' : 'Not mentioned';
        if (visaOnly && visaStatus !== 'Likely') continue;
        const company = j.company?.display_name || 'Employer not specified';
        const location = j.location?.display_name || 'Canada';
        const key = `${title.toLowerCase()}|${company.toLowerCase()}|${location.toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        jobs.push({ id:String(j.id || ''), title, company, location, salary_min:salaryMin,
          salary_max:Number(j.salary_max || 0), url:j.redirect_url || '', created:j.created || '',
          source:'Adzuna', visa_sponsorship:visaStatus });
      }
    }
    jobs.sort((a,b)=>String(b.created).localeCompare(String(a.created)));
    return res.status(200).json({ source:'Adzuna Canada', total:jobs.length, jobs,
      note:'Strict finance leadership title filter applied. Visa status is inferred from posting text and must be verified with the employer. Only Adzuna is currently connected; other job boards are not yet direct feeds.' });
  } catch (error) {
    return res.status(502).json({ message:'Unable to reach the job provider.', detail:String(error.message || error) });
  }
}
