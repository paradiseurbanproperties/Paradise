export default function HomePage() {
  return (
    <main className="site-main" id="contenido">
      <section aria-labelledby="home-title" className="container hero">
        <div className="hero__content">
          <p className="eyebrow"><span aria-hidden="true" className="eyebrow__dot" /> Marketplace de economía circular</p>
          <h1 id="home-title">Dale una segunda vida.</h1>
          <p className="hero__description">
            Construye un mejor planeta. Paradise se está transformando en un espacio para comprar,
            vender, reutilizar, restaurar y reciclar artículos.
          </p>
          <p className="hero__note">
            Estamos preparando la plataforma. El catálogo y las operaciones aún no están disponibles.
          </p>
        </div>
      </section>

      <section aria-labelledby="principios-title" className="section section--soft" id="principios">
        <div className="container">
          <div className="section-heading">
            <p className="eyebrow">Una idea sencilla</p>
            <h2 id="principios-title">Los objetos merecen más de una historia.</h2>
            <p>El marketplace se diseñará alrededor de prácticas que extienden la vida útil de las cosas.</p>
          </div>
          <div className="principles-grid">
            <article className="principle-card">
              <span className="principle-card__number">01</span>
              <h3>Reutilizar</h3>
              <p>Encontrar un nuevo hogar para artículos que todavía pueden ser útiles.</p>
            </article>
            <article className="principle-card">
              <span className="principle-card__number">02</span>
              <h3>Restaurar</h3>
              <p>Dar valor al cuidado, la reparación y el trabajo de recuperar objetos.</p>
            </article>
            <article className="principle-card">
              <span className="principle-card__number">03</span>
              <h3>Recuperar</h3>
              <p>Impulsar el aprovechamiento responsable de materiales y recursos.</p>
            </article>
          </div>
        </div>
      </section>

      <section aria-labelledby="project-title" className="section" id="proyecto">
        <div className="container">
          <div className="project-note">
            <div>
              <p className="eyebrow">Construcción por etapas</p>
              <h2 id="project-title">Primero, una base confiable.</h2>
              <p>
                Estamos reconstruyendo Paradise desde su arquitectura, seguridad y experiencia de uso.
                Las publicaciones, cuentas y operaciones se incorporarán cuando estén implementadas y verificadas.
              </p>
            </div>
            <span aria-label="Desarrollo en progreso" className="project-note__stamp">En<br />proceso</span>
          </div>
        </div>
      </section>
    </main>
  );
}
