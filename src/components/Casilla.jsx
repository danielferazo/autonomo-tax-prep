// ─── Tax form casilla component (Agencia Tributaria style) ──────────────────
import { fmtNum } from '../utils/fmt';

export default function Casilla({ num, label, sublabel, value, highlight, editable, onChange, color }) {
  const isNeg = parseFloat(value) < 0;
  return (
    <div style={{
      display:        'flex',
      alignItems:    'stretch',
      borderBottom:  '1px solid #C4B8AC',
      background:     highlight ? '#FFF9E8' : 'transparent',
      minHeight:      42,
    }}>
      <div style={{
        width:        52,
        minWidth:     52,
        display:      'flex',
        alignItems:   'center',
        justifyContent: 'center',
        background:    '#1A1A2E',
        color:        '#F7F4EF',
        fontFamily:   "'JetBrains Mono', monospace",
        fontSize:     12,
        fontWeight:   'bold',
        letterSpacing: 0.5,
      }}>
        [{num}]
      </div>
      <div style={{ flex: 1, padding: '8px 12px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ fontSize: 12, color: '#4A3F35', lineHeight: 1.3 }}>{label}</div>
        {sublabel && <div style={{ fontSize: 10, color: '#9B8B7A', marginTop: 2 }}>{sublabel}</div>}
      </div>
      <div style={{
        width:         140,
        minWidth:      140,
        display:       'flex',
        alignItems:    'center',
        justifyContent: 'flex-end',
        padding:       '4px 12px',
        fontFamily:    "'JetBrains Mono', monospace",
        fontSize:      14,
        fontWeight:    highlight ? 'bold' : 'normal',
        color:         color || (isNeg ? '#2E7D32' : highlight ? '#C9392B' : '#1A1A1A'),
        borderLeft:    '1px solid #D4CBC0',
      }}>
        {editable ? (
          <input
            type="number" step="0.01" value={value}
            onChange={(e) => onChange?.(e.target.value)}
            style={{
              width:        '100%',
              textAlign:    'right',
              border:       '1px solid #C4B8AC',
              borderRadius: 3,
              padding:      '3px 6px',
              fontSize:     13,
              fontFamily:   "'JetBrains Mono', monospace",
              background:   '#FFFDE7',
            }}
          />
        ) : (
          fmtNum(value)
        )}
      </div>
    </div>
  );
}
