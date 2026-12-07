import turimarLogo from "../assets/Turi.Mar.Logo.png";

function BeachScene() {
  return (
    <div className="dashboard-beach" aria-hidden="true">
      <svg
        viewBox="0 0 1440 260"
        preserveAspectRatio="xMidYMax slice"
        xmlns="http://www.w3.org/2000/svg"
        focusable="false"
      >
        <defs>
          <pattern id="dashboard-wave-pattern" width="120" height="20" patternUnits="userSpaceOnUse">
            <path d="M0 10 Q15 0 30 10 T60 10 T90 10 T120 10" fill="none" stroke="#7cc4d8" strokeWidth="2" />
          </pattern>
          <g id="dashboard-pelican">
            <path d="M0 0 Q6 -10 16 -6 L34 2 L16 3 Q12 9 4 8 Q-2 5 0 0 Z" fill="#0b2a4a" />
          </g>
        </defs>
        <rect x="0" y="40" width="1440" height="150" fill="#bde6ef" />
        <use href="#dashboard-pelican" transform="translate(960 34) scale(2)" />
        <use href="#dashboard-pelican" transform="translate(1060 22) scale(1.6)" />
        <use href="#dashboard-pelican" transform="translate(1150 40) scale(1.3)" />
        <g className="dashboard-beach-waves">
          <rect x="-40" y="62" width="1520" height="20" fill="url(#dashboard-wave-pattern)" />
          <rect x="-40" y="102" width="1520" height="20" fill="url(#dashboard-wave-pattern)" />
          <rect x="-40" y="136" width="1520" height="20" fill="url(#dashboard-wave-pattern)" />
        </g>
        <path d="M0 178 Q360 160 720 176 T1440 172 L1440 186 Q1080 180 720 192 T0 190 Z" fill="#fff" />
        <path d="M0 186 Q360 172 720 186 T1440 182 L1440 260 L0 260 Z" fill="#f2ddb4" />
        <path d="M0 232 Q300 206 600 230 T1200 222 T1440 232 L1440 260 L0 260 Z" fill="#e6c792" />
        <circle cx="180" cy="215" r="2" fill="#d9b77e" />
        <circle cx="260" cy="238" r="2" fill="#d9b77e" />
        <circle cx="540" cy="212" r="2" fill="#d9b77e" />
        <circle cx="860" cy="244" r="2" fill="#d9b77e" />
        <circle cx="1300" cy="216" r="2" fill="#d9b77e" />
        <ellipse cx="420" cy="226" rx="7" ry="4" fill="#fff7ea" stroke="#d9b77e" strokeWidth="1" />
        <ellipse cx="1150" cy="240" rx="6" ry="3.5" fill="#fff7ea" stroke="#d9b77e" strokeWidth="1" />
      </svg>
    </div>
  );
}

export default function BeachFooter() {
  return (
    <>
      <BeachScene />
      <footer>
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              <img className="footer-brand-logo" src={turimarLogo} alt="Turi-Mar" />
            </div>
            <p>
              Tu compás inteligente para redescubrir la Bahía de Ferrol, las
              playas vírgenes de Nuevo Chimbote y la gastronomía marina de mayor
              tradición en la costa de Áncash.
            </p>
          </div>
          <div>
            <h4>ENLACES ÚTILES</h4>
            <a>Malecón Grau y Bahía El Ferrol</a>
            <a>Plaza Mayor de Nuevo Chimbote</a>
          </div>
          <div>
            <h4>CLIMA Y SEGURIDAD</h4>
            <p>
              🌊 <b>Mar y Viento Costero</b>
              <br />
              22°C · Vientos SSO 14 km/h
            </p>
          </div>
          <div>
            <h4>COMUNIDAD COSTERA</h4>
            <p>
              Comparte tus postales con <b>#TuriMar</b>.
            </p>
          </div>
        </div>
        <div className="copyright">
          © 2026 Turi-Mar. Turismo Costero y Rutas de la Provincia del Santa.
        </div>
      </footer>
    </>
  );
}
