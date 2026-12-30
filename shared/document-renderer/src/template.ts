// Template CSS tunggal ramah ATS dan fungsi pembungkus HTML untuk pratinjau UI maupun cetak PDF A4 Puppeteer.

import { escapeHtml, renderMarkdownToAtsHtml } from './markdown.js';
import type { PrintableOptions, RenderDocumentInput } from './types.js';

// Liberation Sans disertakan sebagai padanan metrik Arial yang umum tersedia di server Linux tempat Puppeteer berjalan.
// Pengecualian terbatas: .jt-entry dan .jt-li-dated memakai display:flex hanya untuk satu baris (judul/teks kiri, periode/tanggal kanan); urutan DOM tetap berurutan agar ramah ATS.
/** Stylesheet satu kolom tanpa grid/multi-kolom/float agar teks PDF tetap dapat diseleksi dan terbaca ATS. */
export const DOCUMENT_TEMPLATE_CSS = `
.jt-doc {
  font-family: 'Inter', sans-serif;
  color: #0F172A;
  font-size: 13px;
  line-height: 1.55;
  text-align: left;
}
.jt-doc h1 {
  font-size: 20px;
  font-weight: 700;
  color: #0F172A;
  margin: 0 0 4px 0;
  line-height: 1.25;
}
.jt-doc h2 {
  font-size: 13px;
  font-weight: 600;
  color: #0F172A;
  margin: 16px 0 6px 0;
}
.jt-doc h3 {
  font-size: 13px;
  font-weight: 600;
  color: #0F172A;
  margin: 10px 0 4px 0;
}
.jt-doc p {
  margin: 0 0 8px 0;
  color: #334155;
}
.jt-doc ul {
  margin: 0 0 8px 0;
  padding-left: 18px;
  color: #334155;
}
.jt-doc li {
  margin-bottom: 3px;
}
.jt-doc hr {
  border: 0;
  border-top: 1px solid #E2E8F0;
  margin: 12px 0;
}
.jt-doc a {
  color: #1E3A8A;
  text-decoration: underline;
}
.jt-doc strong {
  font-weight: 600;
  color: #0F172A;
}
.jt-doc--cv {
  font-family: Arial, "Liberation Sans", Helvetica, sans-serif;
  font-size: 10.5pt;
  line-height: 1.25;
  color: #000000;
}
.jt-doc--cv h1 {
  font-size: 20pt;
  font-weight: 700;
  text-transform: uppercase;
  text-align: center;
  color: #000000;
  margin: 0 0 4px 0;
}
.jt-doc--cv h1 + p {
  text-align: center;
  font-size: 10pt;
  color: #000000;
  margin: 0 0 10px 0;
}
.jt-doc--cv h2 {
  font-size: 11pt;
  font-weight: 700;
  text-transform: uppercase;
  text-align: left;
  color: #000000;
  border-bottom: 1px solid #1F3864;
  padding-bottom: 2px;
  margin: 12pt 0 4pt 0;
}
.jt-doc--cv h3 {
  font-size: 10.5pt;
  font-weight: 700;
  color: #000000;
  margin: 6pt 0 2pt 0;
}
.jt-doc--cv .jt-entry {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
.jt-doc--cv .jt-entry-title {
  font-weight: 700;
}
.jt-doc--cv .jt-entry-period {
  font-style: italic;
  font-weight: 400;
  white-space: nowrap;
}
.jt-doc--cv p {
  color: #000000;
  margin: 0 0 4pt 0;
  text-align: justify;
}
/* Tailwind preflight menghapus list-style bawaan pada pratinjau UI, sedangkan PDF Puppeteer tidak memakai Tailwind; pastikan bullet tetap konsisten di keduanya. */
.jt-doc--cv ul {
  color: #000000;
  margin: 0 0 4pt 0;
  list-style: disc;
  padding-left: 0.6cm;
}
.jt-doc--cv li {
  margin-bottom: 0;
  text-align: justify;
}
.jt-doc--cv li.jt-li-dated {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
/* Karena display: flex menyembunyikan ::marker bawaan di Chromium, tampilkan bullet via ::before agar konsisten dengan item daftar lain. */
.jt-doc--cv li.jt-li-dated::before {
  content: "•";
  position: absolute;
  left: -0.42cm;
}
.jt-doc--cv .jt-li-text {
  flex: 1;
}
.jt-doc--cv .jt-li-date {
  font-style: italic;
  font-weight: 400;
  white-space: nowrap;
  flex-shrink: 0;
}
.jt-doc--cv strong {
  color: #000000;
  font-weight: 700;
}
.jt-doc--cv a {
  color: #000000;
  text-decoration: none;
}
.jt-doc-email-meta {
  border-bottom: 1px solid #E2E8F0;
  padding-bottom: 10px;
  margin-bottom: 14px;
}
.jt-doc-email-row {
  margin: 0 0 4px 0;
  font-size: 12px;
  color: #334155;
}
.jt-doc-email-label {
  font-weight: 600;
  color: #64748B;
  margin-right: 6px;
}
@page {
  size: A4;
  margin: 15mm 20mm;
}
@media print {
  body {
    margin: 0;
    background: #FFFFFF;
  }
  .jt-doc {
    width: 100%;
  }
}
`.trim();

/** Menghasilkan fragment HTML pratinjau dokumen yang sama persis dengan isi dokumen cetak A4. */
export function renderDocumentPreviewHtml(input: RenderDocumentInput): string {
  const metaHtml =
    input.kind === 'email' && input.emailMeta
      ? [
          '<div class="jt-doc-email-meta">',
          `<p class="jt-doc-email-row"><span class="jt-doc-email-label">Kepada:</span>${escapeHtml(input.emailMeta.to)}</p>`,
          `<p class="jt-doc-email-row"><span class="jt-doc-email-label">Subjek:</span>${escapeHtml(input.emailMeta.subject)}</p>`,
          '</div>',
        ].join('')
      : '';

  const bodyHtml = renderMarkdownToAtsHtml(input.markdown);
  return `<article class="jt-doc jt-doc--${input.kind}">${metaHtml}${bodyHtml}</article>`;
}

/** Menghasilkan dokumen HTML penuh untuk dicetak menjadi PDF A4 ramah ATS oleh Puppeteer. */
export function renderPrintableDocumentHtml(
  input: RenderDocumentInput,
  options: PrintableOptions = {}
): string {
  const title = escapeHtml(options.title ?? 'Dokumen JobTrack');
  const fontCss = options.extraFontCss ? `${options.extraFontCss}\n` : '';
  const cvPageCss = input.kind === 'cv' ? '\n@page {\n  size: A4;\n  margin: 15mm 16mm;\n}' : '';
  const previewHtml = renderDocumentPreviewHtml(input);

  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${title}</title>
<style>
${fontCss}${DOCUMENT_TEMPLATE_CSS}${cvPageCss}
</style>
</head>
<body>
${previewHtml}
</body>
</html>`;
}
