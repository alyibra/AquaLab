import { FormEvent, ReactNode, useEffect, useMemo, useState } from "react";

type Role = "employee" | "admin";
type Page =
  | "dashboard"
  | "add"
  | "samples"
  | "review-list"
  | "review"
  | "reports";

type Sample = {
  id: string;
  date: string;
  location: string;
  type: "Faculty" | "Dormitory";
  lab: "Lab 1" | "Lab 2";
  dispenser: string;
  ph: number;
  tds: number;
  status: "Pending review" | "Approved" | "Rejected" | "Needs correction";
  submittedBy: string;
  notes?: string;
};

const dormitories = ["Boy Dorm", "Girls", "Sky"] as const;
const displayLocation = (location: string) =>
  ["Al-Zahraa Dormitory", "University Dormitory B"].includes(location)
    ? "Legacy dormitory (unmapped)"
    : location;

const samples: Sample[] = [
  { id: "AQ-250619", date: "18 Jun 2025", location: "Faculty of Science", type: "Faculty", lab: "Lab 1", dispenser: "SCI-GF-04", ph: 7.2, tds: 318, status: "Pending review", submittedBy: "Maya Hassan", notes: "Collected after a 30-second flush." },
  { id: "AQ-250618", date: "18 Jun 2025", location: "Al-Zahraa Dormitory", type: "Dormitory", lab: "Lab 2", dispenser: "ZAH-02-11", ph: 6.8, tds: 474, status: "Pending review", submittedBy: "Omar Salem" },
  { id: "AQ-250617", date: "17 Jun 2025", location: "Faculty of Engineering", type: "Faculty", lab: "Lab 1", dispenser: "ENG-A-08", ph: 7.5, tds: 286, status: "Approved", submittedBy: "Maya Hassan" },
  { id: "AQ-250616", date: "16 Jun 2025", location: "University Dormitory B", type: "Dormitory", lab: "Lab 2", dispenser: "DMB-01-03", ph: 8.1, tds: 612, status: "Approved", submittedBy: "Omar Salem" },
  { id: "AQ-250615", date: "15 Jun 2025", location: "Faculty of Arts", type: "Faculty", lab: "Lab 1", dispenser: "ART-1F-02", ph: 6.4, tds: 355, status: "Needs correction", submittedBy: "Maya Hassan" },
];
const STORAGE_KEY = "aqualab-prototype-samples-v1";
const loadSamples = (): Sample[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) as Sample[] : samples;
  } catch { return samples; }
};

