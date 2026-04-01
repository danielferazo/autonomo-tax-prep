// Generic form field
export default function F({ label, v, s, t = 'text', ph = '', w = 120 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      <label style={lbl}>{label}</label>
      <input
        type={t} value={v} onChange={(e) => s(e.target.value)}
        placeholder={ph}
        style={{
          width:        w,
          padding:     '5px 8px',
          border:      '1px solid #C4B8AC',
          borderRadius: 4,
          fontSize:    13,
          background:   'white',
          fontFamily:  'Georgia, serif',
        }}
      />
    </div>
  );
}

const lbl = { fontSize: 11, color: '#6B5E52', letterSpacing: 0.5 };
