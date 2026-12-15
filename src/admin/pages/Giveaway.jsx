import { useState, useEffect, useRef } from "react";
import { supabase } from "../../lib/supabase";

const EMPTY_GIVEAWAY = { title: "", description: "", prize: "", ends_at: "" };
const EMPTY_ACTION = { label: "", tickets: 1, icon: "⭐" };

// ── Raffle animation ──────────────────────────────────────────────────────────
function RaffleModal({ entries, onClose }) {
  const [phase, setPhase] = useState("spinning");
  const [displayName, setDisplayName] = useState("");
  const [winner, setWinner] = useState(null);
  const intervalRef = useRef(null);

  useEffect(() => {
    const pool = [];
    entries.forEach(e => { for (let i = 0; i < e.tickets_total; i++) pool.push(e); });
    if (pool.length === 0) { onClose(); return; }
    const picked = pool[Math.floor(Math.random() * pool.length)];
    let speed = 80, ticks = 0;
    const maxTicks = 40;
    function tick() {
      setDisplayName(pool[Math.floor(Math.random() * pool.length)].name);
      ticks++;
      if (ticks >= maxTicks) {
        clearInterval(intervalRef.current);
        setDisplayName(picked.name); setWinner(picked); setPhase("winner"); return;
      }
      speed = 80 + (ticks / maxTicks) ** 2 * 1200;
      clearInterval(intervalRef.current);
      intervalRef.current = setTimeout(tick, speed);
    }
    intervalRef.current = setTimeout(tick, speed);
    return () => clearTimeout(intervalRef.current);
  }, []);

  return (
    <div className="raffle-overlay" onClick={phase === "winner" ? onClose : undefined}>
      <div className="raffle-modal" onClick={e => e.stopPropagation()}>
        {phase === "spinning" && (<><p className="raffle-spinning-label">🎲 Sorteando...</p><div className="raffle-slot">{displayName}</div></>)}
        {phase === "winner" && (
          <><div className="confetti-burst">🎉</div>
          <p className="raffle-winner-label">¡Ganador/a!</p>
          <div className="raffle-winner-name">{winner.name}</div>
          {winner.instagram_handle && <p className="raffle-winner-ig">@{winner.instagram_handle}</p>}
          <p className="raffle-winner-tickets">{winner.tickets_total} tickets</p>
          <button className="btn btn-primary" style={{ marginTop: "1.5rem" }} onClick={onClose}>Cerrar</button></>
        )}
      </div>
    </div>
  );
}

