// Big number display
export default function BN({ label, value, color }) {
  return (
    <div>
      <div style={{ fontSize: 11, color: '#9B8B7A', letterSpacing: 1, textTransform: 'uppercase', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 28, fontWeight: 'bold', color: color || 'white', fontFamily: "'JetBrains Mono', monospace" }}>
        {value}
      </div>
    </div>
  );
}
