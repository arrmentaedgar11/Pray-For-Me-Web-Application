import './Card.css';

function Card({
  title,
  children,
  className = '',
}) {
  return (
    <section className={`card ${className}`}>
      {title && (
        <header className="card-header">
          <h2 className="card-title">
            {title}
          </h2>
        </header>
      )}

      <div className="card-content">
        {children}
      </div>
    </section>
  );
}

export default Card;