// ── Add participant modal ─────────────────────────────────────────────────────
function AddParticipantModal({ giveawayId, actions, onClose, onSaved }) {
  const [clients, setClients] = useState([]);
  const [query, setQuery] = useState("");
  const [selectedClient, setSelectedClient] = useState(null);
  const [form, setForm] = useState({ name: "", instagram_handle: "", email: "" });
  const [checked, setChecked] = useState({});
  const [manualTickets, setManualTickets] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    supabase.from("clients").select("id, name, email, phone").order("name")
      .then(({ data }) => setClients(data ?? []));
  }, []);

  const filtered = query.trim()
    ? clients.filter(c =>
        c.name?.toLowerCase().includes(query.toLowerCase()) ||
        c.email?.toLowerCase().includes(query.toLowerCase())
      )
    : [];

  function pickClient(c) {
    setSelectedClient(c);
    setForm({ name: c.name ?? "", instagram_handle: "", email: c.email ?? "" });
    setQuery(c.name ?? "");
  }

  function clearClient() {
    setSelectedClient(null);
    setQuery("");
    setForm({ name: "", instagram_handle: "", email: "" });
  }

  const ticketsFromActions = actions.filter(a => checked[a.id]).reduce((s, a) => s + a.tickets, 0);
  const ticketsTotal = actions.length > 0
    ? ticketsFromActions
    : (parseInt(manualTickets) || 1);

  async function handleSave() {
    if (!form.name.trim()) { setError("El nombre es requerido."); return; }
    setSaving(true); setError(null);
    const { error: err } = await supabase.from("giveaway_entries").insert({
      giveaway_id: giveawayId,
      name: form.name.trim(),
      instagram_handle: form.instagram_handle.trim() || null,
      email: form.email.trim() || null,
      client_id: selectedClient?.id ?? null,
      actions_completed: actions.filter(a => checked[a.id]).map(a => a.id),
      tickets_total: Math.max(ticketsTotal, 1),
    });
    if (err) {
      setError(err.code === "23505" ? "Este email ya está registrado en el sorteo." : "Error al guardar. Intentá de nuevo.");
      setSaving(false);
    } else {
      onSaved();
    }
  }

  return (
    <div className="raffle-overlay" onClick={onClose}>
      <div className="cal-modal" onClick={e => e.stopPropagation()} style={{ maxWidth: 480 }}>
        <div className="cal-modal-header">
          <h3 style={{ margin: 0 }}>Agregar participante</h3>
          <button className="buy-vendor-remove" style={{ fontSize: "1.1rem" }} onClick={onClose}>✕</button>
        </div>

        {error && <p style={{ color: "#dc2626", fontSize: "0.85rem", margin: "0 0 1rem" }}>{error}</p>}

        {/* Client search */}
        <div className="form-group" style={{ position: "relative" }}>
          <label>Buscar cliente existente</label>
          {selectedClient ? (
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#f0fdf4", border: "1px solid #6ee7b7", borderRadius: 8, padding: "0.5rem 0.75rem" }}>
              <span style={{ flex: 1, fontSize: "0.9rem", fontWeight: 600 }}>✅ {selectedClient.name}</span>
              <button className="buy-vendor-remove" onClick={clearClient}>✕</button>
            </div>
          ) : (
            <>
              <input
                value={query}
                onChange={e => { setQuery(e.target.value); setForm(p => ({ ...p, name: e.target.value })); }}
                placeholder="Nombre o email del cliente..."
              />
              {filtered.length > 0 && (
                <div className="gw-client-dropdown">
                  {filtered.slice(0, 6).map(c => (
                    <button key={c.id} className="gw-client-option" onClick={() => pickClient(c)}>
                      <span style={{ fontWeight: 600 }}>{c.name}</span>
                      <span style={{ color: "var(--color-text-soft)", fontSize: "0.8rem" }}>{c.email}</span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        <div className="form-group">
          <label>Nombre *</label>
          <input value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="Nombre completo" />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
          <div className="form-group">
            <label>Instagram (sin @)</label>
            <input value={form.instagram_handle} onChange={e => setForm(p => ({ ...p, instagram_handle: e.target.value }))} placeholder="usuario" />
          </div>
          <div className="form-group">
            <label>Email</label>
            <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="correo@..." />
          </div>
        </div>

        {actions.length > 0 ? (
          <div className="form-group">
            <label>Acciones completadas</label>
            {actions.map(a => (
              <label key={a.id} className={`giveaway-action-item${checked[a.id] ? " checked" : ""}`} style={{ marginBottom: "0.4rem" }}>
                <input type="checkbox" checked={!!checked[a.id]} onChange={() => setChecked(p => ({ ...p, [a.id]: !p[a.id] }))} />
                <span>{a.icon}</span>
                <span style={{ flex: 1, fontSize: "0.88rem" }}>{a.label}</span>
                <span className="giveaway-action-tickets">+{a.tickets} ticket{a.tickets !== 1 ? "s" : ""}</span>
              </label>
            ))}
            {ticketsFromActions > 0 && (
              <div className="giveaway-tickets-preview" style={{ marginTop: "0.5rem" }}>
                Total: <strong>{ticketsFromActions} ticket{ticketsFromActions !== 1 ? "s" : ""}</strong>
              </div>
            )}
          </div>
        ) : (
          <div className="form-group">
            <label>Tickets a asignar</label>
            <input type="number" min="1" value={manualTickets} onChange={e => setManualTickets(e.target.value)} placeholder="1" style={{ maxWidth: 100 }} />
          </div>
        )}

        <div style={{ display: "flex", gap: "0.5rem", justifyContent: "flex-end", marginTop: "1.25rem" }}>
          <button className="btn btn-secondary" onClick={onClose} disabled={saving}>Cancelar</button>
          <button className="btn btn-primary" onClick={handleSave} disabled={saving || !form.name.trim()}>
            {saving ? "Guardando..." : `Agregar · ${Math.max(ticketsTotal, 1)} ticket${Math.max(ticketsTotal, 1) !== 1 ? "s" : ""}`}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function Giveaway() {
  const [giveaways, setGiveaways] = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [view,      setView]      = useState("list");
  const [selected,  setSelected]  = useState(null);
  const [form,      setForm]      = useState(EMPTY_GIVEAWAY);
  const [actions,   setActions]   = useState([]);
  const [newAction, setNewAction] = useState(EMPTY_ACTION);
  const [entries,   setEntries]   = useState([]);
  const [saving,    setSaving]    = useState(false);
  const [raffle,    setRaffle]    = useState(false);
  const [addModal,  setAddModal]  = useState(false);

  async function loadAll() {
    const { data } = await supabase.from("giveaways").select("*").order("created_at", { ascending: false });
    setGiveaways(data ?? []);
    setLoading(false);
  }

  useEffect(() => { loadAll(); }, []);

  async function loadEntries(gwId) {
    const { data } = await supabase.from("giveaway_entries").select("*").eq("giveaway_id", gwId).order("tickets_total", { ascending: false });
    setEntries(data ?? []);
  }

  async function openDetail(gw) {
    setSelected(gw);
    const [{ data: acts }, { data: ents }] = await Promise.all([
      supabase.from("giveaway_actions").select("*").eq("giveaway_id", gw.id).order("sort_order"),
      supabase.from("giveaway_entries").select("*").eq("giveaway_id", gw.id).order("tickets_total", { ascending: false }),
    ]);
    setActions(acts ?? []);
    setEntries(ents ?? []);
    setView("detail");
  }

  async function handleCreate() {
    if (!form.title.trim()) return;
    setSaving(true);
    const { data: gw } = await supabase.from("giveaways").insert({
      title: form.title.trim(),
      description: form.description.trim() || null,
      prize: form.prize.trim() || null,
      ends_at: form.ends_at || null,
    }).select().single();
    if (gw && actions.length > 0) {
      await supabase.from("giveaway_actions").insert(actions.map((a, i) => ({ ...a, giveaway_id: gw.id, sort_order: i })));
    }
    await loadAll();
    setView("list");
    setSaving(false);
  }

  function addAction() {
    if (!newAction.label.trim()) return;
    setActions(prev => [...prev, { ...newAction, tickets: parseInt(newAction.tickets) || 1 }]);
    setNewAction(EMPTY_ACTION);
  }

  async function toggleActive(gw) {
    await supabase.from("giveaways").update({ active: !gw.active }).eq("id", gw.id);
    loadAll();
  }

  async function deleteGiveaway(id) {
    if (!confirm("¿Eliminar este sorteo y todas sus entradas?")) return;
    await supabase.from("giveaways").delete().eq("id", id);
    loadAll();
    if (view === "detail") setView("list");
  }

  async function deleteEntry(entryId) {
    if (!confirm("¿Eliminar este participante?")) return;
    await supabase.from("giveaway_entries").delete().eq("id", entryId);
    loadEntries(selected.id);
  }

  async function saveWinner(entry) {
    await supabase.from("giveaways").update({ winner_name: entry.name, winner_entry: entry.id, active: false }).eq("id", selected.id);
    setSelected(prev => ({ ...prev, winner_name: entry.name, winner_entry: entry.id, active: false }));
    loadAll();
  }

  if (loading) return <div className="admin-section"><p>Cargando...</p></div>;

  // ── New giveaway form ──
  if (view === "new") {
    return (
      <div className="admin-section">
        <div className="admin-section-header">
          <h2>Nuevo sorteo</h2>
          <button className="btn btn-secondary" onClick={() => setView("list")}>← Volver</button>
        </div>
        <div className="admin-form-card">
          <div className="form-group">
            <label>Título *</label>
            <input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} placeholder="Ej: Sorteo de diciembre" />
          </div>
          <div className="form-group">
            <label>Descripción</label>
            <textarea rows={2} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} placeholder="Breve descripción..." />
          </div>
          <div className="form-group">
            <label>Premio</label>
            <input value={form.prize} onChange={e => setForm(p => ({ ...p, prize: e.target.value }))} placeholder="Ej: Una noche de juegos para 4 personas" />
          </div>
          <div className="form-group">
            <label>Fecha límite</label>
            <input type="date" value={form.ends_at} onChange={e => setForm(p => ({ ...p, ends_at: e.target.value }))} />
          </div>
          <div className="form-group">
            <label>Acciones (cada una suma tickets)</label>
            <div className="buy-vendor-input-row" style={{ flexWrap: "wrap" }}>
              <input placeholder="Ej: Seguir en Instagram" style={{ flex: 2 }} value={newAction.label} onChange={e => setNewAction(p => ({ ...p, label: e.target.value }))} onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addAction(); }}} />
              <input type="number" min="1" placeholder="Tickets" style={{ maxWidth: 90 }} value={newAction.tickets} onChange={e => setNewAction(p => ({ ...p, tickets: e.target.value }))} />
              <input placeholder="Ícono" style={{ maxWidth: 70 }} value={newAction.icon} onChange={e => setNewAction(p => ({ ...p, icon: e.target.value }))} />
              <button type="button" className="btn btn-secondary" onClick={addAction}>+ Agregar</button>
            </div>
            {actions.length > 0 && (
              <div className="buy-vendor-list" style={{ marginTop: "0.5rem" }}>
                {actions.map((a, i) => (
                  <div key={i} className="buy-vendor-item">
                    <span>{a.icon}</span><strong style={{ flex: 1 }}>{a.label}</strong>
                    <span className="buy-vendor-price">{a.tickets} ticket{a.tickets !== 1 ? "s" : ""}</span>
                    <button className="buy-vendor-remove" onClick={() => setActions(prev => prev.filter((_, idx) => idx !== i))}>✕</button>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "flex-end", marginTop: "1.5rem" }}>
            <button className="btn btn-secondary" onClick={() => setView("list")} disabled={saving}>Cancelar</button>
            <button className="btn btn-primary" onClick={handleCreate} disabled={saving}>{saving ? "Guardando..." : "Crear sorteo"}</button>
          </div>
        </div>
      </div>
    );
  }

  // ── Detail view ──
  if (view === "detail" && selected) {
    const totalTickets = entries.reduce((s, e) => s + e.tickets_total, 0);
    return (
      <div className="admin-section">
        {raffle && <RaffleModal entries={entries} onClose={() => setRaffle(false)} />}
        {addModal && (
          <AddParticipantModal
            giveawayId={selected.id}
            actions={actions}
            onClose={() => setAddModal(false)}
            onSaved={() => { setAddModal(false); loadEntries(selected.id); }}
          />
        )}

        <div className="admin-section-header">
          <h2>{selected.title}</h2>
          <button className="btn btn-secondary" onClick={() => setView("list")}>← Volver</button>
        </div>

        <div className="gw-detail-grid">
          <div className="admin-form-card">
            <p style={{ margin: 0, color: "var(--color-text-soft)", fontSize: "0.85rem" }}>Estado</p>
            <p style={{ margin: "0.25rem 0 0.75rem", fontWeight: 600 }}>{selected.active ? "🟢 Activo" : "🔴 Inactivo"}</p>
            {selected.prize && <><p style={{ margin: 0, color: "var(--color-text-soft)", fontSize: "0.85rem" }}>Premio</p><p style={{ margin: "0.25rem 0 0.75rem" }}>{selected.prize}</p></>}
            {selected.ends_at && <><p style={{ margin: 0, color: "var(--color-text-soft)", fontSize: "0.85rem" }}>Fecha límite</p><p style={{ margin: "0.25rem 0 0.75rem" }}>{selected.ends_at}</p></>}
            {selected.winner_name && <><p style={{ margin: 0, color: "var(--color-text-soft)", fontSize: "0.85rem" }}>Ganador</p><p style={{ margin: "0.25rem 0 0.75rem", fontWeight: 700, color: "#f59e0b" }}>🏆 {selected.winner_name}</p></>}
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              <button className="btn btn-secondary btn-sm" onClick={() => toggleActive(selected)}>{selected.active ? "Desactivar" : "Activar"}</button>
              <button className="btn-danger btn-sm" onClick={() => deleteGiveaway(selected.id)}>Eliminar</button>
            </div>
          </div>

          <div className="admin-form-card">
            <h3 style={{ marginTop: 0 }}>Acciones</h3>
            {actions.length === 0 && <p style={{ color: "var(--color-text-soft)", fontSize: "0.85rem" }}>Sin acciones definidas.</p>}
            {actions.map(a => (
              <div key={a.id} className="buy-vendor-item">
                <span>{a.icon}</span>
                <span style={{ flex: 1 }}>{a.label}</span>
                <span className="buy-vendor-price">{a.tickets} ticket{a.tickets !== 1 ? "s" : ""}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="admin-form-card" style={{ marginTop: "1rem" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "1rem", flexWrap: "wrap", gap: "0.5rem" }}>
            <h3 style={{ margin: 0 }}>Participantes ({entries.length}) · {totalTickets} tickets totales</h3>
            <div style={{ display: "flex", gap: "0.5rem" }}>
              <button className="btn btn-secondary" onClick={() => setAddModal(true)}>+ Agregar participante</button>
              {entries.length > 0 && (
                <button className="btn btn-primary" onClick={() => setRaffle(true)}>🎲 Realizar sorteo</button>
              )}
            </div>
          </div>

          {entries.length === 0 ? (
            <div style={{ textAlign: "center", padding: "2rem", color: "var(--color-text-soft)" }}>
              <p>Aún no hay participantes.</p>
              <button className="btn btn-secondary" style={{ marginTop: "0.5rem" }} onClick={() => setAddModal(true)}>+ Agregar el primero</button>
            </div>
          ) : (
            <div className="gw-entries-table">
              <div className="gw-entries-header" style={{ gridTemplateColumns: "2fr 1.5fr 2fr 70px auto auto" }}>
                <span>Nombre</span><span>Instagram</span><span>Email</span>
                <span style={{ textAlign: "right" }}>Tickets</span>
                {!selected.winner_name && <span></span>}
                <span></span>
              </div>
              {entries.map(e => (
                <div key={e.id} className={`gw-entry-row${selected.winner_entry === e.id ? " gw-winner-row" : ""}`} style={{ gridTemplateColumns: "2fr 1.5fr 2fr 70px auto auto" }}>
                  <span>{selected.winner_entry === e.id ? "🏆 " : ""}{e.name}</span>
                  <span style={{ fontSize: "0.82rem" }}>{e.instagram_handle ? `@${e.instagram_handle}` : "—"}</span>
                  <span style={{ fontSize: "0.8rem" }}>{e.email || "—"}</span>
                  <span style={{ textAlign: "right", fontWeight: 600 }}>{e.tickets_total}</span>
                  {!selected.winner_name && (
                    <button className="btn btn-secondary" style={{ padding: "0.2rem 0.5rem", fontSize: "0.75rem", whiteSpace: "nowrap" }} onClick={() => saveWinner(e)}>
                      Marcar ganador
                    </button>
                  )}
                  <button className="buy-vendor-remove" title="Eliminar participante" onClick={() => deleteEntry(e.id)}>✕</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // ── List ──
  return (
    <div className="admin-section">
      <div className="admin-section-header">
        <h2>Sorteos / Giveaways</h2>
        <button className="btn btn-primary" onClick={() => { setForm(EMPTY_GIVEAWAY); setActions([]); setView("new"); }}>+ Nuevo sorteo</button>
      </div>
      {giveaways.length === 0 ? (
        <div style={{ textAlign: "center", padding: "3rem", color: "var(--color-text-soft)" }}>
          <p style={{ fontSize: "2rem" }}>🎲</p><p>No hay sorteos todavía.</p>
        </div>
      ) : (
        <div className="sn-grid">
          {giveaways.map(gw => (
            <div key={gw.id} className="sn-card card">
              <div className="sn-card-header">
                <span className="sn-type-icon">{gw.active ? "🟢" : "🔴"}</span>
                <h3 className="sn-card-title">{gw.title}</h3>
                <div style={{ display: "flex", gap: "0.35rem", marginLeft: "auto" }}>
                  <button className="btn btn-secondary" style={{ padding: "0.25rem 0.6rem", fontSize: "0.78rem" }} onClick={() => openDetail(gw)}>Ver</button>
                </div>
              </div>
              {gw.prize && <p className="sn-card-content">🏆 {gw.prize}</p>}
              {gw.winner_name && <p style={{ margin: "0.5rem 0 0", fontSize: "0.85rem", color: "#f59e0b", fontWeight: 600 }}>Ganador: {gw.winner_name}</p>}
              <p className="sn-card-date">{gw.ends_at ? `Hasta: ${gw.ends_at}` : gw.created_at?.split("T")[0]}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
