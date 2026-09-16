import "./components.css";

function Badge({
  children,
  variant = "info",
  className = "",
}) {
  return (
    <span className={`pp-badge pp-badge--${variant} ${className}`}>
      {children}
    </span>
  );
}

export default Badge;