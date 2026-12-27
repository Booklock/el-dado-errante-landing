import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import { supabase } from "../lib/supabase";
import { useCurrentClient } from "../hooks/useCurrentClient";

// ── Flip 7 config ─────────────────────────────────────────────────────────────
const FLIP7 = {
  name: "Flip 7",
  icon: "🃏",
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
  hasMultiplier: true,  // ×2 card
  flip7Bonus: 15,       // bonus for 7 unique number cards
  specialCards: [
    { id: "flip3",  label: "Flip 3",    icon: "🔄" },
    { id: "freeze", label: "Freeze",    icon: "🧊" },
    { id: "second", label: "2da Oport.",icon: "🛡️" },
  ],
};

const GAMES = { flip7: FLIP7 };

const PLAYER_COLORS = ["#f59e0b","#ef4444","#3b82f6","#10b981","#8b5cf6","#ec4899","#f97316","#06b6d4"];

function initRoundState(playerCount) {
  return Array.from({ length: playerCount }, () => ({
    cards: [], bonus: {}, x2: false, specials: [], busted: false,
  }));
}

// ── Scoring ───────────────────────────────────────────────────────────────────
function calcPoints(state, game) {
  if (state.busted) return 0;
  const numSum  = state.cards.reduce((s, c) => s + c, 0);
  const bonusSum = Object.entries(state.bonus ?? {}).reduce((s, [id, cnt]) => {
    const card = game.bonusCards?.find(b => b.id === id);
    return s + (card?.points ?? 0) * cnt;
  }, 0);
  const isFlip7  = new Set(state.cards).size === 7 && state.cards.length === 7;
  const base     = (numSum + bonusSum) * (state.x2 ? 2 : 1);
  return base + (isFlip7 ? (game.flip7Bonus ?? 0) : 0);
}

function scoreFormula(state, game) {
  if (state.busted) return "✕ Eliminado";
  const numSum  = state.cards.reduce((s, c) => s + c, 0);
  const bonusSum = Object.entries(state.bonus ?? {}).reduce((s, [id, cnt]) => {
    const card = game.bonusCards?.find(b => b.id === id);
    return s + (card?.points ?? 0) * cnt;
  }, 0);
  const isFlip7  = new Set(state.cards).size === 7 && state.cards.length === 7;
  const parts = [];
  if (numSum > 0 || state.cards.length > 0) parts.push(`${numSum}`);
  if (bonusSum > 0) parts.push(`+${bonusSum}`);
  let formula = parts.join(" ") || "0";
  if (state.x2) formula = `(${formula.replace(/^\+/, "")}) ×2`;
  if (isFlip7) formula += ` +${game.flip7Bonus}🎉`;
  return formula;
}

// ── Storage ───────────────────────────────────────────────────────────────────
const LS_KEY = "dado_tracker_session";
function saveLocal(s)  { try { localStorage.setItem(LS_KEY, JSON.stringify(s)); } catch {} }
function loadLocal()   { try { return JSON.parse(localStorage.getItem(LS_KEY) ?? "null"); } catch { return null; } }
function clearLocal()  { try { localStorage.removeItem(LS_KEY); } catch {} }

// ── BonusCounter ──────────────────────────────────────────────────────────────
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

