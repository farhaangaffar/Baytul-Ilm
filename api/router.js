// The app's single serverless function. Every /api/<name> request is rewritten here
// (vercel.json) and handed to server/routes/<name>.js, so the whole API counts as one
// function against Vercel's per-project limit instead of one per endpoint — new
// endpoints are just new files in server/routes plus a line below.
// Requires are static (not built from the route name) so Vercel's bundler can see
// and include every handler.
const { query } = require('../server/db');

const routes = {
  absences: require('../server/routes/absences'),
  'academic-years': require('../server/routes/academic-years'),
  'ai-summary': require('../server/routes/ai-summary'),
  attendance: require('../server/routes/attendance'),
  classes: require('../server/routes/classes'),
  course: require('../server/routes/course'),
  'daily-records': require('../server/routes/daily-records'),
  'days-off': require('../server/routes/days-off'),
  demo: require('../server/routes/demo'),
  exams: require('../server/routes/exams'),
  fees: require('../server/routes/fees'),
  homework: require('../server/routes/homework'),
  join: require('../server/routes/join'),
  login: require('../server/routes/login'),
  madaaris: require('../server/routes/madaaris'),
  parent: require('../server/routes/parent'),
  pupil: require('../server/routes/pupil'),
  'pupil-logins': require('../server/routes/pupil-logins'),
  'school-homework': require('../server/routes/school-homework'),
  quran: require('../server/routes/quran'),
  logout: require('../server/routes/logout'),
  session: require('../server/routes/session'),
  settings: require('../server/routes/settings'),
  signup: require('../server/routes/signup'),
  students: require('../server/routes/students'),
  teachers: require('../server/routes/teachers'),
  'teacher-attendance': require('../server/routes/teacher-attendance'),
  terms: require('../server/routes/terms'),
  timetable: require('../server/routes/timetable'),
  boarding: require('../server/routes/boarding'),
  maintenance: require('../server/routes/maintenance'),
  'du-fees': require('../server/routes/du-fees'),
  referrals: require('../server/routes/referrals'),
  studies: require('../server/routes/studies'),
  'school-reports': require('../server/routes/school-reports'),
  'school-stats': require('../server/routes/school-stats'),
  users: require('../server/routes/users'),
  heads: require('../server/routes/heads'),
  'public-stats': require('../server/routes/public-stats'),
};

// The route comes from the rewrite's ?route= parameter; the original path is a
// fallback in case a request reaches this function unrewritten.
function routeName(req) {
  if (req.query && req.query.route) return String(req.query.route);
  const m = /^\/api\/([^/?]+)/.exec(req.url || '');
  return m ? m[1] : '';
}

// This code needs the many-madaaris database shape (db/migrate-011-madaaris.sql),
// which is applied by hand, deliberately, before deploying. Until it has been, answer
// plainly instead of letting every query fail. Only reads; checked until it passes.
let databaseReady = false;
async function checkDatabaseReady() {
  if (databaseReady) return true;
  const { rows } = await query(`SELECT to_regclass('public.madaaris') IS NOT NULL AS ok`);
  databaseReady = rows[0].ok;
  return databaseReady;
}

module.exports = async (req, res) => {
  const name = routeName(req);
  const handler = Object.prototype.hasOwnProperty.call(routes, name) ? routes[name] : null;
  if (!handler) { res.status(404).json({ error: 'Not found' }); return; }
  if (req.query) delete req.query.route; // handlers only see their own query parameters
  try {
    if (!(await checkDatabaseReady())) {
      res.status(503).json({ error: 'The database needs updating for this version of the app (db/migrate-011-madaaris.sql).' });
      return;
    }
    await handler(req, res);
  } catch (err) {
    console.error(`/api/${name}:`, err);
    if (!res.headersSent) res.status(500).json({ error: 'Something went wrong on the server — try again.' });
  }
};

module.exports.routes = routes;
