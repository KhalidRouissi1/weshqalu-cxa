import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export default function AnswerMarkdown({ text }: { text: string }) {
  return <div className="member-answer-text">
    <ReactMarkdown remarkPlugins={[remarkGfm]} skipHtml components={{
      a: ({ href, children }) => href ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
      // Assistant text cannot load remote images or tracking pixels.
      img: ({ alt }) => <span>{alt || ""}</span>,
      table: ({ children }) => <div className="member-answer-table"><table>{children}</table></div>,
    }}>{text}</ReactMarkdown>
  </div>;
}
