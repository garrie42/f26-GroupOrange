import "./components.css";

function Card({
  children,
  title,
  subtitle,
  className = "",
}) {
  return (
    <div className={`pp-card ${className}`}>
      {(title || subtitle) && (
        <div className="pp-card-header">
          {title && <h3 className="pp-card-title">{title}</h3>}
          {subtitle && <p className="pp-card-subtitle">{subtitle}</p>}
        </div>
      )}

      <div className="pp-card-content">
        {children}
      </div>
    </div>
  );
}

export default Card;