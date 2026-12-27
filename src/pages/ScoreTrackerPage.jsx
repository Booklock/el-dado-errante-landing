import { useState, useEffect, useCallback } from "react";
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
  specialCards: [
    { id: "flip3",   label: "Flip 3",    icon: "🔄" },
    { id: "freeze",  label: "Freeze",    icon: "🧊" },
    { id: "second",  label: "2da Oport.",icon: "🛡️" },
  ],
};

const GAMES = { flip7: FLIP7 };

const PLAYER_COLORS = ["#f59e0b","#ef4444","#3b82f6","#10b981","#8b5cf6","#ec4899","#f97316","#06b6d4"];

function initRoundState(playerCount) {
  return Array.from({ length: playerCount }, () => ({ cards: [], specials: [], busted: false }));
}

// ── Storage helpers ───────────────────────────────────────────────────────────
const LS_KEY = "dado_tracker_session";

function saveLocal(session) {
  try { localStorage.setItem(LS_KEY, JSON.stringify(session)); } catch {}
}
function loadLocal() {
  try { return JSON.parse(localStorage.getItem(LS_KEY) ?? "null"); } catch { return null; }
}
function clearLocal() {
  try { localStorage.removeItem(LS_KEY); } catch {}
}

// ── Card chip component ───────────────────────────────────────────────────────
function CardChip({ value, selected, duplicate, onClick }) {
  return (
    <button
      type="button"
      className={`score-card-chip${selected ? " selected" : ""}${duplicate ? " duplicate" : ""}`}
      onClick={onClick}
    >
      {value}
    </button>
  );
}