// ── PlayerColumn ──────────────────────────────────────────────────────────────
function PlayerColumn({ player, state, onChange, game, roundDone }) {
  const { cards, bonus, x2, specials, busted } = state;
  const hasDuplicate = cards.length !== new Set(cards).size;
  const isFlip7 = !busted && new Set(cards).size === 7 && cards.length === 7;
  const pts = calcPoints(state, game);
  const formula = scoreFormula(state, game);
  const cardCounts = cards.reduce((acc, c) => { acc[c] = (acc[c] ?? 0) + 1; return acc; }, {});

  function toggleNumber(n) {
    if (busted) return;
    const idx = cards.indexOf(n);
    const next = idx === -1 ? [...cards, n] : cards.filter((_, i) => i !== idx);
    onChange({ ...state, cards: next });
  }

  function setBonus(id, cnt) {
    onChange({ ...state, bonus: { ...bonus, [id]: Math.max(0, cnt) } });
  }

  function toggleSpecial(id) {
    if (busted) return;
    const has = specials.includes(id);
    onChange({ ...state, specials: has ? specials.filter(s => s !== id) : [...specials, id] });
  }

  function toggleBust() {
    if (!busted) {
      onChange({ ...state, busted: true, cards: [], bonus: {}, x2: false, specials: [] });
    } else {
      onChange({ ...state, busted: false });
    }
  }

  return (
    <div className={`score-player-col${busted ? " busted" : ""}${isFlip7 ? " flip7-winner" : ""}`}>
      <div className="score-player-header" style={{ background: player.color }}>
        <span className="score-player-name">{player.name}</span>
        <div style={{ textAlign: "right" }}>
          <span className="score-player-pts">{pts}</span>
          {!roundDone && !busted && (numSum(state) > 0 || bonusTotal(state, game) > 0 || x2 || isFlip7) && (
            <div className="score-formula">{formula}</div>
          )}
        </div>
      </div>

      {isFlip7 && !roundDone && (
        <div className="score-flip7-banner">🎉 ¡FLIP 7! +{game.flip7Bonus}</div>
      )}

      {!roundDone && (
        <>
          {/* Number cards */}
          <div className="score-cards-grid">
            {game.numberCards.map(n => (
              <button
                key={n}
                type="button"
                className={`score-card-chip${cards.includes(n) ? " selected" : ""}${cardCounts[n] > 1 ? " duplicate" : ""}`}
                onClick={() => toggleNumber(n)}
              >
                {n}
              </button>
            ))}
          </div>

          {/* Bonus cards (+2 ... +10) */}
          {game.bonusCards?.length > 0 && (
            <div className="score-bonus-row">
              {game.bonusCards.map(bc => (
                <BonusCounter
                  key={bc.id}
                  card={bc}
                  count={bonus[bc.id] ?? 0}
                  onChange={cnt => setBonus(bc.id, cnt)}
                  disabled={busted}
                />
              ))}
            </div>
          )}

          {/* ×2 multiplier + special action cards */}
          <div className="score-specials-row">
            {game.hasMultiplier && (
              <button
                type="button"
                className={`score-special-chip multiplier${x2 ? " selected" : ""}`}
                onClick={() => !busted && onChange({ ...state, x2: !x2 })}
              >
                ×2
              </button>
            )}
            {game.specialCards.map(s => (
              <button
                key={s.id}
                type="button"
                className={`score-special-chip${specials.includes(s.id) ? " selected" : ""}`}
                onClick={() => toggleSpecial(s.id)}
              >
                {s.icon} {s.label}
              </button>
            ))}
          </div>

          {hasDuplicate && !busted && (
            <p className="score-dup-warning">⚠️ Carta duplicada — ¿eliminado?</p>
          )}

          <button
            type="button"
            className={`score-bust-btn${busted ? " active" : ""}`}
            onClick={toggleBust}
          >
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
                {cards.length === 0 && <span style={{ color: "var(--color-text-soft)", fontSize: "0.8rem" }}>Sin cartas</span>}
              </div>
              <span className="score-round-pts">+{pts}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function numSum(state) { return state.cards.reduce((s, c) => s + c, 0); }
function bonusTotal(state, game) {
  return Object.entries(state.bonus ?? {}).reduce((s, [id, cnt]) => {
    const card = game.bonusCards?.find(b => b.id === id);
    return s + (card?.points ?? 0) * cnt;
  }, 0);
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function ScoreTrackerPage({ onDashboard }) {
  const { session } = useCurrentClient();
  const [phase, setPhase]           = useState("setup");
  const [gameKey, setGameKey]       = useState("flip7");
  const [playerCount, setPlayerCount] = useState(2);
  const [playerNames, setPlayerNames] = useState(["", ""]);
  const [players, setPlayers]       = useState([]);
  const [rounds, setRounds]         = useState([]);
  const [roundState, setRoundState] = useState([]);
  const [sessionId, setSessionId]   = useState(null);
  const [history, setHistory]       = useState([]);
  const [showHistory, setShowHistory] = useState(false);

  const game = GAMES[gameKey];

  useEffect(() => {
    const local = loadLocal();
    if (local?.phase === "playing") {
      setPlayers(local.players);
      setRounds(local.rounds);
      setRoundState(local.roundState ?? initRoundState(local.players.length));
      setGameKey(local.gameKey ?? "flip7");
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
    setPlayers(p); setRounds([]); setRoundState(initRoundState(p.length)); setSessionId(null);
    setPhase("playing");
    saveLocal({ phase: "playing", gameKey, players: p, rounds: [], roundState: initRoundState(p.length), sessionId: null });
  }

  function updateRoundState(playerIdx, state) {
    setRoundState(prev => { const next = [...prev]; next[playerIdx] = state; return next; });
  }

  async function confirmRound() {
    const scores = roundState.map(s => ({
      cards: s.cards, bonus: s.bonus ?? {}, x2: s.x2 ?? false,
      specials: s.specials, busted: s.busted,
      points: calcPoints(s, game),
    }));
    const newRounds = [...rounds, { scores }];
    const newTotals = players.map((_, pi) => newRounds.reduce((sum, r) => sum + (r.scores[pi]?.points ?? 0), 0));
    const finished  = newTotals.some(t => t >= game.winTarget);
    const winnerName = finished ? players[newTotals.indexOf(Math.max(...newTotals))].name : null;

    setRounds(newRounds);
    const next = initRoundState(players.length);
    setRoundState(next);

    const sid = await upsertSession(newRounds, finished, winnerName);
    saveLocal({ phase: finished ? "finished" : "playing", gameKey, players, rounds: newRounds, roundState: next, sessionId: sid });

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
    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page">
          <div className="tracker-setup-card card">
            <h1 className="tracker-setup-title">🎯 Contador de puntos</h1>
            <p className="tracker-setup-sub">Lleva el marcador de tus partidas</p>

            <div className="form-group">
              <label>Juego</label>
              <div style={{ display: "flex", gap: "0.5rem" }}>
                {Object.entries(GAMES).map(([k, g]) => (
                  <button key={k} type="button" className={`filter-chip${gameKey === k ? " active" : ""}`} onClick={() => setGameKey(k)}>
                    {g.icon} {g.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Cantidad de jugadores</label>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                {[2,3,4,5,6,7,8].map(n => (
                  <button key={n} type="button" className={`filter-chip${playerCount === n ? " active" : ""}`} onClick={() => handlePlayerCountChange(n)}>{n}</button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Nombres de jugadores</label>
              <div className="tracker-names-grid">
                {Array.from({ length: playerCount }, (_, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: PLAYER_COLORS[i], flexShrink: 0 }} />
                    <input value={playerNames[i] ?? ""} onChange={e => setPlayerNames(prev => { const n = [...prev]; n[i] = e.target.value; return n; })} placeholder={`Jugador ${i + 1}`} />
                  </div>
                ))}
              </div>
            </div>

            <p style={{ fontSize: "0.82rem", color: "var(--color-text-soft)", marginBottom: "1.5rem" }}>
              Meta: {game.winTarget} pts · Cartas: 0–12 · 7 cartas únicas = +{game.flip7Bonus} bonus
            </p>

            {!session && (
              <p className="tracker-login-hint">💡 <strong>Iniciá sesión</strong> para guardar el historial de tus partidas.</p>
            )}

            <button className="btn btn-primary" style={{ width: "100%", padding: "0.9rem", fontSize: "1rem" }} onClick={startGame}>
              🎲 Iniciar partida
            </button>

            {session && history.length > 0 && (
              <div style={{ marginTop: "1.5rem" }}>
                <button className="btn btn-secondary" style={{ width: "100%", fontSize: "0.85rem" }} onClick={() => setShowHistory(h => !h)}>
                  {showHistory ? "▴" : "▾"} Historial de partidas ({history.length})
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
    const anyFlip7 = roundState.some(s => !s.busted && new Set(s.cards).size === 7 && s.cards.length === 7);

    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page tracker-playing">

          <div className="tracker-header">
            <div>
              <span className="tracker-game-label">{game.icon} {game.name}</span>
              <span className="tracker-round-label">Ronda {roundNumber}</span>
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
              </div>
            ))}
            <span style={{ fontSize: "0.75rem", color: "var(--color-text-soft)", alignSelf: "center", whiteSpace: "nowrap" }}>
              Meta: {game.winTarget}
            </span>
          </div>

          {rounds.length > 0 && (
            <div className="tracker-round-history">
              {rounds.slice(-3).map((r, ri) => (
                <div key={ri} className="tracker-history-pill">
                  <span style={{ fontWeight: 700, color: "var(--color-text-soft)", fontSize: "0.72rem" }}>R{rounds.length - (Math.min(rounds.length, 3) - 1 - ri)}</span>
                  {r.scores.map((s, pi) => (
                    <span key={pi} style={{ color: players[pi]?.color, fontSize: "0.78rem" }}>
                      {s.busted ? "✕" : `+${s.points}`}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          )}

          <div className="tracker-columns">
            {players.map((p, i) => (
              <PlayerColumn
                key={i}
                player={p}
                state={roundState[i] ?? initRoundState(1)[0]}
                onChange={s => updateRoundState(i, s)}
                game={game}
                roundDone={false}
              />
            ))}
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
                        {players[pi]?.name}: {s.busted ? "✕" : `+${s.points}`}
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
