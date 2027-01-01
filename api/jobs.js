export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed.' });
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = process.env;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) return res.status(503).json({ message: 'Adzuna credentials are missing. Add ADZUNA_APP_ID and ADZUNA_APP_KEY as Vercel Environment Variables (Production, Preview and Development), then redeploy.' });

  const q = req.query || {};
  const where = String(q.where || 'Canada').slice(0, 80);
  const salary = Math.max(0, Number(q.salary || 120000));
  const maxDays = Math.min(90, Math.max(1, Number(q.max_days_old || 30)));
  const visaOnly = String(q.visa_sponsorship || '0') === '1';
  const requestedRoles = String(q.roles || 'Finance Director|Senior Director Finance|VP Finance|Head of Finance|Finance Transformation Director')
    .split('|').map(x => x.trim()).filter(Boolean).slice(0, 8);
  const baseRoles = requestedRoles.length ? requestedRoles : ['Finance Director', 'Senior Director Finance', 'VP Finance', 'Head of Finance', 'Finance Transformation Director'];

  // Expand senior finance titles so a single checkbox can find common Canadian-market variants.
  const aliases = {
    'Finance Director': ['Director of Finance', 'Director, Finance', 'Finance Director', 'Corporate Finance Director'],
    'Senior Director Finance': ['Senior Director Finance', 'Senior Director of Finance', 'Sr Director Finance'],
    'VP Finance': ['VP Finance', 'Vice President Finance', 'Vice President of Finance', 'Finance VP'],
    'Head of Finance': ['Head of Finance', 'Head of Financial Operations', 'Head of Corporate Finance'],
    'Finance Transformation Director': ['Finance Transformation Director', 'Director Finance Transformation', 'Director of Finance Transformation'],
    'Chief Financial Officer': ['Chief Financial Officer', 'CFO'],
    'Financial Controller': ['Corporate Controller', 'Financial Controller', 'Director of Financial Control']
  };
  const terms = [...new Set(baseRoles.flatMap(r => aliases[r] || [r]))].slice(0, 16);
  const allow = /\b(finance director|director of finance|senior director.{0,35}finance|finance.{0,35}senior director|vp.{0,20}finance|vice president.{0,25}finance|head of finance|finance transformation director|director.{0,25}finance transformation|chief financial officer|\bcfo\b|corporate controller|financial controller|director of financial control)\b/i;
  const deny = /\b(admin(?:istrator|istration)?|office manager|executive assistant|personal assistant|receptionist|clerk|bookkeeper|accounting assistant|accounts payable clerk|accounts receivable clerk|payroll clerk|finance assistant|accounting technician|junior accountant|staff accountant|fp&a manager|finance manager|accounting manager)\b/i;
  const sponsorship = /\b(visa sponsorship|sponsor(?:ship)? (?:for )?(?:a )?work permit|LMIA|Labour Market Impact Assessment|work permit support|immigration support|relocation and visa|employer-sponsored|sponsorship available)\b/i;
  const seen = new Set(), jobs = [];
  const providerErrors = [];

  try {
    // Adzuna supports one query per request. Search multiple title variants and merge/deduplicate.
    for (const term of terms) {
      const searchTerms = visaOnly ? term + ' visa sponsorship LMIA work permit' : term;
      const params = new URLSearchParams({
        app_id: ADZUNA_APP_ID, app_key: ADZUNA_APP_KEY, what: searchTerms,
        results_per_page: '50', 'content-type': 'application/json',
        max_days_old: String(maxDays), sort_by: 'date'
      });
      if (where && where.toLowerCase() !== 'canada') params.set('where', where);
      const response = await fetch(`https://api.adzuna.com/v1/api/jobs/ca/search/1?${params}`);
      if (!response.ok) {
        providerErrors.push(`Adzuna query "${term}" returned HTTP ${response.status}`);
        continue;
      }
      const data = await response.json();
      for (const j of (data.results || [])) {
        const title = String(j.title || 'Untitled role').trim();
        if (!allow.test(title) || deny.test(title)) continue;
        const salaryMin = Number(j.salary_min || 0);
        if (salaryMin && salaryMin < salary) continue;
        const description = String(j.description || '');
        const visaStatus = sponsorship.test(description + ' ' + title) ? 'Mentioned — verify with employer' : 'Not mentioned';
        if (visaOnly && visaStatus === 'Not mentioned') continue;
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
      queried_terms:terms,
      provider_errors:providerErrors,
      source_coverage:{adzuna:'Connected',indeed:'Not directly connected',linkedin:'Not directly connected',job_bank:'Not directly connected',glassdoor:'Not directly connected',eluta:'Not directly connected',talent_com:'Not directly connected',ziprecruiter:'Not directly connected',jobillico:'Not directly connected',jobboom:'Not directly connected',monster:'Not directly connected'},
      note:'Only Adzuna is connected in this release. Other portals are not being represented as live feeds. Sponsorship wording is an indication from the posting text, not confirmation of eligibility or employer sponsorship.' });
  } catch (error) {
    return res.status(502).json({ message:'Unable to reach Adzuna.', detail:String(error.message || error), provider_errors:providerErrors });
  }
}
