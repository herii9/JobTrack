// Pengujian unit paket @jobtrack/document-renderer: parsing Markdown, sanitasi XSS/URL, layout ATS 1 kolom, dan kesamaan preview vs cetak A4.

import { describe, expect, it } from 'vitest';
import {
  DOCUMENT_TEMPLATE_CSS,
  renderDocumentPreviewHtml,
  renderMarkdownToAtsHtml,
  renderPrintableDocumentHtml,
} from '../index.js';

describe('@jobtrack/document-renderer', () => {
  it('mem-parse heading, tebal, miring, daftar, garis pemisah, dan tautan aman', () => {
    const md = [
      '# Dimas Pratama',
      '## Ringkasan',
      '### Fokus',
      'Mengembangkan **React** dengan *TypeScript*.',
      '',
      '- Satu',
      '- Dua',
      '',
      '---',
      'Lihat [GitHub](https://github.com/dimas).',
    ].join('\n');

    const html = renderMarkdownToAtsHtml(md);

    expect(html).toContain('<h1>Dimas Pratama</h1>');
    expect(html).toContain('<h2>Ringkasan</h2>');
    expect(html).toContain('<h3>Fokus</h3>');
    expect(html).toContain('<strong>React</strong>');
    expect(html).toContain('<em>TypeScript</em>');
    expect(html).toContain('<ul><li>Satu</li><li>Dua</li></ul>');
    expect(html).toContain('<hr />');
    expect(html).toContain(
      '<a href="https://github.com/dimas" target="_blank" rel="noopener noreferrer">GitHub</a>'
    );
  });

  it('melakukan escape HTML terhadap XSS dan memblokir skema URL berbahaya', () => {
    const md = [
      '<script>alert(1)</script>',
      'Teks dengan [bahaya](javascript:alert(1)) dan [aman](mailto:hr@contoh.id).',
    ].join('\n');

    const html = renderMarkdownToAtsHtml(md);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toMatch(/href="javascript:/i);
    expect(html).toContain('href="mailto:hr@contoh.id"');
  });

  it('merender blok Kepada dan Subjek di atas isi untuk dokumen bertipe email', () => {
    const html = renderDocumentPreviewHtml({
      kind: 'email',
      markdown: 'Yth. Tim Rekrutmen,',
      emailMeta: {
        to: 'hr@x.id',
        subject: 'Lamaran',
      },
    });

    expect(html).toContain('jt-doc--email');
    expect(html).toContain('Kepada');
    expect(html).toContain('hr@x.id');
    expect(html).toContain('Subjek');
    expect(html).toContain('Lamaran');
    expect(html.indexOf('hr@x.id')).toBeLessThan(html.indexOf('Yth. Tim Rekrutmen,'));
  });

  it('menjamin CSS template ramah ATS satu kolom tanpa grid/column-count/float', () => {
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/grid-template-columns/i);
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/column-count/i);
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/float\s*:/i);
    expect(DOCUMENT_TEMPLATE_CSS).toContain('#1E3A8A');
  });

  it('renderPrintableDocumentHtml menyertakan DOCTYPE, @page, CSS template, dan markup preview yang sama persis', () => {
    const input = {
      kind: 'cv' as const,
      markdown: '# Dimas Pratama\n## Keahlian\n- React',
    };
    const preview = renderDocumentPreviewHtml(input);
    const printable = renderPrintableDocumentHtml(input, { title: 'CV Dimas' });

    expect(printable).toContain('<!DOCTYPE html>');
    expect(printable).toContain('@page');
    expect(printable).toContain(DOCUMENT_TEMPLATE_CSS);
    expect(printable).toContain(preview);
    expect(printable).toContain('<title>CV Dimas</title>');
  });
});
