import { useParams, Link } from "react-router-dom";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";

// ── Game definitions ──────────────────────────────────────────────────────────
const GAMES_INDEX = [
  {
    id: "flip7",
    name: "Flip 7",
    icon: "🃏",
    players: "2–8",
    duration: "20–40 min",
    summary: "Juego de cartas push-your-luck. Acumulá cartas numéricas sin repetir. Primero en llegar a 200 puntos gana.",
  },
  {
    id: "skull-king",
    name: "Skull King",
    icon: "💀",
    players: "2–6",
    duration: "30–60 min",
    summary: "Juego de bazas con apuestas. Predecí exactamente cuántas bazas vas a ganar en cada ronda.",
  },
];

// ── Flip 7 rules ──────────────────────────────────────────────────────────────
function Flip7Rules() {
  return (
    <div className="rules-content">
      <div className="rules-hero">
        <span className="rules-hero-icon">🃏</span>
        <div>
          <h1 className="rules-title">Flip 7</h1>
          <p className="rules-meta">2–8 jugadores · 20–40 min · Mayores de 7 años</p>
        </div>
      </div>

      <section className="rules-section">
        <h2>🎯 Objetivo</h2>
        <p>Ser el primero en acumular <strong>200 puntos</strong>. Los puntos se ganan al final de cada ronda sumando los números de las cartas que tenés en la mesa.</p>
      </section>

      <section className="rules-section">
        <h2>🃏 Las cartas</h2>
        <div className="rules-card-list">
          <div className="rules-card-item">
            <span className="rules-card-badge number">0–12</span>
            <div>
              <strong>Cartas numéricas</strong>
              <p>Valen su número en puntos. Si sacás un número que ya tenés en la mesa, ¡quedás eliminado en esa ronda!</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special">🔄</span>
            <div>
              <strong>Flip 3</strong>
              <p>Obligás a otro jugador a robar 3 cartas más de inmediato.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special">🧊</span>
            <div>
              <strong>Freeze</strong>
              <p>Elegís a un jugador y lo congelás — no puede robar más cartas esta ronda (si quiere, puede detenerse solo).</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special">🛡️</span>
            <div>
              <strong>Segunda Oportunidad</strong>
              <p>Si la próxima carta que robás es un duplicado, podés descartarla y robar otra en su lugar. Se usa automáticamente.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge bonus">+2 a +10</span>
            <div>
              <strong>Cartas de bonus</strong>
              <p>Suman directamente a tu puntuación de la ronda (no cuentan como número, no causan bust).</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge multiplier">×2</span>
            <div>
              <strong>Multiplicador ×2</strong>
              <p>Duplica todos tus puntos de esta ronda (cartas numéricas + bonus) antes de sumar el bonus de Flip 7.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rules-section">
        <h2>📋 Cómo jugar</h2>
        <ol className="rules-steps">
          <li>En tu turno podés <strong>robar una carta</strong> del mazo o <strong>detenerte</strong> voluntariamente.</li>
          <li>Podés seguir robando tantas cartas como quieras, pero si sacás un número que ya tenés en la mesa, quedás <strong>eliminado</strong> en esa ronda (0 puntos).</li>
          <li>Si te detenés a tiempo, sumás los valores de todas tus cartas numéricas + las cartas de bonus.</li>
          <li>La ronda termina cuando todos los jugadores se detuvieron o fueron eliminados.</li>
        </ol>
      </section>

      <section className="rules-section rules-highlight">
        <h2>🎉 Regla especial: FLIP 7</h2>
        <p>Si lográs tener exactamente <strong>7 cartas numéricas diferentes</strong> en la mesa, ganás <strong>+15 puntos de bonus</strong> automáticamente y la ronda termina para todos de inmediato.</p>
      </section>

      <section className="rules-section">
        <h2>📊 Puntuación</h2>
        <div className="rules-score-table">
          <div className="rules-score-row">
            <span>Cartas numéricas</span>
            <span>Suma de los valores</span>
          </div>
          <div className="rules-score-row">
            <span>Cartas de bonus (+2 a +10)</span>
            <span>Su valor</span>
          </div>
          <div className="rules-score-row">
            <span>Multiplicador ×2</span>
            <span>Duplica (numéricas + bonus)</span>
          </div>
          <div className="rules-score-row highlight">
            <span>FLIP 7 (7 cartas únicas)</span>
            <span>+15 extra</span>
          </div>
          <div className="rules-score-row danger">
            <span>Eliminado (duplicado)</span>
            <span>0 puntos</span>
          </div>
        </div>
        <p style={{ marginTop: "0.75rem", fontSize: "0.88rem", color: "var(--color-text-soft)" }}>
          El juego termina cuando alguien llega a <strong>200 puntos</strong>. Gana quien tenga más puntos en ese momento.
        </p>
      </section>
    </div>
  );
}

