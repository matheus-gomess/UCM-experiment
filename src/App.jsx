import { useRef, useEffect, useState } from "react";
import "./app.css";

export function CircularExperiment() {
  const canvasRef = useRef(null);
  const bulletsRef = useRef([]);
  const angleRef = useRef(0);
  const requestRef = useRef();

  const [useCoriolis, setUseCoriolis] = useState(false);

  // massa ajustável para mostrar F_cor = m * a_cor
  const mass = 1 // kg (unidade didática)

  // índices exibidos no painel
  const [stats, setStats] = useState({
    angleRad: "0.00",
    angleDeg: "0.0",
    omega: "0.010",
    vRing: "0.00",
    aCent: "0.00",
    aCorRing: "0.00",
    FCorRing: "0.00",
    vBullet: "—",
    aCorBullet: "—",
    FCorBullet: "—",
    bullets: 0,
  });

  // parâmetros do sistema (MCU)
  const centerX = 300;
  const centerY = 300;
  const radius = 200;
  const omega = 0.01; // rad/s  -> velocidade angular do sistema
  const ballBaseSpeed = 8; // "u/s" (unidade de canvas), velocidade inicial da bola

  // ---- DISPARO (define v inicial da bala) ----
  const shoot = () => {
    const angle = angleRef.current;

    // posição da partícula vermelha (em MCU)
    const shooterX = centerX + radius * Math.cos(angle);
    const shooterY = centerY + radius * Math.sin(angle);

    // posição da partícula azul (oposta a 180°)
    const blueX = centerX + radius * Math.cos(angle + Math.PI);
    const blueY = centerY + radius * Math.sin(angle + Math.PI);

    // direção de disparo (reta instantânea entre vermelho e azul)
    const dx = blueX - shooterX;
    const dy = blueY - shooterY;
    const mag = Math.hypot(dx, dy);

    bulletsRef.current.push({
      x: shooterX,
      y: shooterY,
      vx: (dx / mag) * ballBaseSpeed,
      vy: (dy / mag) * ballBaseSpeed,
      path: [{ x: shooterX, y: shooterY }],
    });
  };

  // ---- ANIMAÇÃO ----
  useEffect(() => {
    const ctx = canvasRef.current.getContext("2d");

    const render = () => {
      ctx.clearRect(0, 0, 600, 600);

      // (1) TRAJETÓRIA DO MCU (círculo de raio r)
      ctx.beginPath();
      ctx.arc(centerX, centerY, radius, 0, 2 * Math.PI);
      ctx.strokeStyle = "#aaa";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      const angle = angleRef.current;

      // (2) PARTÍCULA VERMELHA (posição no MCU: r( cosθ, sinθ ))
      const x1 = centerX + radius * Math.cos(angle);
      const y1 = centerY + radius * Math.sin(angle);
      ctx.beginPath();
      ctx.arc(x1, y1, 10, 0, 2 * Math.PI);
      ctx.fillStyle = "red";
      ctx.fill();

      // (3) PARTÍCULA AZUL (posição oposta)
      const x2 = centerX + radius * Math.cos(angle + Math.PI);
      const y2 = centerY + radius * Math.sin(angle + Math.PI);
      ctx.beginPath();
      ctx.arc(x2, y2, 10, 0, 2 * Math.PI);
      ctx.fillStyle = "blue";
      ctx.fill();

      // (4) BALAS (dinâmica trans/rot com Coriolis opcional)
      bulletsRef.current.forEach((b) => {
        if (useCoriolis) {
          // a_cor = 2 ω × v  (em 2D, com ω no eixo z, resulta:
          // a_x =  2 ω v_y ; a_y = -2 ω v_x)
          const coriolisFactor = 0.3; // fator visual (mantém didático)
          const ax = 2 * omega * b.vy * coriolisFactor;
          const ay = -2 * omega * b.vx * coriolisFactor;
          b.vx += ax;
          b.vy += ay;
        }

        b.x += b.vx;
        b.y += b.vy;
        b.path.push({ x: b.x, y: b.y });

        // trajetória da bala (persistente)
        ctx.beginPath();
        ctx.moveTo(b.path[0].x, b.path[0].y);
        for (let i = 1; i < b.path.length; i++) {
          ctx.lineTo(b.path[i].x, b.path[i].y);
        }
        ctx.strokeStyle = useCoriolis ? "orange" : "yellow";
        ctx.lineWidth = useCoriolis ? 2.5 : 2;
        ctx.stroke();

        // desenha a bala
        ctx.beginPath();
        ctx.arc(b.x, b.y, 5, 0, 2 * Math.PI);
        ctx.fillStyle = useCoriolis ? "orange" : "yellow";
        ctx.fill();
      });

      // (5) ATUALIZA ÂNGULO (MCU) mantendo 0 ≤ θ < 2π
      angleRef.current = (angleRef.current + omega) % (2 * Math.PI);

      // ---- ÍNDICES FÍSICOS (tempo real) ----
      // Para a partícula do anel (MCU):
      const vRing = omega * radius;          // v = ω r
      const aCent = (vRing * vRing) / radius; // a_c = v² / r
      const aCorRing = 2 * omega * vRing;     // |a_cor| = 2 ω v (módulo)
      const FCorRing = mass * aCorRing;       // F_cor = m a_cor

      // Para a ÚLTIMA bala (depende do módulo da velocidade atual)
      let vBullet = null, aCorBullet = null, FCorBullet = null;
      if (bulletsRef.current.length > 0) {
        const last = bulletsRef.current[bulletsRef.current.length - 1];
        const vMod = Math.hypot(last.vx, last.vy);
        vBullet = vMod;
        const aCorB = 2 * omega * vMod;  // módulo
        aCorBullet = aCorB;
        FCorBullet = mass * aCorB;
      }

      setStats({
        angleRad: angleRef.current.toFixed(2),
        angleDeg: ((angleRef.current * 180) / Math.PI).toFixed(1),
        omega: omega.toFixed(3),
        vRing: vRing.toFixed(2),
        aCent: aCent.toFixed(2),
        aCorRing: aCorRing.toFixed(2),
        FCorRing: FCorRing.toFixed(2),
        vBullet: vBullet !== null ? vBullet.toFixed(2) : "—",
        aCorBullet: aCorBullet !== null ? aCorBullet.toFixed(2) : "—",
        FCorBullet: FCorBullet !== null ? FCorBullet.toFixed(2) : "—",
        bullets: bulletsRef.current.length,
      });

      requestRef.current = requestAnimationFrame(render);
    };

    render();
    return () => cancelAnimationFrame(requestRef.current);
  }, [useCoriolis, mass]);

  return (
    <div style={{ display: "flex", gap: "20px", justifyContent: "center" }}>
      <div style={{ textAlign: "center" }}>
        <h2 style={{ color: "white" }}>Experimento: Partículas em MCU</h2>

        <canvas
          ref={canvasRef}
          width={600}
          height={600}
          style={{
            background: "#222",
            border: "2px solid #555",
            borderRadius: "8px",
          }}
        />

        <div style={{ marginTop: 12 }}>
          <button
            onClick={shoot}
            style={{
              padding: "10px 20px",
              fontSize: "16px",
              background: "#0af",
              color: "white",
              border: "none",
              borderRadius: "6px",
              cursor: "pointer",
              marginRight: "10px",
            }}
          >
            Lançar Bala
          </button>

          <label style={{ color: "white", fontSize: "16px", marginRight: 14 }}>
            <input
              type="checkbox"
              checked={useCoriolis}
              onChange={(e) => setUseCoriolis(e.target.checked)}
              style={{ marginRight: "6px" }}
            />
            Usar efeito Coriolis
          </label>
        </div>
      </div>

      {/* PAINEL DE ÍNDICES FÍSICOS */}
      <div
        style={{
          background: "#111",
          color: "white",
          padding: "16px",
          borderRadius: "8px",
          minWidth: "300px",
          textAlign: "left",
        }}
      >
        <h3 style={{ marginTop: 0 }}>Índices em tempo real</h3>

        <p><b>Ângulo θ:</b> {stats.angleRad} rad ({stats.angleDeg}°)</p>
        <p><b>Velocidade angular (ω):</b> {stats.omega} rad/s</p>

        <hr style={{ borderColor: "#333" }} />

        <p><b>MCU (partícula no anel)</b></p>
        <p>v = ω·r = <b>{stats.vRing}</b> u/s</p>
        <p>a<sub>c</sub> = v²/r = <b>{stats.aCent}</b> u/s²</p>
        <p>a<sub>cor</sub> = 2·ω·v = <b>{stats.aCorRing}</b> u/s²</p>
        <p>F<sub>cor</sub> = m·a<sub>cor</sub> = <b>{stats.FCorRing}</b> N</p>

        <hr style={{ borderColor: "#333" }} />

        <p><b>Última bala</b> (depende de |v| atual)</p>
        <p>|v| = <b>{stats.vBullet}</b> u/s</p>
        <p>|a<sub>cor</sub>| = 2·ω·|v| = <b>{stats.aCorBullet}</b> u/s²</p>
        <p>|F<sub>cor</sub>| = m·|a<sub>cor</sub>| = <b>{stats.FCorBullet}</b> N</p>

        <hr style={{ borderColor: "#333" }} />

        <p><b>Nº de balas:</b> {stats.bullets}</p>

        <h4 style={{ marginBottom: 6 }}>Fórmulas</h4>
        <p>ω = Δθ / Δt</p>
        <p>v = ω·r</p>
        <p>a<sub>c</sub> = v² / r</p>
        <p>a<sub>cor</sub> = 2·ω·v</p>
        <p>F<sub>cor</sub> = m·a<sub>cor</sub></p>
      </div>
    </div>
  );
}

function App() {
  return (
    <div className="App">
      <CircularExperiment />
    </div>
  );
}

export default App;
