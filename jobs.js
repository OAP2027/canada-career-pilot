export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed.' });
  const { ADZUNA_APP_ID, ADZUNA_APP_KEY } = process.env;
  if (!ADZUNA_APP_ID || !ADZUNA_APP_KEY) return res.status(503).json({ message: 'Adzuna credentials are not configured in Vercel yet.' });
  const q = req.query || {};
  const what = String(q.what || 'Finance Director').slice(0, 120);
  const where = String(q.where || 'Canada').slice(0, 80);
  const salary = Math.max(0, Number(q.salary || 120000));
  const maxDays = Math.min(90, Math.max(1, Number(q.max_days_old || 30)));
  const params = new URLSearchParams({ app_id: ADZUNA_APP_ID, app_key: ADZUNA_APP_KEY, what, results_per_page: '50', 'content-type': 'application/json', max_days_old: String(maxDays), sort_by: 'date' });
  if (where && where.toLowerCase() !== 'canada') params.set('where', where);
  try {
    const response = await fetch(`https://api.adzuna.com/v1/api/jobs/ca/search/1?${params}`);
    if (!response.ok) return res.status(502).json({ message: `Adzuna returned HTTP ${response.status}.` });
    const data = await response.json();
    const seen = new Set();
    const jobs = (data.results || []).map(j => ({ id: String(j.id || ''), title: j.title || 'Untitled role', company: j.company?.display_name || 'Employer not specified', location: j.location?.display_name || 'Canada', salary_min: Number(j.salary_min || 0), salary_max: Number(j.salary_max || 0), url: j.redirect_url || '', created: j.created || '', source: 'Adzuna' })).filter(j => {
      const key = `${j.title.toLowerCase()}|${j.company.toLowerCase()}|${j.location.toLowerCase()}`;
      if (seen.has(key)) return false; seen.add(key); return true;
    }).filter(j => !j.salary_min || j.salary_min >= salary);
    return res.status(200).json({ source: 'Adzuna Canada', total: data.count || jobs.length, jobs });
  } catch (error) { return res.status(502).json({ message: 'Unable to reach the job provider.', detail: String(error.message || error) }); }
}
