import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { supabase } from "../lib/supabase";
import { useCurrentClient } from "../hooks/useCurrentClient";

// ── Flip 7 config ─────────────────────────────────────────────────────────────
const FLIP7 = {
  name: "Flip 7",
  icon: "🃏",
  gameType: "cards",
  maxPlayers: 8,
  winTarget: 200,
  numberCards: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  bonusCards: [
    { id: "plus2",  label: "+2",  points: 2 },
    { id: "plus4",  label: "+4",  points: 4 },
    { id: "plus6",  label: "+6",  points: 6 },
    { id: "plus8",  label: "+8",  points: 8 },
    { id: "plus10", label: "+10", points: 10 },
  ],
  hasMultiplier: true,
  flip7Bonus: 15,
  specialCards: [
    { id: "flip3",  label: "Flip 3",    icon: "🔄" },
    { id: "freeze", label: "Freeze",    icon: "🧊" },
    { id: "second", label: "2da Oport.",icon: "🛡️" },
  ],
};

// ── Skull King config ─────────────────────────────────────────────────────────
const SKULL_KING = {
  name: "Skull King",
  icon: "💀",
  gameType: "bid",
  maxPlayers: 6,
  winTarget: null,
  totalRounds: 10,
  bonuses: [
    { id: "sk_mermaid", label: "SK capturado por Sirena", icon: "🧜‍♀️", points: 40, type: "toggle" },
    { id: "sk_pirate",  label: "Piratas cap. por SK",     icon: "🏴‍☠️", points: 30, type: "counter" },
  ],
  extendedBonuses: [
    { id: "black14", label: "Cartas 14 negras", icon: "⚫", points: 10, type: "counter" },
  ],
};

const GAMES = { flip7: FLIP7, "skull-king": SKULL_KING };

const PLAYER_COLORS = ["#f59e0b","#ef4444","#3b82f6","#10b981","#8b5cf6","#ec4899","#f97316","#06b6d4"];

// ── Round state init ──────────────────────────────────────────────────────────
function initRoundState(playerCount, game) {
  if (game.gameType === "bid") {
    return Array.from({ length: playerCount }, () => ({ bid: 0, won: 0, bonuses: {} }));
  }
  return Array.from({ length: playerCount }, () => ({
    cards: [], bonus: {}, x2: false, specials: [], busted: false,
  }));
}

// ── Scoring ───────────────────────────────────────────────────────────────────
function calcPoints(state, game, roundNumber = 1) {
  if (game.gameType === "bid") {
    const { bid, won, bonuses } = state;
    const madeBid = bid === 0 ? won === 0 : bid === won;
    let base;
    if (bid === 0) {
      base = won === 0 ? 10 * roundNumber : -10 * roundNumber;
    } else {
      base = bid === won ? 20 * bid : -10 * Math.abs(bid - won);
    }
    let bonus = 0;
    if (madeBid) {
      if (bonuses?.sk_mermaid) bonus += 40;
      bonus += (bonuses?.sk_pirate ?? 0) * 30;
      bonus += (bonuses?.black14 ?? 0) * 10;
    }
    return base + bonus;
  }

  // Flip 7
  if (state.busted) return 0;
  const numSum   = state.cards.reduce((s, c) => s + c, 0);
  const bonusSum = Object.entries(state.bonus ?? {}).reduce((s, [id, cnt]) => {
    const card = game.bonusCards?.find(b => b.id === id);
    return s + (card?.points ?? 0) * cnt;
  }, 0);
  const isFlip7 = new Set(state.cards).size === 7 && state.cards.length === 7;
  const base    = (numSum + bonusSum) * (state.x2 ? 2 : 1);
  return base + (isFlip7 ? (game.flip7Bonus ?? 0) : 0);
}

function flip7Formula(state, game) {
  if (state.busted) return "✕ Eliminado";
  const numSum   = state.cards.reduce((s, c) => s + c, 0);
  const bonusSum = Object.entries(state.bonus ?? {}).reduce((s, [id, cnt]) => {
    const card = game.bonusCards?.find(b => b.id === id);
    return s + (card?.points ?? 0) * cnt;
  }, 0);
  const isFlip7 = new Set(state.cards).size === 7 && state.cards.length === 7;
  let f = `${numSum}`;
  if (bonusSum > 0) f += `+${bonusSum}`;
  if (state.x2) f = `(${f}) ×2`;
  if (isFlip7) f += ` +${game.flip7Bonus}🎉`;
  return f;
}

