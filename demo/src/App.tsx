import { useMemo, useState } from "react";

export type Lead = {
  id: string;
  name: string;
  company: string;
  email: string;
  status: "new" | "qualified" | "won" | "lost";
  tags: string[];
  notes: string[];
};

const seed: Lead[] = [
  { id: "L-1001", name: "Ava Chen",       company: "Northwind",   email: "ava@northwind.io",   status: "new",       tags: ["inbound"],  notes: [] },
  { id: "L-1002", name: "Marcus Bell",    company: "Contoso",     email: "marcus@contoso.com", status: "qualified", tags: ["referral"], notes: ["Spoke 5/12 — wants pricing"] },
  { id: "L-1003", name: "Priya Raman",    company: "Initech",     email: "priya@initech.com",  status: "new",       tags: [],           notes: [] },
];

export const App = () => {
  const [leads, setLeads] = useState<Lead[]>(seed);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [showNew, setShowNew] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);

  const filtered = useMemo(
    () => leads.filter((l) =>
      [l.name, l.company, l.email, l.id].some((f) => f.toLowerCase().includes(query.toLowerCase()))
    ),
    [leads, query]
  );

  const open = openId ? leads.find((l) => l.id === openId) ?? null : null;

  const addLead = (l: Omit<Lead, "id" | "tags" | "notes">) => {
    const id = `L-${1000 + leads.length + 1}`;
    setLeads((xs) => [...xs, { ...l, id, tags: [], notes: [] }]);
    setShowNew(false);
    setFlash(`Lead ${id} created`);
    setTimeout(() => setFlash(null), 3000);
  };

  const addTag = (id: string, tag: string) => {
    setLeads((xs) => xs.map((l) => l.id === id ? { ...l, tags: l.tags.includes(tag) ? l.tags : [...l.tags, tag] } : l));
  };

  const addNote = (id: string, note: string) => {
    setLeads((xs) => xs.map((l) => l.id === id ? { ...l, notes: [...l.notes, note] } : l));
  };

  return (
    <div className="app">
      <aside className="sidebar">
        <h1>ACME CRM</h1>
        <nav>
          <a className="active">Leads</a>
          <a>Accounts</a>
          <a>Deals</a>
          <a>Reports</a>
          <a>Settings</a>
        </nav>
      </aside>
      <main className="main">
        <h2>Leads</h2>
        {flash && <div className="flash" data-testid="flash">{flash}</div>}
        <div className="toolbar">
          <input
            type="search"
            placeholder="Search leads…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            data-testid="leads-search"
            aria-label="search leads"
          />
          <button className="primary" data-testid="new-lead-btn" onClick={() => setShowNew(true)}>
            + New Lead
          </button>
        </div>

        <table className="leads" data-testid="leads-table">
          <thead>
            <tr><th>ID</th><th>Name</th><th>Company</th><th>Status</th><th>Tags</th></tr>
          </thead>
          <tbody>
            {filtered.map((l) => (
              <tr
                key={l.id}
                className="row"
                data-testid={`lead-row-${l.id}`}
                data-lead-id={l.id}
                onClick={() => setOpenId(l.id)}
              >
                <td>{l.id}</td>
                <td>{l.name}</td>
                <td>{l.company}</td>
                <td><span className={`tag ${l.status === "qualified" ? "green" : "gray"}`}>{l.status}</span></td>
                <td>{l.tags.map((t) => <span key={t} className="tag">{t}</span>)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr><td colSpan={5} style={{ textAlign: "center", color: "#57606a", padding: 24 }}>No leads match</td></tr>
            )}
          </tbody>
        </table>

        {open && (
          <div className="detail" style={{ marginTop: 20 }} data-testid="lead-detail">
            <h3 data-testid="lead-detail-name">{open.name}</h3>
            <div className="meta">{open.company} · {open.email} · <span data-testid="lead-detail-id">{open.id}</span></div>

            <div className="section">
              <strong>Tags</strong>
              <div style={{ marginTop: 6 }}>
                {open.tags.map((t) => <span key={t} className="tag">{t}</span>)}
                {open.tags.length === 0 && <span style={{ color: "#57606a" }}>—</span>}
              </div>
              <AddTag onAdd={(t) => addTag(open.id, t)} />
            </div>

            <div className="section">
              <strong>Notes</strong>
              <div style={{ marginTop: 8 }}>
                {open.notes.map((n, i) => <div key={i} className="note">{n}</div>)}
                {open.notes.length === 0 && <div style={{ color: "#57606a" }}>No notes yet</div>}
              </div>
              <AddNote onAdd={(n) => addNote(open.id, n)} />
            </div>

            <div className="actions">
              <button className="secondary" onClick={() => setOpenId(null)}>Close</button>
            </div>
          </div>
        )}

        {showNew && (
          <NewLeadModal onClose={() => setShowNew(false)} onSubmit={addLead} />
        )}
      </main>
    </div>
  );
};

const NewLeadModal = ({
  onClose, onSubmit,
}: { onClose: () => void; onSubmit: (l: Omit<Lead, "id" | "tags" | "notes">) => void }) => {
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Lead["status"]>("new");
  const submit = () => {
    if (!name || !company || !email) return;
    onSubmit({ name, company, email, status });
  };
  return (
    <div className="modal-backdrop" data-testid="new-lead-modal">
      <div className="modal">
        <h3>New Lead</h3>
        <div className="field">
          <label htmlFor="nl-name">Name</label>
          <input id="nl-name" data-testid="nl-name" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="nl-company">Company</label>
          <input id="nl-company" data-testid="nl-company" value={company} onChange={(e) => setCompany(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="nl-email">Email</label>
          <input id="nl-email" data-testid="nl-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="nl-status">Status</label>
          <select id="nl-status" data-testid="nl-status" value={status} onChange={(e) => setStatus(e.target.value as Lead["status"])}>
            <option value="new">new</option>
            <option value="qualified">qualified</option>
            <option value="won">won</option>
            <option value="lost">lost</option>
          </select>
        </div>
        <div className="actions">
          <button className="secondary" onClick={onClose}>Cancel</button>
          <button className="primary" data-testid="nl-submit" onClick={submit}>Create</button>
        </div>
      </div>
    </div>
  );
};

const AddTag = ({ onAdd }: { onAdd: (t: string) => void }) => {
  const [v, setV] = useState("");
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
      <input
        data-testid="tag-input"
        placeholder="add tag…"
        value={v}
        onChange={(e) => setV(e.target.value)}
        style={{ padding: "4px 8px", border: "1px solid #d0d7de", borderRadius: 4, font: "inherit" }}
      />
      <button
        className="secondary"
        data-testid="tag-add-btn"
        onClick={() => { if (v) { onAdd(v); setV(""); } }}
      >Add</button>
    </div>
  );
};

const AddNote = ({ onAdd }: { onAdd: (n: string) => void }) => {
  const [v, setV] = useState("");
  return (
    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
      <input
        data-testid="note-input"
        placeholder="add a note…"
        value={v}
        onChange={(e) => setV(e.target.value)}
        style={{ flex: 1, padding: "4px 8px", border: "1px solid #d0d7de", borderRadius: 4, font: "inherit" }}
      />
      <button
        className="secondary"
        data-testid="note-add-btn"
        onClick={() => { if (v) { onAdd(v); setV(""); } }}
      >Add</button>
    </div>
  );
};
