import { useTranslation } from 'react-i18next';

export default function FormHeader({ modelo, periodo, year, ejercicio, nif }) {
  const { t } = useTranslation();
  return (
    <div style={{
      background:   '#1A1A2E',
      color:        '#F7F4EF',
      padding:      '16px 20px',
      display:      'flex',
      justifyContent: 'space-between',
      alignItems:   'center',
      borderRadius: '6px 6px 0 0',
      flexWrap:     'wrap',
      gap:          8,
    }}>
      <div>
        <div style={{ fontSize: 10, letterSpacing: 2, color: '#9B8B7A', textTransform: 'uppercase' }}>
          Agencia Tributaria — Autoliquidación
        </div>
        <div style={{ fontSize: 22, fontWeight: 'bold', fontFamily: "'JetBrains Mono', monospace", marginTop: 4 }}>
          Modelo {modelo}
        </div>
        <div style={{ fontSize: 12, color: '#9B8B7A', marginTop: 2 }}>
          {modelo === '303'
            ? t('m303.ivaDevengado').split('—')[0].trim()
            : 'IRPF — Pago Fraccionado'}
        </div>
      </div>
      <div style={{ textAlign: 'right' }}>
        <div style={{ fontSize: 11, color: '#9B8B7A' }}>
          Ejercicio: <strong style={{ color: '#F7F4EF' }}>{ejercicio || year}</strong>
        </div>
        <div style={{ fontSize: 11, color: '#9B8B7A' }}>
          Período: <strong style={{ color: '#F7F4EF' }}>{periodo}</strong>
        </div>
        {nif && (
          <div style={{ fontSize: 11, color: '#9B8B7A' }}>
            NIF: <strong style={{ color: '#F7F4EF' }}>{nif}</strong>
          </div>
        )}
      </div>
    </div>
  );
}
