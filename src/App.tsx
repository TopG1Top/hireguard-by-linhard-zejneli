import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip as RTooltip, CartesianGrid } from "recharts";

// ----------------------------------------------
// HireGuard – Standalone (no external UI libs)
// by Linhard Zejneli · contact: linhard79@hotmail.com
// Runs with: React + framer-motion + recharts
// ----------------------------------------------

// --- Skill Catalog ---
const SKILL_CATALOG: Record<string, string[]> = {
  JavaScript: ["javascript", "js", "ecmascript"],
  TypeScript: ["typescript", "ts"],
  React: ["react", "redux", "next.js", "nextjs"],
  "Node.js": ["node", "node.js", "express"],
  Python: ["python", "django", "flask", "pandas", "numpy"],
  Java: ["java", "spring", "spring boot"],
  ".NET": [".net", "c#", "asp.net"],
  Go: ["golang", "go"],
  Rust: ["rust"],
  PHP: ["php", "laravel", "symfony"],
  SQL: ["sql", "mysql", "postgres", "postgresql", "mariadb", "tsql", "sql server"],
  NoSQL: ["mongodb", "couchdb", "dynamodb", "cosmos db", "firestore"],
  Docker: ["docker", "container"],
  Kubernetes: ["kubernetes", "k8s", "helm", "istio"],
  "Cloud (AWS)": ["aws", "lambda", "ec2", "s3", "cloudwatch"],
  "Cloud (Azure)": ["azure", "aks", "app service", "cosmos"],
  "Cloud (GCP)": ["gcp", "bigquery", "cloud run", "gke"],
  "CI/CD": ["ci/cd", "ci cd", "github actions", "gitlab ci", "jenkins"],
  Testing: ["jest", "pytest", "cypress", "playwright", "tdd", "unit test"],
  APIs: ["rest", "graphql", "grpc", "openapi"],
  Security: ["oauth", "oidc", "saml", "sso", "owasp", "jwt"],
  DevOps: ["terraform", "ansible", "prometheus", "grafana", "nginx", "observability"],
  Frontend: ["html", "css", "tailwind", "sass", "vue", "angular"],
  Data: ["snowflake", "databricks", "spark", "airflow", "dbt", "tableau", "power bi"],
  Mobile: ["swift", "kotlin", "android", "ios", "flutter", "react native"],
  "ML/AI": ["machine learning", "ml", "nlp", "tensorflow", "pytorch", "scikit", "llm"],
};

const JD_BIAS: { term: string; suggestion: string }[] = [
  { term: "rockstar", suggestion: "exzellente*r Entwickler*in" },
  { term: "ninja", suggestion: "Fachperson / Engineer" },
  { term: "jung", suggestion: "auf allen Erfahrungsstufen willkommen" },
  { term: "native english", suggestion: "sehr gute Englischkenntnisse" },
  { term: "culture fit", suggestion: "culture add / Wertebeitrag" },
  { term: "muttersprachler", suggestion: "fliessende Sprachkenntnisse" },
  { term: "10+ jahre für junior", suggestion: "realistische Erfahrungsanforderung" },
  { term: "männlich", suggestion: "genderneutral formulieren" },
  { term: "weiblich", suggestion: "genderneutral formulieren" },
  { term: "deutscher muttersprachler", suggestion: "C1–C2 Niveau Deutsch" },
];

// Helpers
const LS_KEY = "hireguard_standalone_v1";
const norm = (s: string) => s.toLowerCase();
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

function estimateYears(text: string, keyword: string) {
  const ctx = text.toLowerCase();
  const idx = ctx.indexOf(keyword.toLowerCase());
  if (idx === -1) return 0;
  const window = ctx.slice(Math.max(0, idx - 40), idx + 60);
  const m = window.match(/(\d{1,2})\s*(\+|\b)\s*(jahre|years|yrs)/);
  return m ? Number(m[1]) : 0;
}

