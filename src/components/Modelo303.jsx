import { useTranslation } from 'react-i18next';
import { useStore, isInQuarter } from '../store/useStore';
import { fmtNum } from '../utils/fmt';
import SectionHeader from './SectionHeader';
import FormHeader from './FormHeader';

const fmt = (n) => '€' + fmtNum(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

export default function Modelo303() {
  const { t }   = useTranslation();
  const {
    invoices, expenses, quarter, year, nif,
    prior303, setPrior303,
  } = useStore();

  // ── Filter: only invoices with datePaid in this quarter count ──────────────
  const realizedInvoices = invoices.filter((i) => isInQuarter(i.datePaid, quarter, year));

  // ── IVA Devengado (output/collected) ───────────────────────────────────────
  const numOperations    = realizedInvoices.length;
  const totalGross       = realizedInvoices.reduce((s, i) => s + i.gross, 0);
  const totalIvaCollected= realizedInvoices.reduce((s, i) => s + i.ivaCollected, 0);
  const baseImponible    = totalGross - totalIvaCollected;  // base without IVA
  const ivaRepercutido  = totalIvaCollected;

  // ── IVA Deducible (input/paid) — BUG FIX: filter by quarter + apply deductPct to ivaPaid
  const qExpenses        = expenses.filter((e) => isInQuarter(e.datePaid, quarter, year));
  // [28] Base imponible: gross × deductPct for expenses that have IVA
  const cas28            = qExpenses.reduce((s, e) => s + (e.ivaPaid > 0 ? e.gross * e.deductPct : 0), 0);
  // [29] Cuota deducible: ivaPaid × deductPct (NOT full ivaPaid!)
  // This is the critical fix: rent 20% deductible × 21% IVA → only 20% of the IVA is reclaimable
  const ivaSoportado     = qExpenses.reduce((s, e) => s + (e.ivaPaid > 0 ? e.ivaPaid * e.deductPct : 0), 0);

  const ivaDevengado     = ivaRepercutido;
  const ivaDeducible     = ivaSoportado;
  const diferencia       = ivaDevengado - ivaDeducible;
  const resultado303     = diferencia - prior303;

  const periodo  = ['1T', '2T', '3T', '4T'][quarter];
  const deadline = ['April 20', 'July 20', 'October 20', 'January 20'][quarter];

  return (
    <div>
      <div style={{ ...card, padding: 0, overflow: 'hidden' }}>
        <FormHeader modelo="303" periodo={periodo} year={year} ejercicio={year} nif={nif} />

        {/* Identification */}
        <div style={{ padding: '12px 20px', background: '#F7F4EF', borderBottom: '1px solid #D4CBC0', fontSize: 12 }}>
          <span style={{ color: '#6B5E52' }}>{t('m303.sujetoPasivo')}: </span>
          <strong>{nif || '—'}</strong>
          <span style={{ marginLeft: 20, color: '#6B5E52' }}>{t('m303.periodo')}: </span>
          <strong>{periodo} ({year})</strong>
          <span style={{ marginLeft: 20, color: '#6B5E52' }}>{t('m303.regimen')}: </span>
          <strong>{t('m303.general')}</strong>
        </div>

        {/* IVA Devengado */}
        <SectionHeader title={t('m303.ivaDevengado')} />
        <Cas num="01" label="Nº de operaciones"          sublabel="Number of invoices issued" value={numOperations} />
        <Cas num="02" label="Base imponible"             sublabel="Taxable base (gross minus IVA)" value={baseImponible} />
        <Cas num="03" label="Cuota (IVA repercurtido)"   sublabel="IVA collected from clients"  value={ivaRepercutido} highlight />

        {/* IVA Deducible */}
        <SectionHeader title={t('m303.ivaDeducible')} />
        <Cas num="28" label="Base imponible (gastos deducibles)" sublabel="Taxable base of deductible expenses with IVA" value={cas28} />
        <Cas num="29" label="Cuota (IVA soportado deducible)"   sublabel={`Deductible IVA — ivaPaid × deductPct per category (e.g. rent 20%×21%=4.2%)`} value={ivaSoportado} highlight />

        {/* Result */}
        <SectionHeader title={t('m303.resultado')} color="#1A1A2E" />
        <Cas num="40" label="Suma de cuotas IVA devengado" sublabel="Total IVA devengado [03]" value={ivaDevengado} />
        <Cas num="41" label="Suma de IVA deducible"        sublabel="Total IVA deducible [29]" value={ivaDeducible} />
        <Cas num="45" label="Diferencia [40] − [41]"       sublabel="IVA devengado minus IVA deducible" value={diferencia} highlight />
        <Cas num="64" label="Resultado autoliquidaciones anteriores" sublabel="Prior 303 filings this year (enter if applicable)" value={prior303} editable onChange={(v) => setPrior303(parseFloat(v) || 0)} />
        <Cas
          num="69" label="Resultado de la autoliquidación"
          sublabel="FINAL RESULT — [45] minus [64]"
          value={resultado303} highlight
          color={resultado303 > 0 ? '#C9392B' : '#2E7D32'}
        />

        {/* Outcome */}
        <div style={{
          padding:      '16px 20px',
          background:   resultado303 > 0 ? '#FFF3F0' : '#F0FFF4',
          borderTop:    `3px solid ${resultado303 > 0 ? '#C9392B' : '#2E7D32'}`,
          display:      'flex',
          justifyContent: 'space-between',
          alignItems:   'center',
        }}>
          <div>
            <div style={{ fontSize: 11, color: '#6B5E52', letterSpacing: 1, textTransform: 'uppercase' }}>
              {resultado303 > 0 ? t('m303.toPay') : resultado303 < 0 ? t('m303.refund') : t('m303.noActivity')}
            </div>
            <div style={{ fontSize: 28, fontWeight: 'bold', fontFamily: "'JetBrains Mono', monospace", color: resultado303 > 0 ? '#C9392B' : '#2E7D32', marginTop: 4 }}>
              {fmt(Math.abs(resultado303))}
            </div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 12, color: '#6B5E52' }}>
            <div>{t('quarter.deadline')}: <strong>{deadline}</strong></div>
            <div>{t('quarter.fileOnline')}</div>
          </div>
        </div>
      </div>

      <div style={{ marginTop: 16, padding: '14px 18px', background: '#E8F4FD', border: '1px solid #90CAF9', borderRadius: 6, fontSize: 12, color: '#1565C0', lineHeight: 1.5 }}>
        <strong>{t('m303.howTo')}:</strong> {t('m303.howToText', { periodo })}.{' '}
        {t('m303.keyNumbers')}{' '}{t('m303.sinActividad')}
      </div>
    </div>
  );
}