// ── Storage ───────────────────────────────────────────────────────────────────
const LS_KEY = "dado_tracker_session";
function saveLocal(s) { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch {} }
function loadLocal()  { try { return JSON.parse(localStorage.getItem(LS_KEY) ?? "null"); } catch { return null; } }
function clearLocal() { try { localStorage.removeItem(LS_KEY); } catch {} }

// ── Stepper ───────────────────────────────────────────────────────────────────
function Stepper({ value, min, max, onChange, disabled }) {
  return (
    <div className="sk-stepper">
      <button type="button" onClick={() => onChange(Math.max(min, value - 1))} disabled={disabled || value <= min}>−</button>
      <span className="sk-stepper-val">{value}</span>
      <button type="button" onClick={() => onChange(Math.min(max, value + 1))} disabled={disabled || value >= max}>+</button>
    </div>
  );
}

// ── BonusCounter (Flip 7) ─────────────────────────────────────────────────────
function BonusCounter({ card, count, onChange, disabled }) {
  return (
    <div className="score-bonus-item">
      {count > 0 && (
        <button className="score-bonus-minus" onClick={() => onChange(count - 1)} disabled={disabled} type="button">−</button>
      )}
      <span className={`score-bonus-chip${count > 0 ? " active" : ""}`}>{card.label}</span>
      {count > 0 && <span className="score-bonus-count">×{count}</span>}
      <button className="score-bonus-plus" onClick={() => onChange(count + 1)} disabled={disabled} type="button">+</button>
    </div>
  );
}

