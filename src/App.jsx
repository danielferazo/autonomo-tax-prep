import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import * as Sentry from '@sentry/react';

import { useStore, QUARTERS, DEADLINES } from './store/useStore';
import { validateNif, formatNif } from './utils/validators';

import InvoiceTable from './components/InvoiceTable';
import ExpenseTable  from './components/ExpenseTable';
import Modelo303     from './components/Modelo303';
import Modelo130     from './components/Modelo130';
import TaxSummary    from './components/TaxSummary';

// ─── Sentry init ──────────────────────────────────────────────────────────────
Sentry.init({
  dsn:       import.meta.env.VITE_SENTRY_DSN || '',
  environment: import.meta.env.MODE,
  enabled:   !!import.meta.env.VITE_SENTRY_DSN,
});

// ─── Styles ───────────────────────────────────────────────────────────────────
const ss = { padding: '6px 10px', border: '1px solid #3A3A5C', borderRadius: 4, background: '#2A2A4E', color: '#F7F4EF', fontSize: 13, cursor: 'pointer' };

// ─── App ───────────────────────────────────────────────────────────────────────
export default function App() {
  const { t, i18n } = useTranslation();
  const {
    tab, setTab, quarter, setQuarter, year, setYear,
    nif, setNif, homeOfficePct, setHomeOfficePct,
    invoices, expenses,
    saveProfile, loadProfile,
    parsing, parseStatus, parseErrors, setParseErrors,
    savedProfile,
  } = useStore();

  const [nifTouched, setNifTouched] = useState(false);
  const [lang, setLang]               = useState(i18n.language);

  // ── NIF validation (BUG FIX: NIF now validated) ────────────────────────────
  const nifValidation = validateNif(nif);
  const nifValid     = nifTouched && nif.length > 0 ? nifValidation.valid : null;

  // ── Language toggle ─────────────────────────────────────────────────────────
  function toggleLang() {
    const next = lang === 'es' ? 'en' : 'es';
    i18n.changeLanguage(next);
    setLang(next);
  }

  // ── Deadline warning: within 7 days ─────────────────────────────────────────
  const deadlineWarn = useMemo(() => {
    const deadlineStr = `${DEADLINES[quarter]} ${year}`;
    const d    = new Date(deadlineStr + ' ' + year);
    const now  = new Date();
    const diff = Math.ceil((d - now) / (1000 * 60 * 60 * 24));
    return diff >= 0 && diff <= 7;
  }, [quarter, year]);

  const tabs = [
    { key: 'invoices', label: `${t('nav.invoices')} (${invoices.length})`, icon: '📄' },
    { key: 'expenses', label: `${t('nav.expenses')} (${expenses.length})`, icon: '🧾' },
    { key: 'm303',     label: t('nav.m303'),    icon: '🏛️' },
    { key: 'm130',     label: t('nav.m130'),    icon: '🏛️' },
    { key: 'summary',  label: t('nav.summary'), icon: '📊' },
  ];

  return (
    <div style={{ fontFamily: "'Georgia','Times New Roman',serif", background: '#F7F4EF', minHeight: '100vh', color: '#1A1A1A' }}>

      {/* Header */}
      <div style={{ background: '#1A1A2E', color: '#F7F4EF', padding: '20px 28px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 3, color: '#9B8B7A', textTransform: 'uppercase', marginBottom: 4 }}>
            Agencia Tributaria · Autónomo
          </div>
          <div style={{ fontSize: 22, fontWeight: 'bold', letterSpacing: -0.5 }}>{t('app.title')}</div>
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <select value={quarter} onChange={(e) => setQuarter(+e.target.value)} style={ss}>
            {QUARTERS.map((q, i) => <option key={i} value={i}>{q}</option>)}
          </select>
          <input type="number" value={year} onChange={(e) => setYear(+e.target.value)} style={{ ...ss, width: 80 }} />
          <button onClick={toggleLang}
            style={{ padding: '6px 12px', border: '1px solid #3A3A5C', borderRadius: 4, background: '#2A2A4E', color: '#F7F4EF', fontSize: 13, cursor: 'pointer', fontFamily: 'monospace', fontWeight: 'bold' }}>
            {lang === 'es' ? 'EN' : 'ES'}
          </button>
          {deadlineWarn ? (
            <div style={{ background: '#C9392B', color: 'white', padding: '6px 12px', borderRadius: 4, fontSize: 12, fontFamily: 'monospace', animation: 'pulse 2s infinite' }}>
              ⚠ {t('quarter.deadline')}: {DEADLINES[quarter]}
            </div>
          ) : (
            <div style={{ background: '#2E7D32', color: 'white', padding: '6px 12px', borderRadius: 4, fontSize: 12, fontFamily: 'monospace' }}>
              {t('quarter.deadline')}: {DEADLINES[quarter]}
            </div>
          )}
        </div>
      </div>

      {/* Settings bar */}
      <div style={{ background: '#EDE8E0', padding: '10px 28px', display: 'flex', gap: 20, alignItems: 'center', flexWrap: 'wrap', borderBottom: '1px solid #D4CBC0' }}>
        {/* NIF with validation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span style={{ color: '#6B5E52' }}>{t('settings.nif')}:</span>
          <input type="text" value={nif}
            onChange={(e) => { setNifTouched(true); setNif(formatNif(e.target.value)); }}
            placeholder={t('settings.nifPlaceholder')}
            style={{
              width:        110,
              padding:      '3px 6px',
              border:       '1px solid #C4B8AC',
              borderRadius: 4,
              fontSize:     13,
              background:   'white',
              ...(nifValid !== null ? {
                borderColor: nifValid ? '#2E7D32' : '#C9392B',
                background:  nifValid ? '#F1F8E9' : '#FFF3F0',
              } : {}),
            }} />
          {nifValid !== null && (
            <span style={{ fontSize: 11, color: nifValid ? '#2E7D32' : '#C9392B', fontFamily: 'monospace' }}>
              {nifValid ? '✓' : '✗'}
            </span>
          )}
        </div>

        {/* Home office % */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
          <span style={{ color: '#6B5E52' }}>{t('settings.homeOffice')}:</span>
          <input type="number" min={0} max={100} value={homeOfficePct}
            onChange={(e) => setHomeOfficePct(+e.target.value)}
            style={{ width: 55, padding: '3px 6px', border: '1px solid #C4B8AC', borderRadius: 4, fontSize: 13, background: 'white' }} />
          <span style={{ color: '#9B8B7A', fontSize: 11 }}>{t('settings.homeOfficeHint')}</span>
        </div>

        <button onClick={saveProfile} style={btnSec}>{t('settings.save')}</button>
        {savedProfile && <button onClick={loadProfile} style={btnSec}>{t('settings.load')}</button>}
      </div>

      {/* Parsing status */}
      {parsing && (
        <div style={{ background: '#1A1A2E', color: '#F7F4EF', padding: '10px 28px', fontSize: 13, fontFamily: 'monospace' }}>
          ⏳ {parseStatus}
        </div>
      )}

      {/* Parse errors */}
      {parseErrors.length > 0 && !parsing && (
        <div style={{ background: '#FFF3F0', border: '1px solid #FFCDD2', padding: '12px 28px', fontSize: 12, color: '#C62828' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: parseErrors.length > 1 ? 6 : 0 }}>
            <strong>⚠ {parseErrors.length} issue{parseErrors.length > 1 ? 's' : ''} during parsing:</strong>
            <button onClick={() => setParseErrors([])} style={{ background: 'none', border: 'none', color: '#C62828', cursor: 'pointer', fontSize: 14 }}>✕</button>
          </div>
          {parseErrors.map((err, i) => (
            <div key={i} style={{ padding: '2px 0', fontFamily: 'monospace', fontSize: 11 }}>· {err}</div>
          ))}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', borderBottom: '2px solid #D4CBC0', background: '#EDE8E0', paddingLeft: 28, flexWrap: 'wrap' }}>
        {tabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} style={{
            padding:       '12px 18px',
            border:        'none',
            borderBottom:  tab === t.key ? '3px solid #1A1A2E' : '3px solid transparent',
            background:    'transparent',
            fontSize:      13,
            fontFamily:    'Georgia, serif',
            fontWeight:     tab === t.key ? 'bold' : 'normal',
            color:          tab === t.key ? '#1A1A2E' : '#6B5E52',
            cursor:         'pointer',
            letterSpacing:  0.5,
          }}>
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div style={{ padding: '24px 28px', maxWidth: 1200 }}>
        {tab === 'invoices' && <InvoiceTable />}
        {tab === 'expenses' && <ExpenseTable />}
        {tab === 'm303'     && <Modelo303 />}
        {tab === 'm130'     && <Modelo130 />}
        {tab === 'summary' && <TaxSummary />}
      </div>

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.6; } }
        @media (max-width: 768px) {
          div[style*="grid-template-columns: 1fr 1fr"] { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}

const btnSec = { padding: '5px 12px', background: 'transparent', color: '#4A3F35', border: '1px solid #C4B8AC', borderRadius: 4, cursor: 'pointer', fontSize: 12, fontFamily: 'Georgia, serif' };