function savePdf(lines: string[]) {
  const esc = (s: string) => s.normalize("NFKD").replace(/[^\x20-\x7E]/g, "-").replace(/[\\()]/g, "\\$&");
  const content = ["BT", "/F1 10 Tf", "50 790 Td", ...lines.flatMap((line, i) => [i ? "0 -17 Td" : "", `(${esc(line)}) Tj`]).filter(Boolean), "ET"].join("\n");
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${content.length} >>\nstream\n${content}\nendstream`];
  let pdf = "%PDF-1.4\n"; const offsets = [0];
  objects.forEach((obj, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${obj}\nendobj\n`; });
  const xref = pdf.length; pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => { pdf += `${String(offset).padStart(10, "0")} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const url = URL.createObjectURL(new Blob([pdf], { type: "application/pdf" }));
  const link = document.createElement("a"); link.href = url; link.download = "aqualab-report.pdf"; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const icons: Record<string, ReactNode> = {
  dashboard: <path d="M4 13h6V4H4v9Zm0 7h6v-4H4v4Zm10 0h6v-9h-6v9Zm0-16v4h6V4h-6Z" />,
  add: <path d="M12 5v14M5 12h14" />,
  samples: <path d="M7 3h10v4H7zM6 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-1M8 12h8M8 16h5" />,
  review: <path d="m9 11 2 2 4-4M5 3h14v18H5z" />,
  reports: <path d="M5 20V10m7 10V4m7 16v-7" />,
  logout: <path d="M10 17l5-5-5-5m5 5H3m10 7h6a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-6" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  check: <path d="m5 12 4 4L19 6" />,
  flask: <path d="M9 3h6m-5 0v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M8 15h8" />,
  menu: <path d="M4 7h16M4 12h16M4 17h16" />,
  download: <path d="M12 3v12m0 0 5-5m-5 5-5-5M5 21h14" />,
  arrow: <path d="m15 18-6-6 6-6" />,
};

function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  );
}

function Brand({ light = false }: { light?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`grid h-10 w-10 place-items-center rounded-xl ${light ? "bg-white/12 text-white" : "bg-[#E7F6F4] text-[#159E9A]"}`}>
        <Icon name="flask" size={22} />
      </div>
      <div>
        <div className={`text-[19px] font-bold tracking-tight ${light ? "text-white" : "text-[#173B57]"}`}>AquaLab</div>
        <div className={`text-[10px] font-medium uppercase tracking-[.17em] ${light ? "text-white/55" : "text-slate-400"}`}>University Laboratory</div>
      </div>
    </div>
  );
}

function Login({ onLogin }: { onLogin: (role: Role) => void }) {
  const [email, setEmail] = useState("employee@aqualab.edu");
  const [password, setPassword] = useState("demo1234");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onLogin(email.toLowerCase().includes("admin") ? "admin" : "employee");
  };
  return (
    <main className="min-h-screen bg-[#F4F7F8] lg:grid lg:grid-cols-[minmax(340px,42%)_1fr]">
      <section className="relative hidden overflow-hidden bg-[#173B57] p-14 text-white lg:flex lg:flex-col lg:justify-between">
        <Brand light />
        <div className="relative z-10 max-w-lg">
          <div className="mb-8 h-px w-16 bg-[#36BDB6]" />
          <h1 className="text-5xl font-semibold leading-[1.12] tracking-[-0.035em]">Clear data for better campus water monitoring.</h1>
          <p className="mt-6 max-w-md text-[16px] leading-7 text-slate-300">A focused university laboratory system for recording, reviewing, and reporting pH and TDS measurements.</p>
        </div>
        <p className="relative z-10 text-xs text-slate-400">AquaLab · Demonstration environment</p>
        <div className="absolute -bottom-40 -right-36 h-[470px] w-[470px] rounded-full border border-white/10" />
        <div className="absolute -bottom-24 -right-16 h-[310px] w-[310px] rounded-full border border-[#36BDB6]/25" />
      </section>
      <section className="flex min-h-screen items-center justify-center px-6 py-12">
        <div className="w-full max-w-[420px]">
          <div className="mb-12 lg:hidden"><Brand /></div>
          <p className="mb-3 text-xs font-bold uppercase tracking-[.18em] text-[#159E9A]">Welcome back</p>
          <h2 className="text-[34px] font-semibold tracking-[-0.03em] text-[#173B57]">Sign in to AquaLab</h2>
          <p className="mt-2 text-[15px] text-slate-500">Water Quality Monitoring System</p>
          <form className="mt-9 space-y-5" onSubmit={submit}>
            <Field label="Email address">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required className="input" />
            </Field>
            <Field label="Password">
              <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required className="input" />
            </Field>
            <button className="mt-2 w-full rounded-xl bg-[#159E9A] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#118985]">Sign in</button>
          </form>
          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-500">
            <div className="mb-2 font-semibold text-[#173B57]">Demo access</div>
            <button onClick={() => setEmail("employee@aqualab.edu")} className="mr-4 text-[#159E9A] hover:underline">Employee account</button>
            <button onClick={() => setEmail("admin@aqualab.edu")} className="text-[#159E9A] hover:underline">Admin account</button>
            <p className="mt-2 text-xs text-slate-400">Choose an account, then sign in. Demo password is pre-filled.</p>
          </div>
        </div>
      </section>
    </main>
  );
}

function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-2 flex items-center justify-between text-[13px] font-semibold text-[#29465D]">
        {label}{hint && <span className="font-normal text-slate-400">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

function Sidebar({ role, page, setPage, logout, open, close }: { role: Role; page: Page; setPage: (p: Page) => void; logout: () => void; open: boolean; close: () => void }) {
  const employee = [
    ["dashboard", "Dashboard", "dashboard"],
    ["add", "Add Sample", "add"],
    ["samples", "My Samples", "samples"],
  ] as const;
  const admin = [
    ["dashboard", "Dashboard", "dashboard"],
    ["samples", "All Samples", "samples"],
    ["review", "Review Submissions", "review-list"],
    ["reports", "Reports", "reports"],
  ] as const;
  const go = (p: Page) => { setPage(p); close(); };
  return (
    <>
      {open && <button aria-label="Close menu" onClick={close} className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" />}
      <aside className={`fixed inset-y-0 left-0 z-40 flex w-[258px] flex-col bg-[#173B57] px-5 py-7 transition-transform lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="px-2"><Brand light /></div>
        <nav className="mt-12 flex-1 space-y-1.5">
          {(role === "admin" ? admin : employee).map(([icon, label, target]) => (
            <button key={target} onClick={() => go(target)} className={`flex w-full items-center gap-3 rounded-lg px-3.5 py-3 text-sm font-medium ${page === target || (page === "review" && target === "review-list") ? "bg-white/12 text-white" : "text-slate-300 hover:bg-white/7 hover:text-white"}`}>
              <Icon name={icon} size={19} />{label}
            </button>
          ))}
        </nav>
        <div className="border-t border-white/10 pt-5">
          <div className="mb-4 flex items-center gap-3 px-2">
            <div className="grid h-9 w-9 place-items-center rounded-full bg-[#159E9A] text-xs font-bold text-white">{role === "admin" ? "NA" : "MH"}</div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-white">{role === "admin" ? "Dr. Nour Adel" : "Maya Hassan"}</div>
              <div className="text-xs capitalize text-slate-400">{role}</div>
            </div>
          </div>
          <button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-slate-300 hover:bg-white/7 hover:text-white"><Icon name="logout" size={18} />Logout</button>
        </div>
      </aside>
    </>
  );
}

