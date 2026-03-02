export default function Spinner({ label = 'Loading…' }: { label?: string }) {
  return (
    <div className="spinner-container">
      <div className="spinner" aria-label={label} />
      <span className="spinner-label">{label}</span>
    </div>
  );
}
