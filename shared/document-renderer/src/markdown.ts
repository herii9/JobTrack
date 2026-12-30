// Parser Markdown subset yang aman terhadap XSS untuk menghasilkan HTML semantik satu kolom ramah ATS.

/** Meng-escape karakter HTML sensitif agar input Markdown mentah tidak dapat menyuntikkan tag/atribut berbahaya. */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Memastikan tautan hanya memakai skema aman (http, https, atau mailto) untuk mencegah XSS lewat javascript:. */
export function sanitizeUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!/^(https?:\/\/|mailto:)/i.test(trimmed)) {
    return null;
  }
  return trimmed;
}

/** Memproses format inline Markdown (tautan, tebal, miring) pada teks yang sudah di-escape. */
function renderInline(escapedLine: string): string {
  // Proses tautan dulu agar sintaks URL tidak ikut diubah oleh aturan miring/tebal.
  let out = escapedLine.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_match, label: string, url: string) => {
    const safeUrl = sanitizeUrl(url);
    if (!safeUrl) {
      return label;
    }
    return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  });

  out = out.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  out = out.replace(/(?<!\*)\*([^*]+)\*(?!\*)/g, '<em>$1</em>');
  return out;
}

/** Mengubah teks Markdown menjadi blok HTML semantik satu kolom (h1–h3, p, ul/li, hr) yang aman untuk pratinjau dan PDF ATS. */
export function renderMarkdownToAtsHtml(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let listItems: string[] = [];
  let paragraphLines: string[] = [];

  function flushList() {
    if (listItems.length > 0) {
      blocks.push(
        `<ul>${listItems
          .map((item) =>
            item.startsWith('__DATED__')
              ? `<li class="jt-li-dated">${item.slice(9)}</li>`
              : `<li>${item}</li>`
          )
          .join('')}</ul>`
      );
      listItems = [];
    }
  }

  function flushParagraph() {
    if (paragraphLines.length > 0) {
      blocks.push(`<p>${paragraphLines.join('<br />')}</p>`);
      paragraphLines = [];
    }
  }

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList();
      flushParagraph();
      continue;
    }

    if (/^-{3,}$/.test(trimmed)) {
      flushList();
      flushParagraph();
      blocks.push('<hr />');
      continue;
    }

    const headingMatch = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      flushList();
      flushParagraph();
      const level = headingMatch[1].length;
      const rawContent = headingMatch[2];

      // Konvensi entri CV (pl8b): "### Judul || Periode" dirender satu baris kiri-kanan agar judul dan periode rapi.
      // Escape dan format inline dijalankan pada masing-masing sisi sebelum dirakit agar tetap aman terhadap XSS.
      if (level === 3) {
        const sepIndex = rawContent.indexOf(' ||');
        if (sepIndex !== -1) {
          const titleRaw = rawContent.slice(0, sepIndex).trim();
          const periodRaw = rawContent.slice(sepIndex + 3).trim();
          const titleHtml = renderInline(escapeHtml(titleRaw));
          // Jika tanggal/periode kosong (mis. sertifikasi tanpa tanggal terbit), render <h3> biasa agar tidak menyisakan "||" mentah.
          if (!periodRaw) {
            blocks.push(`<h3>${titleHtml}</h3>`);
            continue;
          }
          const periodHtml = renderInline(escapeHtml(periodRaw));
          blocks.push(
            `<h3 class="jt-entry"><span class="jt-entry-title">${titleHtml}</span><span class="jt-entry-period">${periodHtml}</span></h3>`
          );
          continue;
        }
      }

      const text = renderInline(escapeHtml(rawContent));
      blocks.push(`<h${level}>${text}</h${level}>`);
      continue;
    }

    const listMatch = /^[-*]\s+(.+)$/.exec(trimmed);
    if (listMatch) {
      flushParagraph();
      const rawItem = listMatch[1];
      const sepIndex = rawItem.indexOf(' ||');
      // Konvensi bullet bertanggal (pl19): "- Teks || Tanggal" dirender satu baris kiri-kanan (tanggal miring di kanan).
      if (sepIndex !== -1) {
        const textRaw = rawItem.slice(0, sepIndex).trim();
        const dateRaw = rawItem.slice(sepIndex + 3).trim();
        const textHtml = renderInline(escapeHtml(textRaw));
        if (!dateRaw) {
          listItems.push(textHtml);
          continue;
        }
        const dateHtml = renderInline(escapeHtml(dateRaw));
        listItems.push(
          `__DATED__<span class="jt-li-text">${textHtml}</span><span class="jt-li-date">${dateHtml}</span>`
        );
        continue;
      }
      listItems.push(renderInline(escapeHtml(rawItem)));
      continue;
    }

    flushList();
    paragraphLines.push(renderInline(escapeHtml(trimmed)));
  }

  flushList();
  flushParagraph();

  return blocks.join('\n');
}