function Header({ title, subtitle, menu }: { title: string; subtitle: string; menu: () => void }) {
  return (
    <header className="mb-8 flex items-start justify-between gap-4">
      <div>
        <h1 className="text-[27px] font-semibold tracking-[-0.025em] text-[#173B57]">{title}</h1>
        <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden rounded-full border border-[#BFE8E5] bg-[#EDFAF9] px-3 py-1.5 text-xs font-semibold text-[#117D7A] sm:inline">Demo data</span>
        <button onClick={menu} className="rounded-lg border border-slate-200 bg-white p-2 text-[#173B57] lg:hidden"><Icon name="menu" /></button>
      </div>
    </header>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(23,59,87,.03)]">
      <p className="text-xs font-semibold uppercase tracking-[.1em] text-slate-400">{label}</p>
      <div className="mt-3 flex items-end justify-between">
        <p className="text-[29px] font-semibold leading-none tracking-tight text-[#173B57]">{value}</p>
        {note && <p className="text-xs text-slate-400">{note}</p>}
      </div>
    </div>
  );
}

function Badge({ status }: { status: Sample["status"] }) {
  const style = status === "Approved" ? "bg-[#E8F6F2] text-[#197361]" : status === "Pending review" ? "bg-[#FFF5DB] text-[#936812]" : "bg-[#FDEDEC] text-[#A4463F]";
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${style}`}>{status}</span>;
}

function SamplesTable({ rows, review, onReview }: { rows: Sample[]; review?: boolean; onReview?: (sample: Sample) => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead><tr className="border-b border-slate-200 text-[11px] uppercase tracking-[.08em] text-slate-400">
          <th className="px-5 py-3.5 font-semibold">Sample ID</th><th className="px-4 py-3.5 font-semibold">Date</th><th className="px-4 py-3.5 font-semibold">Location</th><th className="px-4 py-3.5 font-semibold">pH</th><th className="px-4 py-3.5 font-semibold">TDS (mg/L)</th><th className="px-4 py-3.5 font-semibold">Status</th>{review && <th className="px-5 py-3.5" />}
        </tr></thead>
        <tbody>{rows.map((s) => (
          <tr key={s.id} className="border-b border-slate-100 last:border-0 hover:bg-slate-50/70">
            <td className="px-5 py-4 font-semibold text-[#173B57]">{s.id}</td><td className="px-4 py-4 text-slate-500">{s.date}</td><td className="px-4 py-4 text-slate-700">{displayLocation(s.location)}</td><td className="px-4 py-4 text-slate-700">{s.ph.toFixed(1)}</td><td className="px-4 py-4 text-slate-700">{s.tds}</td><td className="px-4 py-4"><Badge status={s.status} /></td>
            {review && <td className="px-5 py-4 text-right"><button onClick={() => onReview?.(s)} className="inline-flex items-center gap-1 text-xs font-semibold text-[#159E9A]">Review <Icon name="chevron" size={15} /></button></td>}
          </tr>
        ))}</tbody>
      </table>
    </div>
  );
}

function Panel({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-[0_1px_2px_rgba(23,59,87,.03)]">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-[#173B57]">{title}</h2>{action}</div>
      {children}
    </section>
  );
}

function EmployeeDashboard({ setPage, rows }: { setPage: (p: Page) => void; rows: Sample[] }) {
  return (
    <>
      <div className="mb-7 flex flex-col items-start justify-between gap-4 rounded-xl bg-[#EAF6F5] p-6 sm:flex-row sm:items-center">
        <div><h2 className="text-xl font-semibold text-[#173B57]">Welcome back, Maya</h2><p className="mt-1 text-sm text-slate-500">Ready to record today’s water quality measurements?</p></div>
        <button onClick={() => setPage("add")} className="inline-flex items-center gap-2 rounded-lg bg-[#159E9A] px-4 py-3 text-sm font-semibold text-white hover:bg-[#118985]"><Icon name="add" size={18} />Add New Sample</button>
      </div>
      <div className="mb-7 grid gap-4 sm:grid-cols-2"><Stat label="Total Samples" value={String(rows.length)} note="All records" /><Stat label="Pending Submissions" value={String(rows.filter(s => s.status === "Pending review").length)} note="Awaiting review" /></div>
      <Panel title="Recent Samples" action={<button onClick={() => setPage("samples")} className="text-xs font-semibold text-[#159E9A]">View all</button>}><SamplesTable rows={rows.slice(0, 4)} /></Panel>
    </>
  );
}

function MiniChart({ kind, rows }: { kind: "ph" | "tds"; rows: Sample[] }) {
  const ph = kind === "ph";
  const readings = rows.filter((s) => s.status === "Approved").slice().reverse();
  const values = readings.map((s) => ph ? s.ph : s.tds);
  const rawMin = values.length ? Math.min(...values) : 0;
  const rawMax = values.length ? Math.max(...values) : 1;
  const span = rawMax - rawMin;
  const step = span === 0 ? (ph ? 0.5 : Math.max(1, Math.ceil(rawMax / 4 / 10) * 10)) : (ph ? 0.5 : Math.pow(10, Math.floor(Math.log10(span / 4))));
  const tickStep = ph ? step : step * (span / step / 4 > 5 ? 5 : span / step / 4 > 2 ? 2 : 1);
  const min = Math.max(ph ? 0 : 0, Math.floor((rawMin - (span ? span * 0.12 : tickStep)) / tickStep) * tickStep);
  const max = Math.min(ph ? 14 : Infinity, Math.ceil((rawMax + (span ? span * 0.12 : tickStep)) / tickStep) * tickStep || tickStep);
  const ticks = Array.from({ length: 5 }, (_, i) => max - ((max - min) * i) / 4);
  const points = readings.map((s, i) => ({ x: readings.length < 2 ? 210 : 30 + (i * 375) / (readings.length - 1), y: 112 - (((ph ? s.ph : s.tds) - min) / (max - min || 1)) * 92, value: ph ? s.ph : s.tds }));
  const average = values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
  return (
    <Panel title={ph ? "pH measurements" : "TDS measurements"}>
      <div className="p-5">
        <div className="mb-5 flex items-baseline gap-2"><strong className="text-2xl text-[#173B57]">{average === null ? "—" : average.toFixed(ph ? 1 : 0)}</strong><span className="text-xs text-slate-400">{ph ? "average pH" : "average mg/L"} · approved samples</span></div>
        <svg viewBox="0 0 420 150" className="h-36 w-full overflow-visible" role="img" aria-label={`${kind} chart for the past six weeks`}>
          {ticks.map((t, i) => <g key={i}><line x1="48" x2="410" y1={20 + i * 23} y2={20 + i * 23} stroke="#E8EDF0" /><text x="42" y={23 + i * 23} textAnchor="end" fill="#64748B" fontSize="9">{t.toFixed(ph ? 1 : 0)}</text></g>)}
          {points.length > 1 && <path d={points.map((p, i) => `${i ? "L" : "M"}${p.x} ${p.y}`).join(" ")} fill="none" stroke={ph ? "#173B57" : "#159E9A"} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />}
          {points.map((p, i) => <circle key={i} cx={p.x} cy={p.y} r="3.5" fill="white" stroke={ph ? "#173B57" : "#159E9A"} strokeWidth="2"><title>{p.value}{ph ? " pH" : " mg/L"}</title></circle>)}
          {!points.length && <text x="225" y="75" textAnchor="middle" fill="#64748B" fontSize="11">No approved readings</text>}
        </svg>
      </div>
    </Panel>
  );
}

function AdminDashboard({ setPage, select, rows }: { setPage: (p: Page) => void; select: (s: Sample) => void; rows: Sample[] }) {
  const review = (s: Sample) => { select(s); setPage("review"); };
  const approved = rows.filter(s => s.status === "Approved");
  const pending = rows.filter(s => s.status === "Pending review").length;
  return (
    <>
      <div className="mb-7"><h2 className="text-xl font-semibold text-[#173B57]">Welcome back, Dr. Nour</h2><p className="mt-1 text-sm text-slate-500">Here’s the latest activity across AquaLab.</p></div>
      <div className="mb-7 grid gap-4 sm:grid-cols-3"><Stat label="Total Samples" value={String(rows.length)} /><Stat label="Pending Reviews" value={String(pending)} note="Needs attention" /><Stat label="Locations Tested" value={String(new Set(rows.map(s=>s.location)).size)} note={`${approved.length} approved`} /></div>
      <div className="mb-7 grid gap-5 xl:grid-cols-2"><MiniChart kind="tds" rows={rows} /><MiniChart kind="ph" rows={rows} /></div>
      <Panel title="Recent submissions" action={<button onClick={() => setPage("review-list")} className="text-xs font-semibold text-[#159E9A]">Review queue</button>}><SamplesTable rows={samples.slice(0, 4)} review onReview={review} /></Panel>
    </>
  );
}

function AddSample({ done, onSubmit }: { done: () => void; onSubmit: (sample: Omit<Sample, "id" | "status" | "submittedBy">) => void }) {
  const [type, setType] = useState("Faculty");
  const [submitted, setSubmitted] = useState(false);
  const [sampleId, setSampleId] = useState("");
  if (submitted) return (
    <div className="mx-auto max-w-xl rounded-xl border border-slate-200 bg-white p-10 text-center">
      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-[#E7F6F4] text-[#159E9A]"><Icon name="check" size={27} /></div>
      <h2 className="mt-5 text-xl font-semibold text-[#173B57]">Sample submitted</h2>
      <p className="mt-2 text-sm leading-6 text-slate-500">Sample {sampleId} was sent to the admin review queue.</p>
      <button onClick={done} className="mt-6 rounded-lg bg-[#159E9A] px-5 py-2.5 text-sm font-semibold text-white">Return to dashboard</button>
    </div>
  );
  return (
    <form onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const data = new FormData(form); const id = `AQ-${Date.now().toString().slice(-6)}`; onSubmit({ date: new Date(String(data.get("date") ?? "")).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }), location: String(data.get("location")), type: type as Sample["type"], lab: String(data.get("lab")) as Sample["lab"], dispenser: String(data.get("dispenser")), ph: Number(data.get("ph")), tds: Number(data.get("tds")), notes: String(data.get("notes") ?? "") }); setSampleId(id); setSubmitted(true); }} className="max-w-4xl">
      <Panel title="Sample information" action={<span className="text-xs text-slate-400">All fields except notes are required</span>}>
        <div className="grid gap-x-5 gap-y-5 p-6 md:grid-cols-2">
          <Field label="Sample ID" hint="Automatically generated"><input className="input bg-slate-50 text-slate-500" value="AQ-250620" readOnly /></Field>
          <Field label="Laboratory"><select name="lab" className="input" defaultValue="Lab 1"><option>Lab 1</option><option>Lab 2</option></select></Field>
          <Field label="Sampling date"><input name="date" className="input" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></Field>
          <Field label="Location type"><select className="input" value={type} onChange={(e) => setType(e.target.value)}><option>Faculty</option><option>Dormitory</option></select></Field>
          <Field label={`${type} name`}><select key={type} name="location" className="input" defaultValue="" required><option value="" disabled>Select {type.toLowerCase()}</option>{type === "Faculty" ? <><option>Faculty of Science</option><option>Faculty of Engineering</option><option>Faculty of Arts</option></> : dormitories.map((name) => <option key={name}>{name}</option>)}</select></Field>
          <Field label="Dispenser identification"><input name="dispenser" className="input" placeholder="e.g. SCI-GF-04" required /></Field>
        </div>
      </Panel>
      <div className="mt-5"><Panel title="Measurements">
        <div className="grid gap-5 p-6 md:grid-cols-2">
          <Field label="pH measurement" hint="Reference: 6.5–8.5"><input name="ph" className="input" type="number" step="0.1" min="0" max="14" placeholder="e.g. 7.2" required /></Field>
          <Field label="TDS measurement" hint="mg/L"><input name="tds" className="input" type="number" min="0" step="1" placeholder="e.g. 320" required /></Field>
          <div className="md:col-span-2"><Field label="Notes" hint="Optional"><textarea name="notes" className="input min-h-24 resize-y" placeholder="Add collection or measurement notes..." /></Field></div>
        </div>
      </Panel></div>
      <div className="mt-6 flex justify-end"><button className="rounded-lg bg-[#159E9A] px-6 py-3 text-sm font-semibold text-white hover:bg-[#118985]">Submit Sample</button></div>
    </form>
  );
}

function ReviewSample({ sample, back, update }: { sample: Sample; back: () => void; update: (id: string, status: Sample["status"], reason?: string) => void }) {
  const [reason, setReason] = useState("");
  const [result, setResult] = useState("");
  if (result) return <div className="max-w-xl rounded-xl border border-slate-200 bg-white p-9 text-center"><div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-[#E7F6F4] text-[#159E9A]"><Icon name="check" /></div><h2 className="mt-4 text-xl font-semibold text-[#173B57]">Submission {result}</h2><p className="mt-2 text-sm text-slate-500">The employee will be notified of this review.</p><button onClick={back} className="mt-6 rounded-lg bg-[#173B57] px-5 py-2.5 text-sm font-semibold text-white">Back to review queue</button></div>;
  return (
    <div className="max-w-5xl">
      <button onClick={back} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-[#173B57]"><Icon name="arrow" size={17} />Back to review queue</button>
      <div className="grid gap-5 lg:grid-cols-[1.15fr_.85fr]">
        <Panel title={`Sample ${sample.id}`} action={<Badge status={sample.status} />}>
          <div className="grid gap-x-8 gap-y-5 p-6 sm:grid-cols-2">
            {[
              ["Sampling date", sample.date], ["Laboratory", sample.lab], ["Location type", sample.type], ["Location", displayLocation(sample.location)],
              ["Dispenser ID", sample.dispenser], ["Submitted by", sample.submittedBy],
            ].map(([k,v]) => <div key={k}><p className="text-xs text-slate-400">{k}</p><p className="mt-1 text-sm font-semibold text-[#29465D]">{v}</p></div>)}
            <div className="sm:col-span-2"><p className="text-xs text-slate-400">Notes</p><p className="mt-1 text-sm text-slate-600">{sample.notes || "No notes provided."}</p></div>
          </div>
          <div className="grid grid-cols-2 border-t border-slate-100">
            <div className="border-r border-slate-100 p-6"><p className="text-xs uppercase tracking-wider text-slate-400">pH</p><p className="mt-2 text-3xl font-semibold text-[#173B57]">{sample.ph}</p></div>
            <div className="p-6"><p className="text-xs uppercase tracking-wider text-slate-400">TDS</p><p className="mt-2 text-3xl font-semibold text-[#173B57]">{sample.tds}<span className="ml-1 text-sm font-normal text-slate-400">mg/L</span></p></div>
          </div>
        </Panel>
        <Panel title="Reference comparison">
          <div className="space-y-5 p-6 text-sm leading-6 text-slate-600">
            <div><p className="font-semibold text-[#173B57]">pH reference</p><p>Reference range: <strong>6.5 to 8.5</strong>. This result is {sample.ph >= 6.5 && sample.ph <= 8.5 ? "within" : "outside"} the reference range.</p></div>
            <div className="h-px bg-slate-100" />
            <div><p className="font-semibold text-[#173B57]">WHO TDS guidance</p><p>Below 600 mg/L is generally considered to have good palatability. Above 1,000 mg/L is increasingly likely to be unpalatable.</p></div>
            <div className="h-px bg-slate-100" />
            <div><p className="font-semibold text-[#173B57]">Egyptian dissolved salts limit</p><p>Maximum: <strong>1,000 mg/L</strong>. The official test method may differ from handheld TDS meters.</p></div>
            <p className="rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">These comparisons support review and do not certify drinking-water safety.</p>
          </div>
        </Panel>
      </div>
      <div className="mt-5 rounded-xl border border-slate-200 bg-white p-6">
        <Field label="Reason for correction" hint="Required only when returning"><textarea value={reason} onChange={(e) => setReason(e.target.value)} className="input min-h-20" placeholder="Explain what needs to be corrected..." /></Field>
        <div className="mt-5 flex flex-wrap justify-end gap-3">
          <button onClick={() => { if (reason.trim()) { update(sample.id, "Needs correction", reason.trim()); setResult("returned for correction"); } }} className="rounded-lg border border-[#C55E55] px-5 py-2.5 text-sm font-semibold text-[#A4463F] disabled:opacity-40" disabled={!reason.trim()}>Request Correction</button>
          <button onClick={() => { update(sample.id, "Approved"); setResult("approved"); }} className="inline-flex items-center gap-2 rounded-lg bg-[#159E9A] px-5 py-2.5 text-sm font-semibold text-white"><Icon name="check" size={17} />Approve</button>
          <button onClick={() => { update(sample.id, "Rejected", reason.trim() || "Rejected by administrator"); setResult("rejected"); }} className="rounded-lg border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-600">Reject</button>
        </div>
      </div>
    </div>
  );
}

function Reports({ rows }: { rows: Sample[] }) {
  const [from, setFrom] = useState(""); const [to, setTo] = useState(""); const [dorm, setDorm] = useState("All dormitories"); const [status, setStatus] = useState("All statuses");
  const filtered = rows.filter((s) => {
    const date = new Date(s.date).getTime();
    return (!from || date >= new Date(`${from}T00:00:00`).getTime()) && (!to || date <= new Date(`${to}T23:59:59`).getTime()) && (dorm === "All dormitories" || s.location === dorm) && (status === "All statuses" || s.status === status);
  });
  const phValues = filtered.map(s => s.ph); const tdsValues = filtered.map(s => s.tds);
  const avg = (arr: number[]) => arr.length ? (arr.reduce((a,b)=>a+b,0)/arr.length).toFixed(1) : "—";
  const range = (arr: number[]) => arr.length ? `${Math.min(...arr)} — ${Math.max(...arr)}` : "No data";
  return (
    <>
      <Panel title="Report filters">
        <div className="grid gap-4 p-5 md:grid-cols-2 xl:grid-cols-4">
          <Field label="From"><input className="input" type="date" value={from} onChange={e=>setFrom(e.target.value)} /></Field>
          <Field label="To"><input className="input" type="date" value={to} onChange={e=>setTo(e.target.value)} /></Field>
          <Field label="Dormitory"><select className="input" value={dorm} onChange={e=>setDorm(e.target.value)}><option>All dormitories</option>{dormitories.map((name) => <option key={name}>{name}</option>)}</select></Field>
          <Field label="Status"><select className="input" value={status} onChange={e=>setStatus(e.target.value)}><option>All statuses</option><option>Pending review</option><option>Approved</option><option>Needs correction</option><option>Rejected</option></select></Field>
        </div>
      </Panel>
      <div className="my-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"><Stat label="Samples" value={String(filtered.length)} /><Stat label="Average pH" value={avg(phValues)} /><Stat label="Average TDS" value={avg(tdsValues)} note="mg/L" /><Stat label="Locations" value={String(new Set(filtered.map(s=>s.location)).size)} /></div>
      <Panel title="Measurement summary" action={<button onClick={() => savePdf(["AquaLab Water Quality Report", `Generated: ${new Date().toLocaleString()}`, `Samples: ${filtered.length}`, `Average pH: ${avg(phValues)}`, `Average TDS: ${avg(tdsValues)} mg/L`, `pH range: ${range(phValues)}`, `TDS range: ${range(tdsValues)} mg/L`, "", ...filtered.map(s => `${s.id} | ${s.date} | ${displayLocation(s.location)} | pH ${s.ph} | TDS ${s.tds} mg/L | ${s.status}`)])} className="inline-flex items-center gap-2 rounded-lg bg-[#159E9A] px-4 py-2.5 text-xs font-semibold text-white"><Icon name="download" size={16} />Download PDF</button>}>
        <div className="grid gap-8 p-6 lg:grid-cols-2">
          <div><div className="mb-3 flex justify-between text-sm"><span className="font-semibold text-[#173B57]">pH range</span><span className="text-slate-500">{range(phValues)}</span></div><p className="text-xs text-slate-500">Reference: 6.5–8.5</p></div>
          <div><div className="mb-3 flex justify-between text-sm"><span className="font-semibold text-[#173B57]">TDS range</span><span className="text-slate-500">{range(tdsValues)} mg/L</span></div><p className="text-xs text-slate-500">mg/L</p></div>
        </div>
        <div className="border-t border-slate-100 px-6 py-4"><SamplesTable rows={filtered} /></div>
      </Panel>
    </>
  );
}

function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [page, setPage] = useState<Page>("dashboard");
  const [menu, setMenu] = useState(false);
  const [rows, setRows] = useState<Sample[]>(loadSamples);
  const [selectedId, setSelectedId] = useState(samples[0].id);
  useEffect(() => { localStorage.setItem(STORAGE_KEY, JSON.stringify(rows)); }, [rows]);
  const selected = rows.find(s => s.id === selectedId) ?? rows[0] ?? samples[0];
  const addSample = (sample: Omit<Sample, "id" | "status" | "submittedBy">) => setRows(current => [{ ...sample, id: `AQ-${Date.now().toString().slice(-6)}`, status: "Pending review", submittedBy: role === "admin" ? "Dr. Nour Adel" : "Maya Hassan" }, ...current]);
  const updateSample = (id: string, status: Sample["status"], reason?: string) => setRows(current => current.map(s => s.id === id ? { ...s, status, notes: reason ? `${s.notes ? `${s.notes} | ` : ""}${status}: ${reason}` : s.notes } : s));
  const content = useMemo(() => {
    if (!role) return null;
    if (page === "dashboard") return role === "admin" ? <AdminDashboard setPage={setPage} select={(s) => setSelectedId(s.id)} rows={rows} /> : <EmployeeDashboard setPage={setPage} rows={rows} />;
    if (page === "add") return <AddSample done={() => setPage("dashboard")} onSubmit={addSample} />;
    if (page === "reports") return <Reports rows={rows} />;
    if (page === "review") return <ReviewSample sample={selected} back={() => setPage("review-list")} update={updateSample} />;
    return <Panel title={page === "review-list" ? "Submissions awaiting review" : role === "admin" ? "All samples" : "My samples"}><SamplesTable rows={page === "review-list" ? rows.filter(s => s.status === "Pending review") : rows} review={page === "review-list"} onReview={(s) => { setSelectedId(s.id); setPage("review"); }} /></Panel>;
  }, [role, page, selected, rows]);
  if (!role) return <Login onLogin={(r) => { setRole(r); setPage("dashboard"); }} />;
  const titles: Record<Page, [string,string]> = {
    dashboard: ["Dashboard", role === "admin" ? "Overview of laboratory activity and recent submissions." : "Track your samples and submit new measurements."],
    add: ["Add Sample", "Record a new pH and TDS measurement."],
    samples: [role === "admin" ? "All Samples" : "My Samples", role === "admin" ? "View all laboratory sample records." : "View and track your submitted samples."],
    "review-list": ["Review Submissions", "Review pending employee measurements."],
    review: ["Review Sample", "Verify sample details and measurements."],
    reports: ["Reports", "Filter and summarize laboratory measurements."],
  };
  return (
    <div className="min-h-screen bg-[#F6F8F9]">
      <Sidebar role={role} page={page} setPage={setPage} logout={() => setRole(null)} open={menu} close={() => setMenu(false)} />
      <main className="min-h-screen px-5 py-7 lg:ml-[258px] lg:px-9 xl:px-12">
        <div className="mx-auto max-w-[1280px]">
          <Header title={titles[page][0]} subtitle={titles[page][1]} menu={() => setMenu(true)} />
          {content}
          <footer className="mt-8 border-t border-slate-200 py-5 text-center text-[11px] text-slate-400">AquaLab university project · All displayed records are demo data for presentation purposes.</footer>
        </div>
      </main>
    </div>
  );
}

export default App;
