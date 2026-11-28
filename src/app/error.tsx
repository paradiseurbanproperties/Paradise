"use client";

export default function ErrorPage({
  reset,
}: Readonly<{
  error: Error & { digest?: string };
  reset: () => void;
}>) {
  return (
    <main className="container message-page">
      <p className="eyebrow">Paradise</p>
      <h1>Ocurrió un error inesperado.</h1>
      <p>Vuelve a intentarlo. Si el problema continúa, regresa al inicio.</p>
      <button className="action-button" onClick={reset} type="button">Reintentar</button>
    </main>
  );
}
