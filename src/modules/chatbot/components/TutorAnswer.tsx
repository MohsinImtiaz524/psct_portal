"use client";

import { useMemo } from "react";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { parseTutorDiagram, transformTutorProse, tutorDiagramLanguage } from "../tutor-diagram";
import { TutorDiagramView } from "./TutorDiagramView";

function normalizeTutorMarkdown(content: string) {
  return transformTutorProse(content, prose => prose
    .replace(/\\\[([\s\S]*?)\\\]/g, (_match, math: string) => `\n$$\n${math}\n$$\n`)
    .replace(/\\\(([\s\S]*?)\\\)/g, (_match, math: string) => `$${math}$`)
    .replace(/\\(\*\*|__)/g, "$1"));
}

const components: Components = {
  h1: ({ children }) => <h1 className="mb-3 mt-5 text-lg font-semibold first:mt-0">{children}</h1>,
  h2: ({ children }) => <h2 className="mb-2 mt-4 text-base font-semibold first:mt-0">{children}</h2>,
  h3: ({ children }) => <h3 className="mb-2 mt-3 text-sm font-semibold first:mt-0">{children}</h3>,
  p: ({ children }) => <p className="mb-3 leading-7 last:mb-0">{children}</p>,
  ul: ({ children }) => <ul className="mb-3 list-disc space-y-1 pl-5 last:mb-0">{children}</ul>,
  ol: ({ children }) => <ol className="mb-3 list-decimal space-y-1 pl-5 last:mb-0">{children}</ol>,
  li: ({ children }) => <li className="pl-1 leading-7">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
  blockquote: ({ children }) => <blockquote className="my-3 border-l-2 border-brand-lavender pl-4 text-muted-foreground">{children}</blockquote>,
  hr: () => <hr className="my-4 border-border" />,
  table: ({ children }) => <div className="my-3 max-w-full overflow-x-auto rounded-lg border"><table className="w-full border-collapse text-sm">{children}</table></div>,
  thead: ({ children }) => <thead className="bg-muted/70 text-left">{children}</thead>,
  th: ({ children }) => <th className="border-b px-3 py-2 font-semibold">{children}</th>,
  td: ({ children }) => <td className="border-b px-3 py-2 align-top last:border-b-0">{children}</td>,
  code: ({ children, className }) => <code className={className ? `${className} font-mono text-[0.9em]` : "rounded bg-muted px-1 py-0.5 font-mono text-[0.9em]"}>{children}</code>,
  a: ({ children, href }) => <a href={href} target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">{children}</a>,
};

export function TutorAnswer({ content, streaming = false }: { content: string; streaming?: boolean }) {
  const renderers = useMemo<Components>(() => ({
    ...components,
    pre: ({ children, node }) => {
      const code = node?.children[0];
      const classes = code?.type === "element" ? code.properties.className : undefined;
      if (code?.type === "element" && Array.isArray(classes) && classes.includes(`language-${tutorDiagramLanguage}`)) {
        const source = code.children.map(child => child.type === "text" ? child.value : "").join("");
        const diagram = parseTutorDiagram(source);
        if (diagram) return <TutorDiagramView diagram={diagram} />;
        return <p role="status" className="my-3 text-sm text-muted-foreground">
          {streaming ? "Preparing the diagram…" : "The diagram couldn’t be displayed."}
        </p>;
      }
      return <pre className="my-3 max-w-full overflow-x-auto rounded-lg bg-muted p-3 text-sm">{children}</pre>;
    },
  }), [streaming]);

  return <div className="min-w-0 max-w-full break-words text-base leading-7">
    <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[[rehypeKatex, { throwOnError: false }]]} components={renderers}>
      {normalizeTutorMarkdown(content)}
    </ReactMarkdown>
  </div>;
}
