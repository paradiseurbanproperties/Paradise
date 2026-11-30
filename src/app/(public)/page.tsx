import Link from "next/link";
import Image from "next/image";
import type { Metadata } from "next";
import { getActiveCategories } from "@/features/listings/repository";

export const metadata: Metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const categories = await getActiveCategories().catch(() => []);

  return (
    <main className="site-main circular-home" id="contenido">
      <section aria-labelledby="home-title" className="container circular-hero">
        <div className="circular-hero__copy">
          <h1 id="home-title">Marketplace de artículos <em>reutilizados</em></h1>
          <p className="circular-hero__lead">
            Compra y vende artículos usados o restaurados en México. Busca por categoría,
            condición, precio y zona aproximada.
          </p>
          <form action="/publicaciones" className="circular-search" method="get" role="search">
            <label className="circular-search__field" htmlFor="home-search">
              <span>¿Qué estás buscando?</span>
              <input autoComplete="off" id="home-search" maxLength={100} name="q" placeholder="Muebles, libros, herramientas…" />
            </label>
            <button className="button button--primary" type="submit">Buscar artículos</button>
          </form>
          <Link className="circular-hero__link" href="/publicaciones">Ver todos los artículos <span aria-hidden="true">↗</span></Link>
        </div>
        <figure className="circular-hero__visual">
          <Image
            alt="Silla de madera reparada en un taller con libros usados, cerámica y un textil reutilizado"
            className="circular-hero__image"
            height={1024}
            preload
            src="/images/brand/paradise-circular-workshop.webp"
            width={1536}
          />
        </figure>
      </section>

      {categories.length > 0 ? (
        <nav aria-label="Categorías de artículos" className="container circular-categories">
          <span className="circular-categories__label">Busca por categoría</span>
          <ul>
            {categories.map((category) => (
              <li key={category.id}>
                <Link href={`/publicaciones?category=${category.id}`}>{category.name}</Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <section aria-labelledby="how-title" className="circular-how" id="como-funciona">
        <div className="container circular-how__inner">
          <div className="circular-how__intro">
            <h2 id="how-title">Compra y venta en Paradise.</h2>
            <p>El catálogo, los mensajes y las ofertas viven en un mismo lugar.</p>
          </div>
          <div className="circular-how__steps">
            <article>
              <h3>Encuentra artículos</h3>
              <p>Filtra por precio, estado físico, tipo de reutilización o ubicación aproximada.</p>
            </article>
            <article>
              <h3>Habla con la comunidad</h3>
              <p>Pregunta por una publicación y acuerda detalles directamente en Paradise.</p>
            </article>
            <article>
              <h3>Continúa su uso</h3>
              <p>Compra, vende o entrega artículos para que sigan siendo útiles.</p>
            </article>
          </div>
        </div>
      </section>

      <section aria-labelledby="impact-title" className="container circular-impact" id="impacto">
        <div>
          <h2 id="impact-title">Impacto ambiental.</h2>
          <p>Separamos las operaciones verificables de las estimaciones ambientales y explicamos la metodología detrás de cada dato.</p>
        </div>
        <Link className="button button--secondary" href="/impacto">Ver cómo medimos el impacto</Link>
      </section>
    </main>
  );
}
