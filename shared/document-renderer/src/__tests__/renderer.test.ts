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

  it('merender heading h3 dengan pemisah || sebagai baris entri judul-periode', () => {
    const html = renderMarkdownToAtsHtml('### Frontend Developer || Jun – Des 2024');
    expect(html).toBe(
      '<h3 class="jt-entry"><span class="jt-entry-title">Frontend Developer</span><span class="jt-entry-period">Jun – Des 2024</span></h3>'
    );
    expect(html.indexOf('jt-entry-title')).toBeLessThan(html.indexOf('jt-entry-period'));
  });

  it('mempertahankan format inline di sisi kiri dan memecah hanya pada kemunculan pertama ||', () => {
    const inlineHtml = renderMarkdownToAtsHtml('### **Tebal** || 2024');
    expect(inlineHtml).toBe(
      '<h3 class="jt-entry"><span class="jt-entry-title"><strong>Tebal</strong></span><span class="jt-entry-period">2024</span></h3>'
    );

    const multiSepHtml = renderMarkdownToAtsHtml('### Judul || Kanan || Extra');
    expect(multiSepHtml).toBe(
      '<h3 class="jt-entry"><span class="jt-entry-title">Judul</span><span class="jt-entry-period">Kanan || Extra</span></h3>'
    );
  });

  it('meng-escape XSS pada kedua sisi pemisah ||', () => {
    const html = renderMarkdownToAtsHtml('### <script>x</script> || <b>y</b>');
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toBe(
      '<h3 class="jt-entry"><span class="jt-entry-title">&lt;script&gt;x&lt;/script&gt;</span><span class="jt-entry-period">&lt;b&gt;y&lt;/b&gt;</span></h3>'
    );
  });

  it('membiarkan h3 tanpa pemisah dan || di paragraf biasa tetap seperti semula', () => {
    const html = renderMarkdownToAtsHtml('### Tanpa pemisah\nParagraf a || b');
    expect(html).toContain('<h3>Tanpa pemisah</h3>');
    expect(html).not.toContain('jt-entry');
    expect(html).toContain('<p>Paragraf a || b</p>');
  });

  it('memuat spesifikasi CSS CV Arial (10.5pt, h1 20pt uppercase, h2 11pt border #1F3864, bullet 0.6cm) tanpa multi-kolom dan tanpa mengubah Cover Letter', () => {
    expect(DOCUMENT_TEMPLATE_CSS).toContain('Arial');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('Liberation Sans');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('20pt');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('11pt');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('10.5pt');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('#1F3864');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('0.6cm');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('text-align: justify');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('uppercase');
    expect(DOCUMENT_TEMPLATE_CSS).toContain('size: A4');
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/grid-template-columns/i);
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/column-count/i);
    expect(DOCUMENT_TEMPLATE_CSS).not.toMatch(/float\s*:/i);

    // Gaya Cover Letter / dasar (.jt-doc) dan margin cetak Cover Letter tidak berubah.
    expect(DOCUMENT_TEMPLATE_CSS).toContain("font-family: 'Inter', sans-serif;");
    expect(DOCUMENT_TEMPLATE_CSS).toContain('margin: 15mm 20mm;');

    const printableCv = renderPrintableDocumentHtml({
      kind: 'cv',
      markdown: '# NAMA\nKontak',
    });
    expect(printableCv).toContain('margin: 15mm 16mm;');

    const printableCl = renderPrintableDocumentHtml({
      kind: 'cover_letter',
      markdown: 'Yth. Tim Rekrutmen,',
    });
    expect(printableCl).not.toContain('margin: 15mm 16mm;');
    expect(printableCl).toContain('margin: 15mm 20mm;');
  });

  it('keluaran pratinjau CV tidak mengandung table, img, atau svg', () => {
    const html = renderDocumentPreviewHtml({
      kind: 'cv',
      markdown: [
        '# DIMAS PRATAMA',
        'Bandung | dimas@contoh.id',
        '## PENGALAMAN',
        '### Frontend Intern || Jun – Des 2024',
        '- React',
      ].join('\n'),
    });
    expect(html).not.toMatch(/<table/i);
    expect(html).not.toMatch(/<img/i);
    expect(html).not.toMatch(/<svg/i);
  });

  it('memuat aturan list-style: disc untuk ul pada .jt-doc--cv agar bullet tampil di bawah Tailwind preflight', () => {
    expect(DOCUMENT_TEMPLATE_CSS).toMatch(/\.jt-doc--cv\s+ul\s*\{[^}]*list-style\s*:\s*disc/is);
  });

  it('merender bagian SERTIFIKASI setelah PROYEK dan sebelum KEAHLIAN dengan entri ### Nama || Tanggal dan penerbit', () => {
    const md = [
      '# DIMAS PRATAMA',
      'Bandung | dimas@contoh.id',
      '## PROYEK',
      '### SiPantau || React',
      '- Aplikasi kas RT.',
      '## SERTIFIKASI',
      '### BNSP Junior Web Developer || Mei 2026',
      'Badan Nasional Sertifikasi Profesi (BNSP)',
      '## KEAHLIAN',
      'React, TypeScript',
    ].join('\n');

    const html = renderDocumentPreviewHtml({ kind: 'cv', markdown: md });

    expect(html).toContain('<h2>SERTIFIKASI</h2>');
    expect(html).toContain(
      '<h3 class="jt-entry"><span class="jt-entry-title">BNSP Junior Web Developer</span><span class="jt-entry-period">Mei 2026</span></h3>'
    );
    expect(html).toContain('<p>Badan Nasional Sertifikasi Profesi (BNSP)</p>');
    expect(html.indexOf('<h2>PROYEK</h2>')).toBeLessThan(html.indexOf('<h2>SERTIFIKASI</h2>'));
    expect(html.indexOf('<h2>SERTIFIKASI</h2>')).toBeLessThan(html.indexOf('<h2>KEAHLIAN</h2>'));

    const printable = renderPrintableDocumentHtml({ kind: 'cv', markdown: md });
    expect(printable).toContain(html);
    expect(printable).not.toMatch(/<table/i);
    expect(printable).not.toMatch(/<img/i);
    expect(printable).not.toMatch(/<svg/i);
  });

  it('merender entri sertifikasi tanpa tanggal atau dengan pemisah || kosong tanpa meninggalkan karakter || mentah', () => {
    const html = renderMarkdownToAtsHtml(
      ['### Bangkit Academy', '### Bangkit Academy Cloud ||', '### Bangkit Academy ML ||   '].join(
        '\n'
      )
    );

    expect(html).toContain('<h3>Bangkit Academy</h3>');
    expect(html).toContain('<h3>Bangkit Academy Cloud</h3>');
    expect(html).toContain('<h3>Bangkit Academy ML</h3>');
    expect(html).not.toContain('||');
    expect(html).not.toContain('jt-entry-period');
  });

  it('merender bullet bertanggal (- Teks || Tanggal) sebagai li.jt-li-dated dan mengabaikan || kosong', () => {
    const md = [
      '- Sertifikasi BNSP Junior Web Developer || Mei 2026',
      '- Teks tanpa pemisah',
      '- Teks ||',
      '- **Web:** PHP, Laravel',
    ].join('\n');

    const html = renderMarkdownToAtsHtml(md);

    expect(html).toContain(
      '<li class="jt-li-dated"><span class="jt-li-text">Sertifikasi BNSP Junior Web Developer</span><span class="jt-li-date">Mei 2026</span></li>'
    );
    expect(html).toContain('<li>Teks tanpa pemisah</li>');
    expect(html).toContain('<li>Teks</li>');
    expect(html).toContain('<li><strong>Web:</strong> PHP, Laravel</li>');
    expect(html).not.toContain('||');
  });

  it('merender baris miring dan tebal inline dengan escape HTML yang aman', () => {
    const md = [
      '*Dinas Komunikasi dan Informatika*',
      '*Agu 2025 – Jun 2026* | Laravel, PHP, MySQL',
      '- **Web:** <script>alert(1)</script> || *Mei 2026*',
    ].join('\n');

    const html = renderMarkdownToAtsHtml(md);

    expect(html).toContain('<em>Dinas Komunikasi dan Informatika</em>');
    expect(html).toContain('<em>Agu 2025 – Jun 2026</em> | Laravel, PHP, MySQL');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('<span class="jt-li-date"><em>Mei 2026</em></span>');
  });
});
