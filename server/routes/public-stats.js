const { query } = require('../db');

// The front page's "Made by a madrasah" figures, open to anyone: how many children, teachers, families and pupils use Suhuf
// across every real madrasah and school (never a demo, never a switched-off one, never "made-up students"). Totals only —
// nothing about any one place. Cached for an hour at Vercel's edge, so visitors don't each wake the database.
// GET → { children, teachers, families, pupils }
module.exports = async (req, res) => {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
  const { rows: [r] } = await query(`
    WITH real AS (SELECT id FROM madaaris WHERE demo_until IS NULL AND COALESCE(active, true))
    SELECT
      (SELECT count(DISTINCT COALESCE(s.link_group, s.id)) FROM students s JOIN real ON real.id = s.madrasah_id
        WHERE s.status = 'Active' AND COALESCE(s.notes, '') NOT LIKE 'Made-up student%') AS children,
      (SELECT count(*) FROM teachers t JOIN real ON real.id = t.madrasah_id) AS teachers,
      (SELECT count(*) FROM users u JOIN real ON real.id = u.madrasah_id WHERE u.role = 'parent' AND u.active) AS families,
      (SELECT count(*) FROM users u JOIN real ON real.id = u.madrasah_id WHERE u.role = 'pupil' AND u.active) AS pupils`);
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.status(200).json({ children: +r.children, teachers: +r.teachers, families: +r.families, pupils: +r.pupils });
};
