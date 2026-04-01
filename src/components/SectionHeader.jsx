export default function SectionHeader({ title, color }) {
  return (
    <div style={{
      padding:        '8px 12px',
      background:     color || '#EDE8E0',
      fontSize:       11,
      fontWeight:     'bold',
      letterSpacing:  1.5,
      textTransform:  'uppercase',
      color:          color === '#1A1A2E' ? '#F7F4EF' : '#4A3F35',
      borderBottom:   '2px solid #1A1A2E',
    }}>
      {title}
    </div>
  );
}