function extractSkills(resume: string) {
  const res = new Map<string, { count: number; years: number }>();
  const text = norm(resume);
  for (const [canon, arr] of Object.entries(SKILL_CATALOG)) {
    let found = 0;
    let yrs = 0;
    for (const kw of arr) {
      const rx = new RegExp(`\\b${kw.replace(/[-/.+]/g, (r) => `\\${r}`)}\\b`, "g");
      const matches = text.match(rx);
      if (matches) {
        found += matches.length;
        yrs = Math.max(yrs, estimateYears(resume, kw));
      }
    }
    if (found > 0) res.set(canon, { count: found, years: yrs });
  }
  return res;
}

function anonymize(text: string) {
  let out = text;
  out = out.replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[REDACTED_EMAIL]");
  out = out.replace(/\+?\d{1,3}[\s().-]?\d{2,4}[\s().-]?\d{2,4}[\s().-]?\d{2,4}/g, "[REDACTED_PHONE]");
  out = out.replace(/https?:\/\/\S+/gi, "[REDACTED_LINK]");
  out = out.replace(/(linkedin\.com\/in\/\S+)/gi, "[REDACTED_LINKEDIN]");
  out = out.replace(/(github\.com\/\S+)/gi, "[REDACTED_GITHUB]");
  out = out.replace(/\b(\d{1,4})\s+([\p{L}.'-]+)\s+(strasse|straße|weg|platz|allee)\b/giu, "[REDACTED_ADDRESS]");
  out = out.replace(/^(?=.{3,60}$)([A-ZÄÖÜ][a-zäöü'-]+\s){1,2}[A-ZÄÖÜ][a-zäöü'-]+$/m, "[REDACTED_NAME]");
  return out;
}

function lintJD(jd: string) {
  const findings: { term: string; suggestion: string; index: number }[] = [];
  const low = jd.toLowerCase();
  for (const r of JD_BIAS) {
    const idx = low.indexOf(r.term);
    if (idx !== -1) findings.push({ term: r.term, suggestion: r.suggestion, index: idx });
  }
  const yearsClaims = low.match(/(\d{2,})\s*(jahre|years|yrs)/g);
  const crazy = yearsClaims?.filter((c) => parseInt(c) >= 15) ?? [];
  for (const c of crazy) findings.push({ term: c, suggestion: "Prüfe, ob Jahre realistisch sind", index: low.indexOf(c) });
  return findings.sort((a, b) => a.index - b.index);
}

function matchScore(resume: string, jd: string) {
  const resSkills = extractSkills(resume);
  const jdSkills = extractSkills(jd);
  const req = Array.from(jdSkills.keys());
  let covered = 0;
  const breakdown: { skill: string; have: boolean; level: number }[] = [];
  for (const s of req) {
    const hit = resSkills.get(s);
    const level = hit ? clamp(60 + Math.min(hit.count * 10, 30) + Math.min(hit.years * 2, 10), 60, 100) : 0;
    if (hit) covered++;
    breakdown.push({ skill: s, have: Boolean(hit), level });
  }
  const coverage = req.length ? covered / req.length : 0;
  const score = Math.round(coverage * 70 + Math.min(30, Array.from(resSkills.values()).reduce((a, b) => a + Math.min(10, b.count), 0)));
  return { score, breakdown, resSkills, jdSkills };
}

function download(filename: string, text: string, mime = "text/plain") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function toCSV(rows: Record<string, any>[]) {
  if (!rows.length) return "";
  const headers = Object.keys(rows[0]);
  const q = (v: any) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  return [headers.join(","), ...rows.map((r) => headers.map((h) => q(r[h])).join(","))].join("\n");
}

const SAMPLE_RESUME = `Linhard Zejneli\nJunior Application Developer (EFZ in Ausbildung)\n\nKontakt: linhard79@hotmail.com | Zürich\n\nTech Skills: JavaScript, TypeScript, React, Node.js, Python, SQL (MySQL, PostgreSQL), MongoDB, Docker, Git, Linux, REST APIs, HTML, CSS (Tailwind), Jira\n\nErfahrung:\n- 2024–2025: Schul-/Praxisprojekte: React + Node (1 Jahr), MongoDB (0.5 Jahre), MySQL (2 Jahre)\n- FM-Tool: Zutritt/Badge Tickets, Export CSV, Analytics\n\nProjekte:\n- Red Flag Reaction (Webgame) – JS/React, Zustand, Jest Tests\n- Backup & Restore StarWars DB – SQL, T-SQL, Performance Tuning\n`;

const SAMPLE_JD = `Junior Full‑Stack Developer (80–100%)\nTech: TypeScript, React, Node.js, REST, SQL, Docker, CI/CD, AWS von Vorteil.\nAufgaben: Features umsetzen, Code Reviews, Tests (Jest/Cypress), Deployments mit GitHub Actions.\nNettes Plus: MongoDB, Kubernetes, Terraform.\n`;

export default function App() {
  const [tab, setTab] = useState<'match'|'anonym'|'lint'|'plan'>("match");
  const [resume, setResume] = useState<string>(() => {
    const s = localStorage.getItem(LS_KEY); if (s) { try { return JSON.parse(s).resume || SAMPLE_RESUME; } catch {} }
    return SAMPLE_RESUME;
  });
  const [jd, setJd] = useState<string>(() => {
    const s = localStorage.getItem(LS_KEY); if (s) { try { return JSON.parse(s).jd || SAMPLE_JD; } catch {} }
    return SAMPLE_JD;
  });

  useEffect(() => { localStorage.setItem(LS_KEY, JSON.stringify({ resume, jd })); }, [resume, jd]);

  const redacted = useMemo(() => anonymize(resume), [resume]);
  const lint = useMemo(() => lintJD(jd), [jd]);
  const match = useMemo(() => matchScore(resume, jd), [resume, jd]);
  const topReq = useMemo(() => Array.from(match.jdSkills.keys()).map((k) => ({ name: k, value: match.breakdown.find((b) => b.skill === k)?.level || 0 })), [match]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 to-white p-4 md:p-8">
      <motion.header initial={{opacity:0, y:-8}} animate={{opacity:1, y:0}} transition={{duration:0.5}} className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight">HireGuard – Bias‑Safe Talent Screener <span className="text-sm font-normal text-slate-500">· by Linhard Zejneli</span></h1>
          <p className="text-slate-500 max-w-2xl">Anonymisiert CVs, matched Skills zur JD, lintet Bias & erstellt einen Interview‑Plan. Offline im Browser. Kontakt: <a className="underline hover:opacity-80" href="mailto:linhard79@hotmail.com">linhard79@hotmail.com</a></p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={() => download(`anonymized_${new Date().toISOString().slice(0,10)}.txt`, redacted)} className="px-3 py-2 border rounded-xl bg-white hover:bg-slate-900 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300">Anonymized .txt</button>
          <button onClick={() => download(`breakdown_${new Date().toISOString().slice(0,10)}.csv`, toCSV(match.breakdown.map(b=>({skill:b.skill,have:b.have,level:b.level}))))} className="px-3 py-2 border rounded-xl bg-white hover:bg-slate-900 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300">Breakdown .csv</button>
          <button onClick={() => {
            const out = {
              generated_at: new Date().toISOString(),
              candidate: "Linhard Zejneli",
              match_score: match.score,
              matched_skills: match.breakdown.filter(b=>b.have).map(b=>b.skill),
              missing_skills: match.breakdown.filter(b=>!b.have).map(b=>b.skill),
              jd_required_skills: Array.from(match.jdSkills.keys()),
              lint_findings: lint,
              anonymized_preview: redacted.slice(0, 400) + (redacted.length>400?"…":""),
            };
            download(`summary_${new Date().toISOString().slice(0,10)}.json`, JSON.stringify(out,null,2), 'application/json');
          }} className="px-3 py-2 border rounded-xl bg-white hover:bg-slate-900 hover:text-white transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300">Summary .json</button>
        </div>
      </motion.header>

      {/* Tabs */}
      <nav className="flex gap-2 mb-4">
        {[
          {k:'match', label:'Match'},
          {k:'anonym', label:'Anonymize'},
          {k:'lint', label:'JD Lint'},
          {k:'plan', label:'Interview Plan'},
        ].map(({k,label}) => (
          <button key={k} onClick={()=>setTab(k as any)} className={`px-3 py-2 rounded-xl border transition-colors focus:outline-none focus:ring-2 focus:ring-slate-300 ${tab===k? 'bg-slate-900 text-white' : 'bg-white hover:bg-slate-50'}`}>{label}</button>
        ))}
      </nav>

      {tab === 'match' && (
        <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.35}} className="space-y-6">
          <div className="grid md:grid-cols-2 gap-4">
            <section className="rounded-2xl border p-3 bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="text-sm font-semibold mb-2">Lebenslauf (Text)</div>
              <textarea rows={14} value={resume} onChange={(e)=>setResume(e.target.value)} className="w-full border rounded-xl p-2 focus:outline-none focus:ring-2 focus:ring-slate-300"/>
              <div className="mt-2 flex gap-2 text-xs">
                <label className="px-2 py-1 border rounded-xl cursor-pointer">
                  Import
                  <input type="file" accept=".txt,.md" className="hidden" onChange={(e)=>{const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>setResume(String(r.result||'')); r.readAsText(f);}}/>
                </label>
                <button className="px-2 py-1 border rounded-xl" onClick={()=>setResume(SAMPLE_RESUME)}>Sample</button>
              </div>
            </section>
            <section className="rounded-2xl border p-3 bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="text-sm font-semibold mb-2">Jobprofil (JD)</div>
              <textarea rows={14} value={jd} onChange={(e)=>setJd(e.target.value)} className="w-full border rounded-xl p-2 focus:outline-none focus:ring-2 focus:ring-slate-300"/>
              <div className="mt-2 flex gap-2 text-xs">
                <label className="px-2 py-1 border rounded-xl cursor-pointer">
                  Import
                  <input type="file" accept=".txt,.md" className="hidden" onChange={(e)=>{const f=e.target.files?.[0]; if(!f) return; const r=new FileReader(); r.onload=()=>setJd(String(r.result||'')); r.readAsText(f);}}/>
                </label>
                <button className="px-2 py-1 border rounded-xl" onClick={()=>setJd(SAMPLE_JD)}>Sample</button>
              </div>
            </section>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            <section className="rounded-2xl border p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="text-sm font-semibold mb-2">Match Score</div>
              <div className="text-4xl font-bold">{match.score}/100</div>
              <div className="w-full h-2 bg-slate-200 rounded-full mt-2">
                <div className="h-2 bg-slate-900 rounded-full" style={{width: `${match.score}%`}} />
              </div>
              <div className="text-xs text-slate-500 mt-2">Ab 70 = guter Fit</div>
            </section>
            <section className="rounded-2xl border p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="text-sm font-semibold mb-2">Abgedeckt</div>
              <div className="flex flex-wrap gap-2">
                {match.breakdown.filter(b=>b.have).map(b=> (
                  <span key={b.skill} className="text-xs px-2 py-1 rounded-full bg-emerald-600 text-white">{b.skill}</span>
                ))}
                {match.breakdown.filter(b=>b.have).length===0 && <div className="text-sm text-slate-400">—</div>}
              </div>
            </section>
            <section className="rounded-2xl border p-4 bg-white shadow-sm hover:shadow-md transition-shadow">
              <div className="text-sm font-semibold mb-2">Lücken</div>
              <div className="flex flex-wrap gap-2">
                {match.breakdown.filter(b=>!b.have).map(b=> (
                  <span key={b.skill} className="text-xs px-2 py-1 rounded-full border border-amber-500 text-amber-700">{b.skill}</span>
                ))}
                {match.breakdown.filter(b=>!b.have).length===0 && <div className="text-sm text-slate-400">—</div>}
              </div>
            </section>
          </div>

          <section className="rounded-2xl border p-3 bg-white shadow-sm hover:shadow-md transition-shadow">
            <div className="text-sm font-semibold mb-2">Heatmap: JD‑Skills & Level</div>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topReq} margin={{ left:0, right:0, top:5, bottom:0 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="name" />
                  <YAxis domain={[0,100]} />
                  <RTooltip />
                  <Bar dataKey="value" radius={[6,6,0,0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </motion.div>
      )}

      {tab === 'anonym' && (
        <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.35}} className="rounded-2xl border p-3 bg-white shadow-sm hover:shadow-md transition-shadow">
          <div className="text-sm font-semibold mb-2">Anonymized Preview</div>
          <textarea rows={18} value={redacted} readOnly className="w-full border rounded-xl p-2 focus:outline-none focus:ring-2 focus:ring-slate-300"/>
          <div className="text-xs text-slate-500 mt-2">PII (E‑Mail, Telefon, Links, Adresse, Name) wurde entfernt. Heuristisch – visuell prüfen.</div>
        </motion.div>
      )}

      {tab === 'lint' && (
        <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.35}} className="rounded-2xl border p-3 bg-white shadow-sm hover:shadow-md transition-shadow">
          <div className="text-sm font-semibold mb-2">JD Bias Linter</div>
          {lint.length === 0 ? (
            <div className="text-sm text-emerald-700">Keine problematischen Formulierungen gefunden 🎉</div>
          ) : (
            <div className="space-y-2">
              {lint.map((f, i) => (
                <div key={i} className="flex items-start justify-between gap-2 border rounded-xl p-3">
                  <div>
                    <div className="text-sm"><span className="font-semibold">Term:</span> {f.term}</div>
                    <div className="text-xs text-slate-600"><span className="font-semibold">Vorschlag:</span> {f.suggestion}</div>
                  </div>
                  <span className="text-xs px-2 py-1 rounded-full border">Suggestion</span>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      )}

      {tab === 'plan' && (
        <motion.div initial={{opacity:0, y:10}} animate={{opacity:1, y:0}} transition={{duration:0.35}} className="rounded-2xl border p-3 bg-white space-y-3">
          <div className="text-sm font-semibold">Interview Plan</div>
          {(() => {
            const gaps = match.breakdown.filter(b=>!b.have).map(b=>b.skill);
            const strong = match.breakdown.filter(b=>b.have).sort((a,b)=>b.level-a.level).slice(0,3).map(b=>b.skill);
            const blocks = [
              { title: "Warm‑up & Kontext (5 Min)", items: ["Kurzvorstellung, Projekte (STAR)", "Motivation & Lernstrategie"] },
              { title: "Technik – Kernstack (20 Min)", items: strong.length? strong.map(s=>`Vertiefung zu ${s}`): ["Vertiefung aktueller Stack"] },
              { title: "Skill‑Gaps & Lernplan (15 Min)", items: gaps.length? gaps.map(g=>`Wie lernst du ${g} in 30 Tagen?`): ["Zukünftige Lernfelder"] },
              { title: "Praktische Aufgabe (10 Min)", items: ["API‑Design in Pseudocode", "Unit‑Test Skeleton (AAA)"] },
              { title: "Abschluss (5 Min)", items: ["Erwartungen, Verfügbarkeit, Fragen"] },
            ];
            return (
              <div className="space-y-2">
                {blocks.map((b,idx)=> (
                  <div key={idx} className="border rounded-2xl p-3">
                    <div className="font-medium mb-2">{b.title}</div>
                    <ul className="list-disc pl-5 text-sm text-slate-700 space-y-1">
                      {b.items.map((it,i)=>(<li key={i}>{it}</li>))}
                    </ul>
                  </div>
                ))}
              </div>
            );
          })()}
        </motion.div>
      )}

      <footer className="mt-8 text-center text-xs text-slate-400">
        Made by Linhard Zejneli • Offline‑first • Export: TXT/CSV/JSON
      </footer>
    </div>
  );
}
