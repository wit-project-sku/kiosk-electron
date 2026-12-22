import { Fragment } from 'react';

/** Renders copy with line breaks — a real newline or the sheet's literal `\n` marker. */
export function Lines({ text }: { text: string }) {
  const parts = text.split(/\\n|\n/);
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 && <br />}
          {part}
        </Fragment>
      ))}
    </>
  );
}