// ── Skull King rules ──────────────────────────────────────────────────────────
function SkullKingRules() {
  return (
    <div className="rules-content">
      <div className="rules-hero">
        <span className="rules-hero-icon">💀</span>
        <div>
          <h1 className="rules-title">Skull King</h1>
          <p className="rules-meta">2–6 jugadores · 30–60 min · Mayores de 8 años</p>
        </div>
      </div>

      <section className="rules-section">
        <h2>🎯 Objetivo</h2>
        <p>Jugar <strong>10 rondas</strong> de bazas y predecir <strong>exactamente</strong> cuántas bazas vas a ganar en cada una. Quien acumule más puntos al final de las 10 rondas gana.</p>
      </section>

      <section className="rules-section">
        <h2>🃏 Las cartas</h2>
        <div className="rules-card-list">
          <div className="rules-card-item">
            <span className="rules-card-badge number">1–13 ×4</span>
            <div>
              <strong>Cartas de palo (Amarillo, Verde, Morado, Negro)</strong>
              <p>Cartas numéricas del 1 al 13 en 4 colores. El palo <strong>Negro es triunfo</strong> — gana a cualquier otro color.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special" style={{ background: "#1a1a2e" }}>🏴‍☠️×5</span>
            <div>
              <strong>Piratas (5 cartas)</strong>
              <p>Ganan a cualquier carta de palo. Solo pierden ante el Skull King.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special" style={{ background: "#7c3aed" }}>🧜‍♀️×2</span>
            <div>
              <strong>Sirenas (2 cartas)</strong>
              <p>Pierden contra los piratas pero <strong>ganan al Skull King</strong>. Si el Skull King captura a una Sirena, la Sirena gana la baza.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge special" style={{ background: "#991b1b" }}>💀×1</span>
            <div>
              <strong>Skull King (1 carta)</strong>
              <p>Gana a todo… excepto a las Sirenas. Es la carta más poderosa del juego (excepto si hay una Sirena en la baza).</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge" style={{ background: "#6b7280" }}>🏳️×5</span>
            <div>
              <strong>Escapes (5 cartas)</strong>
              <p>Siempre pierden. No pueden ganar ninguna baza. Se juegan para no ganar una baza que no querés.</p>
            </div>
          </div>
          <div className="rules-card-item">
            <span className="rules-card-badge" style={{ background: "#78350f" }}>⚔️×1</span>
            <div>
              <strong>Scary Mary (1 carta)</strong>
              <p>Al jugarla, declarás si actúa como <strong>Escape</strong> o como <strong>Pirata</strong>.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="rules-section">
        <h2>📋 Cómo jugar una ronda</h2>
        <ol className="rules-steps">
          <li><strong>Repartir:</strong> En la ronda N, cada jugador recibe N cartas (ronda 1 → 1 carta, ronda 10 → 10 cartas).</li>
          <li><strong>Apostar:</strong> Todos miran sus cartas y simultáneamente revelan cuántas bazas creen que ganarán (0 hasta N). Todos deben apostar al mismo tiempo.</li>
          <li><strong>Jugar bazas:</strong> El primer jugador pone una carta. Los demás deben seguir el palo si pueden. El ganador de cada baza pone la primera carta de la siguiente.</li>
          <li><strong>Puntuar:</strong> Al terminar todas las bazas, se calcula el puntaje de cada jugador.</li>
        </ol>
      </section>

      <section className="rules-section">
        <h2>⚔️ Jerarquía de cartas</h2>
        <div className="rules-hierarchy">
          <div className="rules-hierarchy-item" style={{ background: "rgba(239,68,68,0.1)", borderColor: "#ef4444" }}>
            <span>🧜‍♀️ Sirena</span><span style={{ color: "#ef4444" }}>gana a Skull King</span>
          </div>
          <div className="rules-hierarchy-item" style={{ background: "rgba(239,68,68,0.08)", borderColor: "#dc2626" }}>
            <span>💀 Skull King</span><span style={{ color: "#dc2626" }}>gana a Piratas</span>
          </div>
          <div className="rules-hierarchy-item" style={{ background: "rgba(245,158,11,0.1)", borderColor: "#f59e0b" }}>
            <span>🏴‍☠️ Pirata</span><span style={{ color: "#f59e0b" }}>gana a cartas de palo</span>
          </div>
          <div className="rules-hierarchy-item" style={{ background: "rgba(99,102,241,0.1)", borderColor: "#6366f1" }}>
            <span>⚫ Palo Negro</span><span style={{ color: "#6366f1" }}>triunfo — gana a otros palos</span>
          </div>
          <div className="rules-hierarchy-item" style={{ background: "rgba(107,114,128,0.1)", borderColor: "#6b7280" }}>
            <span>🎨 Palos de color</span><span style={{ color: "#6b7280" }}>gana carta más alta del palo liderado</span>
          </div>
          <div className="rules-hierarchy-item" style={{ background: "rgba(107,114,128,0.07)", borderColor: "#9ca3af" }}>
            <span>🏳️ Escape</span><span style={{ color: "#9ca3af" }}>siempre pierde</span>
          </div>
        </div>
      </section>

      <section className="rules-section">
        <h2>📊 Puntuación</h2>
        <div className="rules-score-table">
          <div className="rules-score-row header">
            <span>Resultado</span><span>Puntos</span>
          </div>
          <div className="rules-score-row highlight">
            <span>Apostaste 0 y no ganaste ninguna baza</span>
            <span>+10 × N° de ronda</span>
          </div>
          <div className="rules-score-row highlight">
            <span>Apostaste N y ganaste exactamente N bazas</span>
            <span>+20 × N apostadas</span>
          </div>
          <div className="rules-score-row danger">
            <span>Apostaste 0 pero ganaste alguna baza</span>
            <span>−10 × N° de ronda</span>
          </div>
          <div className="rules-score-row danger">
            <span>Apostaste N pero ganaste diferente</span>
            <span>−10 × diferencia</span>
          </div>
        </div>
      </section>

      <section className="rules-section rules-highlight">
        <h2>⭐ Puntos bonus (solo si hiciste tu apuesta)</h2>
        <div className="rules-score-table">
          <div className="rules-score-row">
            <span>🧜‍♀️ Skull King capturado por una Sirena</span>
            <span>+40 pts</span>
          </div>
          <div className="rules-score-row">
            <span>🏴‍☠️ Pirata capturado por el Skull King</span>
            <span>+30 pts c/u</span>
          </div>
        </div>
        <p style={{ fontSize: "0.82rem", color: "var(--color-text-soft)", marginTop: "0.5rem" }}>
          Los bonus <em>no se aplican</em> si fallaste tu apuesta.
        </p>
      </section>

      <details className="rules-section rules-extension">
        <summary>
          <span>🐙 Expansión: Kraken y Ballena Blanca</span>
          <span className="rules-ext-badge">Opcional</span>
        </summary>
        <div style={{ marginTop: "1rem" }}>
          <div className="rules-card-list">
            <div className="rules-card-item">
              <span className="rules-card-badge special" style={{ background: "#0c4a6e" }}>🐙×1</span>
              <div>
                <strong>Kraken</strong>
                <p>Cancela toda la baza — nadie gana ninguna carta. Todos los jugadores en esa baza obtienen 0 puntos por ella. No puede ser apostado como baza ganada.</p>
              </div>
            </div>
            <div className="rules-card-item">
              <span className="rules-card-badge special" style={{ background: "#164e63" }}>🐳×1</span>
              <div>
                <strong>Ballena Blanca</strong>
                <p>Gana a Piratas y al Skull King. Las Sirenas y los Escapes pierden ante ella. Cartas de palo negro también pierden.</p>
              </div>
            </div>
          </div>
          <div className="rules-score-table" style={{ marginTop: "0.75rem" }}>
            <div className="rules-score-row">
              <span>⚫ Cartas 14 de palo negro</span>
              <span>+10 pts c/u (si hiciste apuesta)</span>
            </div>
          </div>
        </div>
      </details>

      <section className="rules-section">
        <h2>💡 Consejos</h2>
        <ul className="rules-tips">
          <li>En rondas bajas (1–3) es más fácil apostar 0 — tenés pocas cartas y es difícil predecir.</li>
          <li>Guardá los Piratas y el Skull King para bazas que realmente querés ganar.</li>
          <li>Las Sirenas son oro — el único antídoto al Skull King.</li>
          <li>Si apostaste 0, jugá Escapes en cada turno para evitar ganar bazas.</li>
        </ul>
      </section>
    </div>
  );
}

