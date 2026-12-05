import React from 'react';

interface MarkdownContentProps {
  content: string;
}

function renderInline(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  const regex =
    /(\[[^\]]+\]\(https?:\/\/[^)\s]+\)|<https?:\/\/[^>\s]+>|https?:\/\/[^\s<>)]+|\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('[')) {
      const linkMatch = token.match(/^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/);
      if (linkMatch) {
        nodes.push(
          <a
            key={key++}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-300 underline decoration-indigo-400/50 hover:text-indigo-200"
          >
            {linkMatch[1]}
          </a>
        );
      } else {
        nodes.push(token);
      }
    } else if (
      (token.startsWith('<http://') || token.startsWith('<https://')) &&
      token.endsWith('>')
    ) {
      const url = token.slice(1, -1);
      nodes.push(
        <a
          key={key++}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-indigo-300 underline decoration-indigo-400/50 hover:text-indigo-200"
        >
          {url}
        </a>
      );
    } else if (token.startsWith('http://') || token.startsWith('https://')) {
      nodes.push(
        <a
          key={key++}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          className="break-all text-indigo-300 underline decoration-indigo-400/50 hover:text-indigo-200"
        >
          {token}
        </a>
      );
    } else if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-white">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic text-gray-200">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-white/10 px-1 py-0.5 font-mono text-[11px] text-indigo-200"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const MarkdownContent: React.FC<MarkdownContentProps> = ({
  content,
}) => {
  const cleaned = content.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!cleaned) return null;

  const lines = cleaned.split('\n');
  const elements: React.ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++;
      elements.push(
        <pre
          key={key++}
          className="my-1.5 overflow-x-auto rounded-lg bg-black/50 p-2 font-mono text-[11px] text-indigo-200"
        >
          <code>{codeLines.join('\n')}</code>
        </pre>
      );
      continue;
    }

    // Headings
    const headingMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (headingMatch) {
      elements.push(
        <p key={key++} className="mt-2 mb-1 text-xs font-bold text-white">
          {renderInline(headingMatch[2])}
        </p>
      );
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i++;
      }
      elements.push(
        <ul key={key++} className="my-1.5 list-disc space-y-1 pl-4 text-left">
          {items.map((item, idx) => (
            <li key={idx} className="text-xs leading-relaxed text-gray-200">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+\.\s+/, ''));
        i++;
      }
      elements.push(
        <ol key={key++} className="my-1.5 list-decimal space-y-1 pl-4 text-left">
          {items.map((item, idx) => (
            <li key={idx} className="text-xs leading-relaxed text-gray-200">
              {renderInline(item)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Markdown table (| col1 | col2 |)
    if (/^\s*\|.+\|\s*$/.test(line)) {
      const tableLines: string[] = [];
      while (
        i < lines.length &&
        (/^\s*\|.+\|\s*$/.test(lines[i]) || !lines[i].trim())
      ) {
        if (lines[i].trim()) {
          tableLines.push(lines[i].trim());
        } else if (
          i + 1 < lines.length &&
          !/^\s*\|.+\|\s*$/.test(lines[i + 1])
        ) {
          break;
        }
        i++;
      }

      const parseRow = (row: string) =>
        row
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());

      const isSeparator = (row: string) =>
        /^\|[\s:-]+(\|[\s:-]+)*\|?$/.test(row);

      if (tableLines.length >= 2) {
        const headers = parseRow(tableLines[0]);
        const bodyRows = tableLines
          .slice(1)
          .filter((r) => !isSeparator(r))
          .map(parseRow);

        elements.push(
          <div
            key={key++}
            className="my-2 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.02]"
          >
            <table className="w-full border-collapse text-left text-[11px]">
              <thead>
                <tr className="border-b border-white/10 bg-white/[0.05] text-gray-200">
                  {headers.map((h, idx) => (
                    <th key={idx} className="px-2.5 py-1.5 font-semibold whitespace-nowrap">
                      {renderInline(h)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {bodyRows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-white/[0.03]">
                    {headers.map((_, cIdx) => (
                      <td key={cIdx} className="px-2.5 py-1.5 align-top text-gray-300">
                        {renderInline(row[cIdx] || '')}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
        continue;
      }
    }

    // Empty line
    if (!line.trim()) {
      i++;
      continue;
    }

    // Paragraph
    elements.push(
      <p key={key++} className="my-1 text-left text-xs leading-relaxed">
        {renderInline(line)}
      </p>
    );
    i++;
  }

  return <div className="space-y-0.5 text-left">{elements}</div>;
};
