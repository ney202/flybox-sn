/** Rendu simple d'un texte légal saisi dans l'admin (paragraphes, titres « ## »). */
export function LegalPage({ title, content, fallback }: { title: string; content: string | null; fallback: string }) {
  const text = content?.trim() || fallback;
  const blocks = text.split(/\n{2,}/);
  return (
    <div className="container-x max-w-3xl py-12">
      <h1 className="text-3xl font-extrabold sm:text-4xl">{title}</h1>
      <div className="prose-fbx mt-8">
        {blocks.map((b, i) =>
          b.startsWith("## ") ? <h2 key={i}>{b.slice(3)}</h2> : <p key={i} className="whitespace-pre-line">{b}</p>,
        )}
      </div>
    </div>
  );
}