// ── Index ─────────────────────────────────────────────────────────────────────
function RulesIndex() {
  return (
    <div className="rules-index">
      <h1 className="rules-index-title">📖 Reglas de juegos</h1>
      <p className="rules-index-sub">Todas las reglas en español, listas para consultar en la mesa</p>
      <div className="rules-game-grid">
        {GAMES_INDEX.map(g => (
          <Link key={g.id} to={`/reglas/${g.id}`} className="rules-game-card">
            <span className="rules-game-icon">{g.icon}</span>
            <h2>{g.name}</h2>
            <p className="rules-game-meta">{g.players} jugadores · {g.duration}</p>
            <p className="rules-game-summary">{g.summary}</p>
            <span className="rules-game-cta">Ver reglas →</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

// ── Router ─────────────────────────────────────────────────────────────────────
const RULES_MAP = {
  "flip7":      <Flip7Rules />,
  "skull-king": <SkullKingRules />,
};

export default function RulesPage({ onDashboard }) {
  const { game } = useParams();
  const content = game ? RULES_MAP[game] : null;

  return (
    <>
      <Navbar onDashboard={onDashboard} />
      <div className="rules-page">
        {game && (
          <Link to="/reglas" className="rules-back">← Todos los juegos</Link>
        )}
        {content ?? (game ? (
          <div style={{ textAlign: "center", padding: "4rem 1rem" }}>
            <p style={{ fontSize: "1.2rem" }}>Reglas no encontradas para "{game}"</p>
            <Link to="/reglas" className="btn btn-primary" style={{ marginTop: "1rem", display: "inline-block" }}>Ver todos los juegos</Link>
          </div>
        ) : <RulesIndex />)}
      </div>
      <Footer />
    </>
  );
}
