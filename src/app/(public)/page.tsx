import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { alternates: { canonical: "/" } };

export default function HomePage() {
  return (
    <main className="site-main" id="contenido">
      <section aria-labelledby="home-title" className="container hero">
        <div className="hero__content">
          <p className="eyebrow"><span aria-hidden="true" className="eyebrow__dot" /> Marketplace de economía circular</p>
          <h1 id="home-title">Dale una segunda vida.</h1>
          <p className="hero__description">
            Construye un mejor planeta. Encuentra artículos reutilizados, restaurados y recuperados
            para que sigan siendo útiles.
          </p>
          <form action="/publicaciones" className="hero-search" method="get" role="search">
            <label className="form-field" htmlFor="home-search">
              <span>¿Qué te gustaría encontrar?</span>
              <input autoComplete="off" id="home-search" maxLength={100} name="q" placeholder="Busca muebles, libros, herramientas…" />
            </label>
            <button className="button button--primary" type="submit">Buscar artículos</button>
          </form>
          <Link className="hero__browse-link" href="/publicaciones">Explorar todo el catálogo <span aria-hidden="true">→</span></Link>
        </div>
      </section>

      <section aria-labelledby="principios-title" className="section section--soft" id="principios">
        <div className="container">
          <div className="section-heading">
            <p className="eyebrow">Una idea sencilla</p>
            <h2 id="principios-title">Los objetos merecen más de una historia.</h2>
            <p>El marketplace reúne artículos publicados por la comunidad y promueve prácticas que extienden su vida útil.</p>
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
                Las publicaciones visibles se consultan desde el catálogo real. Puedes conversar,
                hacer ofertas y completar una operación con pagos simulados.
              </p>
            </div>
            <span aria-label="Desarrollo en progreso" className="project-note__stamp">En<br />proceso</span>
          </div>
        </div>
      </section>
    </main>
  );
}