// ── Player score column ───────────────────────────────────────────────────────
function PlayerColumn({ player, state, onChange, game, roundDone }) {
  const { cards, specials, busted } = state;
  const hasDuplicate = cards.length !== new Set(cards).size;
  const points = busted ? 0 : cards.reduce((s, c) => s + c, 0);
  const cardCounts = cards.reduce((acc, c) => { acc[c] = (acc[c] ?? 0) + 1; return acc; }, {});

  function toggleNumber(n) {
    if (busted) return;
    const idx = cards.indexOf(n);
    if (idx === -1) {
      onChange({ ...state, cards: [...cards, n] });
    } else {
      const next = [...cards];
      next.splice(idx, 1);
      onChange({ ...state, cards: next });
    }
  }

  function toggleSpecial(id) {
    if (busted) return;
    const has = specials.includes(id);
    onChange({ ...state, specials: has ? specials.filter(s => s !== id) : [...specials, id] });
  }

  function toggleBust() {
    onChange({ ...state, busted: !busted, cards: busted ? cards : [], specials: busted ? specials : [] });
  }

  return (
    <div className={`score-player-col${busted ? " busted" : ""}`}>
      <div className="score-player-header" style={{ background: player.color }}>
        <span className="score-player-name">{player.name}</span>
        <span className="score-player-pts">{points} pts</span>
      </div>

      {!roundDone && (
        <>
          <div className="score-cards-grid">
            {game.numberCards.map(n => (
              <CardChip
                key={n}
                value={n}
                selected={cards.includes(n)}
                duplicate={cardCounts[n] > 1}
                onClick={() => toggleNumber(n)}
              />
            ))}
          </div>

          {game.specialCards.length > 0 && (
            <div className="score-specials-row">
              {game.specialCards.map(s => (
                <button
                  key={s.id}
                  type="button"
                  className={`score-special-chip${specials.includes(s.id) ? " selected" : ""}`}
                  onClick={() => toggleSpecial(s.id)}
                  title={s.label}
                >
                  {s.icon} {s.label}
                </button>
              ))}
            </div>
          )}

          {(hasDuplicate && !busted) && (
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
                {cards.length === 0 && <span style={{ color: "var(--color-text-soft)", fontSize: "0.8rem" }}>Sin cartas</span>}
              </div>
              <span className="score-round-pts">+{points}</span>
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
  const [phase, setPhase] = useState("setup"); // setup | playing | finished
  const [gameKey, setGameKey] = useState("flip7");
  const [playerCount, setPlayerCount] = useState(2);
  const [playerNames, setPlayerNames] = useState(["", ""]);
  const [players, setPlayers] = useState([]);     // [{name, color}]
  const [rounds, setRounds] = useState([]);       // [{scores:[{cards,specials,busted,points}]}]
  const [roundState, setRoundState] = useState([]); // current round input
  const [sessionId, setSessionId] = useState(null);
  const [history, setHistory] = useState([]);     // past sessions for logged-in user
  const [showHistory, setShowHistory] = useState(false);

  const game = GAMES[gameKey];

  // Load local session on mount
  useEffect(() => {
    const local = loadLocal();
    if (local && local.phase === "playing") {
      setPlayers(local.players);
      setRounds(local.rounds);
      setRoundState(local.roundState ?? initRoundState(local.players.length));
      setGameKey(local.gameKey ?? "flip7");
      setSessionId(local.sessionId ?? null);
      setPhase("playing");
    }
  }, []);

  // Load history for logged-in users
  useEffect(() => {
    if (!session) return;
    supabase.from("game_sessions").select("id, game_name, players, rounds, winner, created_at, finished")
      .eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(10)
      .then(({ data }) => setHistory(data ?? []));
  }, [session]);

  const totals = players.map((_, pi) =>
    rounds.reduce((sum, r) => sum + (r.scores[pi]?.points ?? 0), 0)
  );

  const leader = totals.length > 0 ? totals.indexOf(Math.max(...totals)) : -1;

  // ── Persist to Supabase ──
  async function upsertSession(newRounds, finished = false, winner = null) {
    if (!session) return null;
    const payload = { game_name: gameKey, players, rounds: newRounds, finished, winner, updated_at: new Date().toISOString() };
    if (sessionId) {
      await supabase.from("game_sessions").update(payload).eq("id", sessionId);
      return sessionId;
    } else {
      const { data } = await supabase.from("game_sessions")
        .insert({ ...payload, user_id: session.user.id }).select("id").single();
      if (data?.id) setSessionId(data.id);
      return data?.id ?? null;
    }
  }

  // ── Setup ──
  function handlePlayerCountChange(n) {
    setPlayerCount(n);
    setPlayerNames(prev => {
      const next = [...prev];
      while (next.length < n) next.push("");
      return next.slice(0, n);
    });
  }

  function startGame() {
    const p = playerNames.map((name, i) => ({ name: name.trim() || `Jugador ${i + 1}`, color: PLAYER_COLORS[i] }));
    setPlayers(p);
    setRounds([]);
    setRoundState(initRoundState(p.length));
    setSessionId(null);
    setPhase("playing");
    saveLocal({ phase: "playing", gameKey, players: p, rounds: [], roundState: initRoundState(p.length), sessionId: null });
  }

  // ── Playing ──
  function updateRoundState(playerIdx, state) {
    setRoundState(prev => {
      const next = [...prev];
      next[playerIdx] = state;
      return next;
    });
  }

  async function confirmRound() {
    const scores = roundState.map(s => ({
      cards: s.cards,
      specials: s.specials,
      busted: s.busted,
      points: s.busted ? 0 : s.cards.reduce((sum, c) => sum + c, 0),
    }));
    const newRounds = [...rounds, { scores }];
    const newTotals = players.map((_, pi) => newRounds.reduce((sum, r) => sum + (r.scores[pi]?.points ?? 0), 0));
    const winner = newTotals.find(t => t >= game.winTarget);
    const finished = !!winner;
    const winnerName = finished ? players[newTotals.indexOf(Math.max(...newTotals))].name : null;

    setRounds(newRounds);
    const nextRoundState = initRoundState(players.length);
    setRoundState(nextRoundState);

    const sid = await upsertSession(newRounds, finished, winnerName);
    saveLocal({ phase: finished ? "finished" : "playing", gameKey, players, rounds: newRounds, roundState: nextRoundState, sessionId: sid });

    if (finished) {
      setPhase("finished");
      clearLocal();
      if (session) {
        const { data } = await supabase.from("game_sessions").select("id, game_name, players, rounds, winner, created_at, finished")
          .eq("user_id", session.user.id).order("created_at", { ascending: false }).limit(10);
        setHistory(data ?? []);
      }
    }
  }

  function abandonGame() {
    if (!confirm("¿Abandonar la partida actual? Se perderá el progreso.")) return;
    clearLocal();
    setPhase("setup");
    setRounds([]);
    setPlayers([]);
    setSessionId(null);
  }

  // ── Finished ──
  function newGame() {
    clearLocal();
    setPhase("setup");
    setPlayerNames(players.map(p => p.name));
    setPlayerCount(players.length);
  }

  // ── Render ────────────────────────────────────────────────────────────────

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
                  <button key={k} type="button"
                    className={`filter-chip${gameKey === k ? " active" : ""}`}
                    onClick={() => setGameKey(k)}>
                    {g.icon} {g.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Cantidad de jugadores</label>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                {[2,3,4,5,6,7,8].map(n => (
                  <button key={n} type="button"
                    className={`filter-chip${playerCount === n ? " active" : ""}`}
                    onClick={() => handlePlayerCountChange(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </div>

            <div className="form-group">
              <label>Nombres de jugadores</label>
              <div className="tracker-names-grid">
                {Array.from({ length: playerCount }, (_, i) => (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                    <span style={{ width: 12, height: 12, borderRadius: "50%", background: PLAYER_COLORS[i], flexShrink: 0 }} />
                    <input
                      value={playerNames[i] ?? ""}
                      onChange={e => setPlayerNames(prev => { const n = [...prev]; n[i] = e.target.value; return n; })}
                      placeholder={`Jugador ${i + 1}`}
                    />
                  </div>
                ))}
              </div>
            </div>

            {game && (
              <p style={{ fontSize: "0.82rem", color: "var(--color-text-soft)", marginBottom: "1.5rem" }}>
                Meta: {game.winTarget} puntos · Cartas: {game.numberCards[0]}–{game.numberCards[game.numberCards.length - 1]}
              </p>
            )}

            {!session && (
              <p className="tracker-login-hint">
                💡 <strong>Iniciá sesión</strong> para guardar el historial de tus partidas.
              </p>
            )}

            <button className="btn btn-primary" style={{ width: "100%", padding: "0.9rem", fontSize: "1rem" }} onClick={startGame}>
              🎲 Iniciar partida
            </button>

            {/* History for logged-in users */}
            {session && history.length > 0 && (
              <div style={{ marginTop: "1.5rem" }}>
                <button className="btn btn-secondary" style={{ width: "100%", fontSize: "0.85rem" }}
                  onClick={() => setShowHistory(h => !h)}>
                  {showHistory ? "▴" : "▾"} Historial de partidas ({history.length})
                </button>
                {showHistory && (
                  <div className="tracker-history">
                    {history.map(s => {
                      const playerList = (s.players ?? []).map(p => p.name).join(", ");
                      const totalRounds = (s.rounds ?? []).length;
                      return (
                        <div key={s.id} className="tracker-history-row">
                          <div>
                            <span style={{ fontWeight: 600, fontSize: "0.88rem" }}>{GAMES[s.game_name]?.icon ?? "🎲"} {GAMES[s.game_name]?.name ?? s.game_name}</span>
                            <span style={{ marginLeft: "0.5rem", color: "var(--color-text-soft)", fontSize: "0.8rem" }}>{s.created_at?.split("T")[0]}</span>
                          </div>
                          <p style={{ margin: "0.15rem 0 0", fontSize: "0.8rem", color: "var(--color-text-soft)" }}>
                            {playerList} · {totalRounds} rondas{s.winner ? ` · 🏆 ${s.winner}` : ""}
                          </p>
                        </div>
                      );
                    })}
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

  if (phase === "playing") {
    const roundNumber = rounds.length + 1;
    return (
      <>
        <Navbar onDashboard={onDashboard} />
        <div className="tracker-page tracker-playing">

          {/* Header bar */}
          <div className="tracker-header">
            <div>
              <span className="tracker-game-label">{game.icon} {game.name}</span>
              <span className="tracker-round-label">Ronda {roundNumber}</span>
            </div>
            <button className="btn btn-secondary" style={{ fontSize: "0.8rem", padding: "0.3rem 0.7rem" }} onClick={abandonGame}>
              Abandonar
            </button>
          </div>

          {/* Scoreboard */}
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
            {game.winTarget && (
              <span style={{ fontSize: "0.75rem", color: "var(--color-text-soft)", alignSelf: "center", whiteSpace: "nowrap" }}>
                Meta: {game.winTarget}
              </span>
            )}
          </div>

          {/* Round history (last 3) */}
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

          {/* Player columns */}
          <div className="tracker-columns">
            {players.map((p, i) => (
              <PlayerColumn
                key={i}
                player={p}
                state={roundState[i] ?? { cards: [], specials: [], busted: false }}
                onChange={s => updateRoundState(i, s)}
                game={game}
                roundDone={false}
              />
            ))}
          </div>

          {/* Confirm round */}
          <div className="tracker-confirm-row">
            <button className="btn btn-primary" style={{ flex: 1, padding: "0.9rem", fontSize: "1rem" }} onClick={confirmRound}>
              ✅ Confirmar ronda {roundNumber}
            </button>
          </div>
        </div>
        <Footer />
      </>
    );
  }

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

            {/* Round breakdown */}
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
              <button className="btn btn-secondary" style={{ flex: 1 }} onClick={newGame}>
                Nueva partida
              </button>
              <button className="btn btn-primary" style={{ flex: 1 }} onClick={() => { clearLocal(); setPhase("setup"); }}>
                Cambiar jugadores
              </button>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return null;
}