// ─── Mini Casilla (inline) ───────────────────────────────────────────────────
function Cas({ num, label, sublabel, value, highlight, editable, onChange, color }) {
  const isNeg = parseFloat(value) < 0;
  return (
    <div style={{ display: 'flex', alignItems: 'stretch', borderBottom: '1px solid #C4B8AC', background: highlight ? '#FFF9E8' : 'transparent', minHeight: 42 }}>
      <div style={{ width: 52, minWidth: 52, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1A1A2E', color: '#F7F4EF', fontFamily: "'JetBrains Mono', monospace", fontSize: 12, fontWeight: 'bold', letterSpacing: 0.5 }}>[{num}]</div>
      <div style={{ flex: 1, padding: '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 12, color: '#4A3F35', lineHeight: 1.3 }}>{label}</div>
        {sublabel && <div style={{ fontSize: 10, color: '#9B8B7A', marginTop: 2 }}>{sublabel}</div>}
      </div>
      <div style={{ width: 140, minWidth: 140, display: 'flex', alignItems: 'center', justifyContent: 'flex-end', padding: '4px 12px', fontFamily: "'JetBrains Mono', monospace", fontSize: 14, fontWeight: highlight ? 'bold' : 'normal', color: color || (isNeg ? '#2E7D32' : highlight ? '#C9392B' : '#1A1A1A'), borderLeft: '1px solid #D4CBC0' }}>
        {editable ? (
          <input type="number" step="0.01" value={value} onChange={(e) => onChange?.(e.target.value)}
            style={{ width: '100%', textAlign: 'right', border: '1px solid #C4B8AC', borderRadius: 3, padding: '3px 6px', fontSize: 13, fontFamily: "'JetBrains Mono', monospace", background: '#FFFDE7' }} />
        ) : fmtNum(value)}
      </div>
    </div>
  );
}

const card = { background: 'white', border: '1px solid #D4CBC0', borderRadius: 6, padding: '16px 20px', marginBottom: 16 };
