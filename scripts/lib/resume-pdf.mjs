// The resume as a PDF: printed from /resume/ by `npm run resume-pdf` (scripts/resume-pdf.mjs),
// committed under public/, and held to the page it was printed from by verify-dist.
import { createHash } from 'node:crypto';

/** Where the PDF is served: src/app/content.js links to it. */
export const RESUME_PDF = '/allen-hsieh-resume.pdf';
/** What the PDF was printed from, recorded when it was printed. */
export const RESUME_PDF_LOCK = 'config/resume-pdf.json';

export const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** What reaches paper, as one hash: the words of the page, and the stylesheet's rules for paper. */
export function resumeFingerprint(html, css) {
  const words = /<article id="page">([\s\S]*?)<\/article>/.exec(html)?.[1],
    print = css.indexOf('/* Paper:');
  if (!words || print < 0)
    throw new Error('no resume on the page, or no "Paper" in the stylesheet');
  const lf = (text) => text.replaceAll('\r\n', '\n');
  return sha256(`${words}\n\n${lf(css.slice(print))}`);
}

/** What is wrong with a build's PDF, as sentences a person can act on (none = fine). */
export function resumePdfProblems({ lock, pdf, html, css }) {
  const again = 'Run `npm run resume-pdf` and commit what it writes.';
  const problems = [];
  if (sha256(pdf) !== lock.pdf)
    problems.push(`${RESUME_PDF} is not the file ${RESUME_PDF_LOCK} describes. ${again}`);
  if (resumeFingerprint(html, css) !== lock.printedFrom)
    problems.push(
      `the resume or its print style changed since ${RESUME_PDF} was printed. ${again}`,
    );
  return problems;
}
