export default function ErrorMessage({ message }) {
  if (!message) return null;
  return (
    <div className="error-box">
      {'\u26A0'} {message}
    </div>
  );
}
