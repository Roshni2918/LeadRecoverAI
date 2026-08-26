export default function ChartCard({ title, children, actions }) {
  return (
    <div className="card">
      <div className="card-header">
        <span className="card-title">{title}</span>
        {actions && <div>{actions}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}
