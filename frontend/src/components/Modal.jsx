import "./components.css";

function Modal({
  isOpen,
  onClose,
  title,
  children,
}) {
  if (!isOpen) return null;

  return (
    <div className="pp-modal-overlay" onClick={onClose}>
      <div
        className="pp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pp-modal-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="pp-modal-header">
          <h2 id="pp-modal-title" className="pp-modal-title">
            {title}
          </h2>

          <button
            type="button"
            className="pp-modal-close"
            onClick={onClose}
            aria-label="Close modal"
          >
            ×
          </button>
        </div>

        <div className="pp-modal-content">
          {children}
        </div>
      </div>
    </div>
  );
}

export default Modal;