import Link from "next/link";
import { LineIcon } from "@/components/ui/line-icon";
import Image from "next/image";
import type { Metadata } from "next";
import { getActiveCategories } from "@/features/listings/repository";
import { getCurrentPublicIdentity } from "@/features/auth/dal";
import { getFavoriteListingIds } from "@/features/favorites/repository";
import { MarketplaceListingCard } from "@/features/search/marketplace-listing-card";
import { getLatestMarketplaceListings } from "@/features/search/repository";

export const metadata: Metadata = { alternates: { canonical: "/" } };
export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [categories, listings, identity] = await Promise.all([
    getActiveCategories().catch(() => []),
    getLatestMarketplaceListings(8).catch(() => []),
    getCurrentPublicIdentity().catch(() => null),
  ]);
  const favoriteIds = identity && listings.length
    ? await getFavoriteListingIds(identity.userId, listings.map(({ id }) => id)).catch(() => new Set<string>())
    : new Set<string>();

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
          <Link className="circular-hero__link" href="/publicaciones">Ver todos los artículos <LineIcon className="circular-hero__link-icon" name="arrow-up-right" /></Link>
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

      <section aria-label="Otras formas de participar" className="container home-community-links">
        <Link href="/mayoreo"><span className="eyebrow">Para comprar en volumen</span><strong>Ventas al mayoreo</strong><span>Precios preferenciales y cotización directa.</span></Link>
        <Link href="/donaciones"><span className="eyebrow">Para compartir recursos</span><strong>Donaciones</strong><span>Responde a solicitudes de escuelas e instituciones.</span></Link>
      </section>

      {listings.length > 0 ? (
        <section aria-labelledby="home-listings-title" className="container home-listings">
          <div className="home-listings__heading">
            <div>
              <p className="eyebrow">Lo más reciente de la comunidad</p>
              <h2 id="home-listings-title">Artículos recién publicados.</h2>
            </div>
            <Link className="quiet-link" href="/publicaciones">Ver todos los artículos <LineIcon className="circular-hero__link-icon" name="arrow-up-right" /></Link>
          </div>
          <div className="marketplace-grid">
            {listings.map((listing) => (
              <MarketplaceListingCard
                isAuthenticated={Boolean(identity)}
                isFavorite={favoriteIds.has(listing.id)}
                isOwnListing={identity?.profile.username === listing.seller_username}
                key={listing.id}
                listing={listing}
                returnTo="/"
              />
            ))}
          </div>
        </section>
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
          <h2 id="impact-title">Impacto ambiental y social.</h2>
          <p>Además de las ventas circulares, contamos donaciones recibidas por instituciones y escuelas beneficiadas. También mostramos el material orgánico que las personas declaran haber entregado cuando se confirma la recepción.</p>
          <p>Las cifras describen actividad registrada; no prueban por sí solas emisiones o residuos evitados. Si no hay una fuente y una metodología adecuadas, mostramos esas estimaciones como no disponibles.</p>
        </div>
        <Link className="button button--secondary" href="/impacto">Consultar las estadísticas</Link>
      </section>
    </main>
  );
}
