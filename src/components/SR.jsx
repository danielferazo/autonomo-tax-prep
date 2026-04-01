// Summary row component
export default function SR({ label, value, bold, color }) {
  return (
    <div style={{
      display:       'flex',
      justifyContent: 'space-between',
      padding:       '5px 0',
      fontSize:      13,
      borderBottom:  '1px solid #EDE8E0',
    }}>
      <span style={{ color: '#4A3F35' }}>{label}</span>
      <span style={{
        fontWeight: bold ? 'bold' : 'normal',
        color:      color || '#1A1A1A',
        fontFamily: 'monospace',
      }}>
        {value}
      </span>
    </div>
  );
}
