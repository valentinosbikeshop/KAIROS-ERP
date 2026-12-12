import { ImageResponse } from 'next/og';
import { CANONICAL_FALLBACK_DOMAIN } from '@/lib/constants';

export const runtime = 'nodejs';

export const alt = 'FIGURA — Arquitectura Financiera & ERP Multi-Rubro Chile';

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = 'image/png';

const PILL_BADGES = [
  '9 Rubros Multi-Empresa',
  'CLP Fijo 12 Meses',
  'IVA F29 & Retención 15,25%',
  'Portal /q Digital',
];

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '44px',
          backgroundColor: '#06070A',
          backgroundImage:
            'radial-gradient(circle at 14% 12%, rgba(216, 195, 158, 0.16) 0%, rgba(6, 7, 10, 0) 48%), radial-gradient(circle at 86% 88%, rgba(94, 137, 232, 0.14) 0%, rgba(6, 7, 10, 0) 46%)',
          color: '#EEF1F6',
          fontFamily: 'sans-serif',
        }}
      >
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '44px 48px',
            borderRadius: '28px',
            border: '1px solid rgba(216, 195, 158, 0.30)',
            backgroundColor: '#0B0D13',
            backgroundImage:
              'linear-gradient(150deg, rgba(24, 28, 40, 0.92) 0%, rgba(10, 13, 20, 0.96) 100%)',
          }}
        >
          {/* Top Brand Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
              <svg width="52" height="52" viewBox="0 0 44 44" fill="none">
                <path
                  d="M17.24 23.8L12.38 26.6L12.38 8.95L22 3.4L38.11 12.7L38.11 18.3L21.18 8.53L21.18 16.97L17.24 19.25Z"
                  fill="#D8C39E"
                />
                <path
                  d="M22.82 16.98L22.83 11.37L38.11 20.19L38.11 31.3L22 40.6L17.15 37.8L34.08 28.02L26.77 23.8L26.76 19.25Z"
                  fill="#EEF1F6"
                />
                <path
                  d="M25.94 25.22L30.79 28.03L15.51 36.86L5.89 31.3L5.89 12.7L10.74 9.9L10.74 29.45L18.05 25.23L22 27.5Z"
                  fill="#75849B"
                />
              </svg>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <span
                  style={{
                    fontSize: '28px',
                    fontWeight: 700,
                    letterSpacing: '0.24em',
                    color: '#EEF1F6',
                  }}
                >
                  FIGURA
                </span>
                <div
                  style={{
                    width: '1px',
                    height: '22px',
                    backgroundColor: 'rgba(216, 195, 158, 0.35)',
                  }}
                />
                <span
                  style={{
                    fontSize: '16px',
                    fontWeight: 600,
                    letterSpacing: '0.22em',
                    color: '#D8C39E',
                  }}
                >
                  ERP
                </span>
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 16px',
                borderRadius: '999px',
                border: '1px solid rgba(216, 195, 158, 0.28)',
                backgroundColor: 'rgba(216, 195, 158, 0.08)',
                fontSize: '13px',
                fontWeight: 600,
                letterSpacing: '0.14em',
                color: '#EDE0C8',
              }}
            >
              CHILE · SII F29 &amp; LEY 21.719
            </div>
          </div>

          {/* Main Executive Headline & Subtitle */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <span
                style={{
                  fontSize: '64px',
                  fontWeight: 700,
                  letterSpacing: '-0.03em',
                  lineHeight: 1.05,
                  color: '#EEF1F6',
                }}
              >
                FIGURA
              </span>
              <span
                style={{
                  fontSize: '38px',
                  fontWeight: 600,
                  letterSpacing: '-0.02em',
                  lineHeight: 1.15,
                  color: '#D8C39E',
                }}
              >
                Arquitectura Financiera &amp; ERP Multi-Rubro
              </span>
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: '23px',
                lineHeight: 1.4,
                color: '#A3AFC2',
                maxWidth: '920px',
              }}
            >
              Arquitectura Financiera, Cotizador IA OCR &amp; Control Tributario SII F29 en Vivo
            </div>
          </div>

          {/* Bottom Pills & Domain */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              width: '100%',
              paddingTop: '20px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            }}
          >
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
              {PILL_BADGES.map((badge) => (
                <div
                  key={badge}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    padding: '9px 16px',
                    borderRadius: '999px',
                    border: '1px solid rgba(216, 195, 158, 0.28)',
                    backgroundColor: 'rgba(216, 195, 158, 0.09)',
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#EDE0C8',
                  }}
                >
                  {badge}
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                fontSize: '16px',
                fontWeight: 600,
                letterSpacing: '0.08em',
                color: '#D8C39E',
              }}
            >
              {CANONICAL_FALLBACK_DOMAIN}
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
