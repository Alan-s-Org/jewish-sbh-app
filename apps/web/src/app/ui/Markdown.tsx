import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";

/**
 * Markdown simple des pages (titres, listes, liens, gras, italique, paragraphes).
 * Rendu en éléments React, sans HTML injecté.
 */
export function Markdown({ source }: { source: string }) {
  // Un titre est toujours seul dans son bloc, même sans ligne vide avant ou après.
  const blocks = source
    .replace(/\r\n/g, "\n")
    .replace(/^(#{1,3}\s+.*)$/gm, "\n$1\n")
    .split(/\n{2,}/);
  return (
    <div className="flex flex-col gap-3 leading-relaxed">
      {blocks.map((block, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: blocs statiques d'un texte.
        <Fragment key={i}>{renderBlock(block.trim())}</Fragment>
      ))}
    </div>
  );
}

function renderBlock(block: string): ReactNode {
  if (!block) return null;
  const heading = /^(#{1,3})\s+(.*)$/.exec(block);
  if (heading?.[1] && heading[2] !== undefined && !block.includes("\n")) {
    return heading[1].length === 1 ? (
      <h2 className="text-2xl">{inline(heading[2])}</h2>
    ) : (
      <h3 className="mt-1 text-lg">{inline(heading[2])}</h3>
    );
  }
  const lines = block.split("\n");
  if (lines.every((l) => /^\s*[-*]\s+/.test(l))) {
    return (
      <ul className="list-disc space-y-1 pl-5">
        {lines.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lignes statiques.
          <li key={i}>{inline(l.replace(/^\s*[-*]\s+/, ""))}</li>
        ))}
      </ul>
    );
  }
  if (lines.every((l) => /^\s*\d+\.\s+/.test(l))) {
    return (
      <ol className="list-decimal space-y-1 pl-5">
        {lines.map((l, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lignes statiques.
          <li key={i}>{inline(l.replace(/^\s*\d+\.\s+/, ""))}</li>
        ))}
      </ol>
    );
  }
  return (
    <p>
      {lines.map((l, i) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: lignes statiques.
        <Fragment key={i}>
          {i > 0 && <br />}
          {inline(l)}
        </Fragment>
      ))}
    </p>
  );
}

const TOKEN = /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*]+)\*|(?<![\p{L}\d])_([^_]+)_(?![\p{L}\d])/gu;

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  let last = 0;
  let k = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const [, label, href, bold, star, underscore] = m;
    const em = star ?? underscore;
    if (label !== undefined && href !== undefined) out.push(<MdLink key={k++} href={href} label={label} />);
    else if (bold !== undefined) out.push(<strong key={k++}>{bold}</strong>);
    else if (em !== undefined) out.push(<em key={k++}>{em}</em>);
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MdLink({ href, label }: { href: string; label: string }) {
  const cls = "font-medium text-lagon-ink underline";
  if (href.startsWith("/")) {
    return (
      <Link to={href} className={cls}>
        {label}
      </Link>
    );
  }
  if (!/^(https?:|mailto:|tel:)/.test(href)) return <>{label}</>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls}>
      {label}
    </a>
  );
}
