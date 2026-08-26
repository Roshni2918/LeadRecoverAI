export default function LoadingSpinner({ text }) {
  return (
    <div className="spinner-container">
      <div>
        <div className="spinner" />
        {text && (
          <div style={{ marginTop: 12, fontSize: 14, color: 'var(--text-muted)', textAlign: 'center' }}>
            {text}
          </div>
        )}
      </div>
    </div>
  );
}