// ── Skull King player column ──────────────────────────────────────────────────
function SkullKingPlayerColumn({ player, state, onChange, game, roundDone, roundNumber, extended }) {
  const { bid, won, bonuses } = state;
  const madeBid   = bid === 0 ? won === 0 : bid === won;
  const pts       = calcPoints(state, game, roundNumber);
  const allBonuses = [...(game.bonuses ?? []), ...(extended ? (game.extendedBonuses ?? []) : [])];

  function setBid(v)       { onChange({ ...state, bid: v }); }
  function setWon(v)       { onChange({ ...state, won: v }); }
  function setBonus(id, v) { onChange({ ...state, bonuses: { ...bonuses, [id]: v } }); }

  const statusColor = !roundDone ? "var(--color-border)" : madeBid ? "#10b981" : "#ef4444";
  const statusLabel = madeBid ? "✅" : "✕";

  return (
    <div className={`score-player-col sk-player-col${roundDone ? (madeBid ? " sk-made" : " sk-missed") : ""}`}
         style={{ borderTop: `3px solid ${player.color}` }}>
      <div className="score-player-header" style={{ background: player.color }}>
        <span className="score-player-name">{player.name}</span>
        <span className="score-player-pts">{roundDone ? (pts >= 0 ? `+${pts}` : pts) : pts}</span>
      </div>

      {!roundDone ? (
        <div className="sk-inputs">
          <div className="sk-input-row">
            <label>Aposté</label>
            <Stepper value={bid} min={0} max={roundNumber} onChange={setBid} />
          </div>
          <div className="sk-input-row">
            <label>Gané</label>
            <Stepper value={won} min={0} max={roundNumber} onChange={setWon} />
          </div>

          {allBonuses.length > 0 && (
            <div className="sk-bonus-section">
              <span className="sk-bonus-label">Bonus</span>
              {allBonuses.map(b => (
                <div key={b.id} className="sk-bonus-row">
                  <span>{b.icon} {b.label}</span>
                  {b.type === "toggle" ? (
                    <button
                      type="button"
                      className={`sk-bonus-toggle${bonuses[b.id] ? " active" : ""}`}
                      onClick={() => setBonus(b.id, !bonuses[b.id])}
                    >
                      {bonuses[b.id] ? `✓ +${b.points}` : `+${b.points}`}
                    </button>
                  ) : (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}>
                      <Stepper value={bonuses[b.id] ?? 0} min={0} max={10} onChange={v => setBonus(b.id, v)} />
                      {(bonuses[b.id] ?? 0) > 0 && (
                        <span style={{ fontSize: "0.75rem", color: "#10b981", fontWeight: 700 }}>
                          +{(bonuses[b.id] ?? 0) * b.points}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          <div className="sk-result-preview" style={{ color: madeBid ? "#10b981" : "#ef4444" }}>
            {bid === won && bid === 0
              ? `✅ Cero exacto → +${10 * roundNumber}`
              : madeBid
                ? `✅ ${bid}/${won} → +${20 * bid}${pts > 20 * bid ? ` +${pts - 20 * bid} bonus` : ""}`
                : bid === 0 && won > 0
                  ? `✕ Rompiste el cero → −${10 * roundNumber}`
                  : `✕ ${bid} apostadas, ${won} ganadas → −${10 * Math.abs(bid - won)}`}
          </div>
        </div>
      ) : (
        <div className="sk-round-done">
          <span style={{ fontSize: "1.5rem" }}>{statusLabel}</span>
          <div style={{ fontSize: "0.82rem", color: "var(--color-text-soft)" }}>
            {bid} apostadas · {won} ganadas
          </div>
          {Object.entries(bonuses ?? {}).some(([, v]) => v && v !== 0) && (
            <div style={{ fontSize: "0.78rem", color: "#f59e0b" }}>
              {allBonuses.filter(b => bonuses[b.id]).map(b => `${b.icon} +${b.type === "toggle" ? b.points : (bonuses[b.id] * b.points)}`).join("  ")}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ── Flip 7 player column ──────────────────────────────────────────────────────
function Flip7PlayerColumn({ player, state, onChange, game, roundDone }) {
  const { cards, bonus, x2, specials, busted } = state;
  const hasDuplicate = cards.length !== new Set(cards).size;
  const isFlip7  = !busted && new Set(cards).size === 7 && cards.length === 7;
  const pts      = calcPoints(state, game);
  const formula  = flip7Formula(state, game);
  const cardCounts = cards.reduce((acc, c) => { acc[c] = (acc[c] ?? 0) + 1; return acc; }, {});

  function toggleNumber(n) {
    if (busted) return;
    const idx = cards.indexOf(n);
    onChange({ ...state, cards: idx === -1 ? [...cards, n] : cards.filter((_, i) => i !== idx) });
  }
  function setBonus(id, cnt) { onChange({ ...state, bonus: { ...bonus, [id]: Math.max(0, cnt) } }); }
  function toggleSpecial(id) {
    if (busted) return;
    const has = specials.includes(id);
    onChange({ ...state, specials: has ? specials.filter(s => s !== id) : [...specials, id] });
  }
  function toggleBust() {
    if (!busted) onChange({ ...state, busted: true, cards: [], bonus: {}, x2: false, specials: [] });
    else onChange({ ...state, busted: false });
  }

  return (
    <div className={`score-player-col${busted ? " busted" : ""}${isFlip7 ? " flip7-winner" : ""}`}>
      <div className="score-player-header" style={{ background: player.color }}>
        <span className="score-player-name">{player.name}</span>
        <div style={{ textAlign: "right" }}>
          <span className="score-player-pts">{pts}</span>
          {!roundDone && !busted && (cards.length > 0 || Object.values(bonus ?? {}).some(v => v > 0) || x2 || isFlip7) && (
            <div className="score-formula">{formula}</div>
          )}
        </div>
      </div>

      {isFlip7 && !roundDone && (
        <div className="score-flip7-banner">🎉 ¡FLIP 7! +{game.flip7Bonus}</div>
      )}

      {!roundDone && (
        <>
          <div className="score-cards-grid">
            {game.numberCards.map(n => (
              <button key={n} type="button"
                className={`score-card-chip${cards.includes(n) ? " selected" : ""}${cardCounts[n] > 1 ? " duplicate" : ""}`}
                onClick={() => toggleNumber(n)}>
                {n}
              </button>
            ))}
          </div>

          {game.bonusCards?.length > 0 && (
            <div className="score-bonus-row">
              {game.bonusCards.map(bc => (
                <BonusCounter key={bc.id} card={bc} count={bonus[bc.id] ?? 0}
                  onChange={cnt => setBonus(bc.id, cnt)} disabled={busted} />
              ))}
            </div>
          )}

          <div className="score-specials-row">
            {game.hasMultiplier && (
              <button type="button"
                className={`score-special-chip multiplier${x2 ? " selected" : ""}`}
                onClick={() => !busted && onChange({ ...state, x2: !x2 })}>
                ×2
              </button>
            )}
            {game.specialCards.map(s => (
              <button key={s.id} type="button"
                className={`score-special-chip${specials.includes(s.id) ? " selected" : ""}`}
                onClick={() => toggleSpecial(s.id)}>
                {s.icon} {s.label}
              </button>
            ))}
          </div>

          {hasDuplicate && !busted && (
            <p className="score-dup-warning">⚠️ Carta duplicada — ¿eliminado?</p>
          )}

          <button type="button"
            className={`score-bust-btn${busted ? " active" : ""}`}
            onClick={toggleBust}>
            {busted ? "✕ Eliminado" : "Marcar eliminado"}
          </button>
        </>
      )}

      {roundDone && (
        <div className="score-round-summary">
          {busted ? (
            <span className="score-busted-label">✕ Eliminado</span>
          ) : (
            <>
              <div className="score-cards-mini">
                {cards.map((c, i) => <span key={i} className="score-card-mini">{c}</span>)}
                {Object.entries(bonus ?? {}).flatMap(([id, cnt]) => {
                  const bc = game.bonusCards?.find(b => b.id === id);
                  return bc && cnt > 0 ? Array.from({ length: cnt }, (_, i) => (
                    <span key={`${id}-${i}`} className="score-card-mini bonus">{bc.label}</span>
                  )) : [];
                })}
                {x2 && <span className="score-card-mini multiplier">×2</span>}
              </div>
              <span className="score-round-pts">+{pts}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ScoreTrackerPage({ onDashboard }) {
  const { session } = useCurrentClient();
  const [phase, setPhase]             = useState("setup");
  const [gameKey, setGameKey]         = useState("flip7");
  const [playerCount, setPlayerCount] = useState(2);
  const [playerNames, setPlayerNames] = useState(["", ""]);
  const [extended, setExtended]       = useState(false); // Skull King expansion
  const [players, setPlayers]         = useState([]);
  const [rounds, setRounds]           = useState([]);
  const [roundState, setRoundState]   = useState([]);
  const [sessionId, setSessionId]     = useState(null);
  const [history, setHistory]         = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const game = GAMES[gameKey];

  useEffect(() => {
    const local = loadLocal();
    if (local?.phase === "playing") {
      setPlayers(local.players);
      setRounds(local.rounds);
      setRoundState(local.roundState ?? initRoundState(local.players.length, GAMES[local.gameKey ?? "flip7"]));
      setGameKey(local.gameKey ?? "flip7");
      setExtended(local.extended ?? false);
      setSessionId(local.sessionId ?? null);
      setPhase("playing");
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    supabase.from("game_sessions")
      .select("id, game_name, players, rounds, winner, created_at, finished")
      .eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(10)
      .then(({ data }) => setHistory(data ?? []));
  }, [session]);

  const totals = players.map((_, pi) =>
    rounds.reduce((sum, r) => sum + (r.scores[pi]?.points ?? 0), 0)
  );
  const leader = totals.length > 0 ? totals.indexOf(Math.max(...totals)) : -1;

  async function upsertSession(newRounds, finished = false, winner = null) {
    if (!session) return null;
    const payload = { game_name: gameKey, players, rounds: newRounds, finished, winner, updated_at: new Date().toISOString() };
    if (sessionId) {
      await supabase.from("game_sessions").update(payload).eq("id", sessionId);
      return sessionId;
    }
    const { data } = await supabase.from("game_sessions")
      .insert({ ...payload, user_id: session.user.id }).select("id").single();
    if (data?.id) setSessionId(data.id);
    return data?.id ?? null;
  }

  function handlePlayerCountChange(n) {
    setPlayerCount(n);
    setPlayerNames(prev => { const next = [...prev]; while (next.length < n) next.push(""); return next.slice(0, n); });
  }

  function startGame() {
    const p = playerNames.map((name, i) => ({ name: name.trim() || `Jugador ${i + 1}`, color: PLAYER_COLORS[i] }));
    const rs = initRoundState(p.length, game);
    setPlayers(p); setRounds([]); setRoundState(rs); setSessionId(null);
    setPhase("playing");
    saveLocal({ phase: "playing", gameKey, players: p, rounds: [], roundState: rs, sessionId: null, extended });
  }

  function updateRoundState(playerIdx, state) {
    setRoundState(prev => { const next = [...prev]; next[playerIdx] = state; return next; });
  }

  async function confirmRound() {
    const roundNumber = rounds.length + 1;
    const scores = roundState.map(s => ({
      ...s,
      points: calcPoints(s, game, roundNumber),
    }));
    const newRounds = [...rounds, { scores }];
    const newTotals = players.map((_, pi) => newRounds.reduce((sum, r) => sum + (r.scores[pi]?.points ?? 0), 0));

    const isSkKing  = game.gameType === "bid";
    const finished  = isSkKing
      ? newRounds.length >= game.totalRounds
      : newTotals.some(t => t >= (game.winTarget ?? Infinity));
    const winnerName = finished ? players[newTotals.indexOf(Math.max(...newTotals))].name : null;

    setRounds(newRounds);
    const next = initRoundState(players.length, game);
    setRoundState(next);

    const sid = await upsertSession(newRounds, finished, winnerName);
    saveLocal({ phase: finished ? "finished" : "playing", gameKey, players, rounds: newRounds, roundState: next, sessionId: sid, extended });

    if (finished) {
      setPhase("finished");
      clearLocal();
      if (session) {
        const { data } = await supabase.from("game_sessions")
          .select("id, game_name, players, rounds, winner, created_at, finished")
          .eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(10);
        setHistory(data ?? []);
      }
    }
  }

  function abandonGame() {
    if (!confirm("¿Abandonar la partida actual? Se perderá el progreso.")) return;
    clearLocal(); setPhase("setup"); setRounds([]); setPlayers([]); setSessionId(null);
  }

  function newGame() {
    clearLocal(); setPhase("setup");
    setPlayerNames(players.map(p => p.name)); setPlayerCount(players.length);
  }

  // ── Setup ──────────────────────────────────────────────────────────────────
  if (phase === "setup") {
    const isSkKing = game.gameType === "bid";
    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page">
          <div className="tracker-setup-card card">
            <h1 className="tracker-setup-title">🎯 Contador de puntos</h1>
            <p className="tracker-setup-sub">Lleva el marcador de tus partidas</p>

            <div className="form-group">
              <label>Juego</label>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                {Object.entries(GAMES).map(([k, g]) => (
                  <button key={k} type="button" className={`filter-chip${gameKey === k ? " active" : ""}`}
                    onClick={() => { setGameKey(k); setPlayerCount(Math.min(playerCount, g.maxPlayers)); }}>
                    {g.icon} {g.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Cantidad de jugadores</label>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                {[2,3,4,5,6,...(game.maxPlayers > 6 ? [7,8] : [])].map(n => (
                  <button key={n} type="button" className={`filter-chip${playerCount === n ? " active" : ""}`}
                    onClick={() => handlePlayerCountChange(n)}>{n}</button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Nombres de jugadores</label>
              <div className="tracker-names-grid">
                {Array.from({ length: playerCount }, (_, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: PLAYER_COLORS[i], flexShrink: 0 }} />
                    <input value={playerNames[i] ?? ""} placeholder={`Jugador ${i + 1}`}
                      onChange={e => setPlayerNames(prev => { const n = [...prev]; n[i] = e.target.value; return n; })} />
                  </div>
                ))}
              </div>
            </div>

            {isSkKing && (
              <div className="form-group">
                <label style={{ display: "flex", alignItems: "center", gap: "0.6rem", cursor: "pointer" }}>
                  <input type="checkbox" checked={extended} onChange={e => setExtended(e.target.checked)}
                    style={{ width: 16, height: 16, accentColor: "var(--color-primary)" }} />
                  <span>Con expansión (Kraken, Ballena Blanca, cartas 14 negras)</span>
                </label>
              </div>
            )}

            <p style={{ fontSize: "0.82rem", color: "var(--color-text-soft)", marginBottom: "1.5rem" }}>
              {isSkKing
                ? `${game.totalRounds} rondas · Gana quien tenga más puntos al final`
                : `Meta: ${game.winTarget} pts · Cartas 0–12 · 7 únicas = +${game.flip7Bonus} bonus`}
            </p>

            {!session && (
              <p className="tracker-login-hint">💡 <strong>Iniciá sesión</strong> para guardar el historial de tus partidas.</p>
            )}

            <button className="btn btn-primary" style={{ width: "100%", padding: "0.9rem", fontSize: "1rem" }} onClick={startGame}>
              🎲 Iniciar partida
            </button>

            {session && history.length > 0 && (
              <div style={{ marginTop: "1.5rem" }}>
                <button className="btn btn-secondary" style={{ width: "100%", fontSize: "0.85rem" }}
                  onClick={() => setShowHistory(h => !h)}>
                  {showHistory ? "▴" : "▾"} Historial ({history.length})
                </button>
                {showHistory && (
                  <div className="tracker-history">
                    {history.map(s => (
                      <div key={s.id} className="tracker-history-row">
                        <div>
                          <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{GAMES[s.game_name]?.icon ?? "🎲"} {GAMES[s.game_name]?.name ?? s.game_name}</span>
                          <span style={{ marginLeft: "0.5rem", color: "var(--color-text-soft)", fontSize: "0.8rem" }}>{s.created_at?.split("T")[0]}</span>
                        </div>
                        <p style={{ margin: "0.15rem 0 0", fontSize: "0.8rem", color: "var(--color-text-soft)" }}>
                          {(s.players ?? []).map(p => p.name).join(", ")} · {(s.rounds ?? []).length} rondas{s.winner ? ` · 🏆 ${s.winner}` : ""}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        <Footer />
      </>
    );
  }

  // ── Playing ────────────────────────────────────────────────────────────────
  if (phase === "playing") {
    const roundNumber = rounds.length + 1;
    const isSkKing   = game.gameType === "bid";
    const anyFlip7   = !isSkKing && roundState.some(s => !s.busted && new Set(s.cards).size === 7 && s.cards.length === 7);
    const roundLabel = isSkKing ? `Ronda ${roundNumber}/${game.totalRounds}` : `Ronda ${roundNumber}`;

    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page tracker-playing">

          <div className="tracker-header">
            <div>
              <span className="tracker-game-label">{game.icon} {game.name}</span>
              <span className="tracker-round-label">{roundLabel}</span>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: "0.8rem", padding: "0.3rem 0.7rem" }} onClick={abandonGame}>Abandonar</button>
          </div>

          <div className="tracker-scoreboard">
            {players.map((p, i) => (
              <div key={i} className={`tracker-score-pill${leader === i ? " leader" : ""}`} style={{ borderColor: p.color }}>
                <span className="tracker-score-pill-name" style={{ color: p.color }}>{p.name}</span>
                <span className="tracker-score-pill-total">{totals[i]}</span>
                {game.winTarget && (
                  <div className="tracker-score-progress">
                    <div style={{ width: `${Math.min((totals[i] / game.winTarget) * 100, 100)}%`, background: p.color }} />
                  </div>
                )}
                {isSkKing && (
                  <div className="tracker-score-progress">
                    <div style={{ width: `${Math.min((roundNumber / game.totalRounds) * 100, 100)}%`, background: p.color, opacity: 0.4 }} />
                  </div>
                )}
              </div>
            ))}
            <span style={{ fontSize: "0.75rem", color: "var(--color-text-soft)", alignSelf: "center", whiteSpace: "nowrap" }}>
              {game.winTarget ? `Meta: ${game.winTarget}` : `${game.totalRounds} rondas`}
            </span>
          </div>

          {rounds.length > 0 && (
            <div className="tracker-round-history">
              {rounds.slice(-3).map((r, ri) => (
                <div key={ri} className="tracker-history-pill">
                  <span style={{ fontWeight: 700, color: "var(--color-text-soft)", fontSize: "0.72rem" }}>
                    R{rounds.length - (Math.min(rounds.length, 3) - 1 - ri)}
                  </span>
                  {r.scores.map((s, pi) => (
                    <span key={pi} style={{ color: players[pi]?.color, fontSize: "0.78rem" }}>
                      {isSkKing ? (s.points >= 0 ? `+${s.points}` : s.points) : (s.busted ? "✕" : `+${s.points}`)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div className="tracker-columns">
            {players.map((p, i) =>
              isSkKing ? (
                <SkullKingPlayerColumn
                  key={i} player={p}
                  state={roundState[i] ?? { bid: 0, won: 0, bonuses: {} }}
                  onChange={s => updateRoundState(i, s)}
                  game={game} roundDone={false}
                  roundNumber={roundNumber} extended={extended}
                />
              ) : (
                <Flip7PlayerColumn
                  key={i} player={p}
                  state={roundState[i] ?? { cards: [], bonus: {}, x2: false, specials: [], busted: false }}
                  onChange={s => updateRoundState(i, s)}
                  game={game} roundDone={false}
                />
              )
            )}
          </div>

          <div className="tracker-confirm-row">
            <button
              className={`btn${anyFlip7 ? " btn-flip7" : " btn-primary"}`}
              style={{ flex: 1, padding: "0.9rem", fontSize: "1rem" }}
              onClick={confirmRound}
            >
              {anyFlip7 ? "🎉 ¡FLIP 7! — Confirmar ronda" : `✅ Confirmar ronda ${roundNumber}`}
            </button>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  // ── Finished ───────────────────────────────────────────────────────────────
  if (phase === "finished") {
    const sorted = [...players.map((p, i) => ({ ...p, total: totals[i], idx: i }))].sort((a, b) => b.total - a.total);
    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page">
          <div className="tracker-setup-card card">
            <div style={{ textAlign: "center", marginBottom: "1.5rem" }}>
              <p style={{ fontSize: "3rem", margin: 0 }}>🏆</p>
              <h2 style={{ margin: "0.5rem 0 0.25rem" }}>¡{sorted[0].name} ganó!</h2>
              <p style={{ color: "var(--color-text-soft)", fontSize: "0.9rem" }}>con {sorted[0].total} puntos en {rounds.length} rondas</p>
              {session && <p style={{ fontSize: "0.82rem", color: "#10b981", marginTop: "0.25rem" }}>✅ Partida guardada en tu historial</p>}
            </div>

            <div className="tracker-final-scores">
              {sorted.map((p, rank) => (
                <div key={p.idx} className="tracker-final-row" style={{ borderLeft: `4px solid ${p.color}` }}>
                  <span className="tracker-final-rank">#{rank + 1}</span>
                  <span className="tracker-final-name">{p.name}</span>
                  <span className="tracker-final-total" style={{ color: p.color }}>{p.total} pts</span>
                </div>
              ))}
            </div>

            <details style={{ marginTop: "1rem" }}>
              <summary style={{ cursor: "pointer", fontSize: "0.85rem", color: "var(--color-text-soft)", userSelect: "none" }}>
                Ver detalle por ronda
              </summary>
              <div className="tracker-breakdown">
                {rounds.map((r, ri) => (
                  <div key={ri} className="tracker-breakdown-row">
                    <span style={{ fontWeight: 700, fontSize: "0.8rem", color: "var(--color-text-soft)" }}>R{ri + 1}</span>
                    {r.scores.map((s, pi) => (
                      <span key={pi} style={{ color: players[pi]?.color, fontSize: "0.82rem" }}>
                        {players[pi]?.name}: {game.gameType === "bid"
                          ? (s.points >= 0 ? `+${s.points}` : s.points)
                          : (s.busted ? "✕" : `+${s.points}`)}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </details>

            <div style={{ display: "flex", gap: "0.75rem", marginTop: "1.5rem" }}>
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={newGame}>Nueva partida</button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { clearLocal(); setPhase("setup"); }}>Cambiar jugadores</button>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return null;
}
