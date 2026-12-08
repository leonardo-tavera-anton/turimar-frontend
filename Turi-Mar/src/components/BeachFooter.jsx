import { useEffect, useRef } from "react";
import turimarLogo from "../assets/Turi.Mar.Logo.png";
import crabWalkSprite from "../assets/crab-walk-sprite.png";
import { useLanguage } from "../i18n";

const CRAB_FRAME_COUNT = 127;
const CRAB_COLUMNS = 8;
const CRAB_CELL_WIDTH = 540;
const CRAB_CELL_HEIGHT = 180;
const CRAB_FRAME_DURATION = 40;

function BeachCrab() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return undefined;

    const sprite = new Image();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let width = 0;
    let height = 0;
    let displayWidth = 0;
    let displayHeight = 0;
    let x = 0;
    let direction = 1;
    let frame = 0;
    let frameElapsed = 0;
    let lastTimestamp = 0;
    let animationId = 0;

    const draw = () => {
      context.clearRect(0, 0, width, height);
      if (!sprite.complete || !sprite.naturalWidth) return;

      const y = Math.max(0, height - displayHeight - 8);
      const sourceX = (frame % CRAB_COLUMNS) * CRAB_CELL_WIDTH;
      const sourceY = Math.floor(frame / CRAB_COLUMNS) * CRAB_CELL_HEIGHT;
      context.drawImage(
        sprite,
        sourceX,
        sourceY,
        CRAB_CELL_WIDTH,
        CRAB_CELL_HEIGHT,
        x,
        y,
        displayWidth,
        displayHeight,
      );
    };

    const resize = () => {
      const bounds = canvas.getBoundingClientRect();
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
      width = bounds.width;
      height = bounds.height;
      canvas.width = Math.round(width * pixelRatio);
      canvas.height = Math.round(height * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      displayWidth = Math.min(230, Math.max(150, width * 0.22));
      displayHeight = displayWidth * CRAB_CELL_HEIGHT / CRAB_CELL_WIDTH;
      x = Math.min(x, Math.max(0, width - displayWidth));
      draw();
    };

    const animate = (timestamp) => {
      animationId = 0;
      const elapsed = lastTimestamp ? Math.min(timestamp - lastTimestamp, 100) : 0;
      lastTimestamp = timestamp;

      if (!reducedMotion.matches) {
        x += direction * elapsed * 0.04;
        if (x >= width - displayWidth) {
          x = Math.max(0, width - displayWidth);
          direction = -1;
        } else if (x <= 0) {
          x = 0;
          direction = 1;
        }

        frameElapsed += elapsed;
        while (frameElapsed >= CRAB_FRAME_DURATION) {
          frame = (frame + 1) % CRAB_FRAME_COUNT;
          frameElapsed -= CRAB_FRAME_DURATION;
        }
      }

      draw();
      if (!reducedMotion.matches) animationId = window.requestAnimationFrame(animate);
    };

    const startAnimation = () => {
      if (!reducedMotion.matches && !animationId && sprite.complete) {
        lastTimestamp = 0;
        animationId = window.requestAnimationFrame(animate);
      }
    };

    const handleMotionChange = () => {
      if (reducedMotion.matches) {
        window.cancelAnimationFrame(animationId);
        animationId = 0;
        lastTimestamp = 0;
        draw();
      } else {
        startAnimation();
      }
    };

    sprite.onload = () => {
      resize();
      startAnimation();
    };
    sprite.src = crabWalkSprite;
    window.addEventListener("resize", resize);
    reducedMotion.addEventListener("change", handleMotionChange);

    return () => {
      window.cancelAnimationFrame(animationId);
      window.removeEventListener("resize", resize);
      reducedMotion.removeEventListener("change", handleMotionChange);
    };
  }, []);

  return <canvas ref={canvasRef} className="dashboard-beach-crab" aria-hidden="true" />;
}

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
        <g className="dashboard-wave-row dashboard-wave-row-one">
          <rect x="-120" y="62" width="1680" height="20" fill="url(#dashboard-wave-pattern)" />
        </g>
        <g className="dashboard-wave-row dashboard-wave-row-two">
          <rect x="-120" y="102" width="1680" height="20" fill="url(#dashboard-wave-pattern)" />
        </g>
        <g className="dashboard-wave-row dashboard-wave-row-three">
          <rect x="-120" y="136" width="1680" height="20" fill="url(#dashboard-wave-pattern)" />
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
      <BeachCrab />
    </div>
  );
}

export default function BeachFooter() {
  const { t } = useLanguage();
  return (
    <>
      <BeachScene />
      <footer>
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              <img className="footer-brand-logo" src={turimarLogo} alt={t("Turi-Mar")} />
            </div>
            <p>
              {t("Tu compás inteligente para redescubrir la Bahía de Ferrol, las playas vírgenes de Nuevo Chimbote y la gastronomía marina de mayor tradición en la costa de Áncash.")}
            </p>
          </div>
          <div>
            <h4>{t("ENLACES ÚTILES")}</h4>
            <a>Malecón Grau y Bahía El Ferrol</a>
            <a>Plaza Mayor de Nuevo Chimbote</a>
          </div>
          <div>
            <h4>{t("CLIMA Y SEGURIDAD")}</h4>
            <p>
              🌊 <b>{t("Mar y Viento Costero")}</b>
              <br />
              22°C · Vientos SSO 14 km/h
            </p>
          </div>
          <div>
            <h4>{t("COMUNIDAD COSTERA")}</h4>
            <p>
              {t("Comparte tus postales con")} <b>#TuriMar</b>.
            </p>
          </div>
        </div>
        <div className="copyright">
          © 2026 Turi-Mar. {t("Turismo Costero y Rutas de la Provincia del Santa.")}
        </div>
      </footer>
    </>
  );
}
