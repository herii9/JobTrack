// Definisi tipe input dan opsi cetak untuk paket shared @jobtrack/document-renderer.

export type DocumentKind = 'cv' | 'cover_letter' | 'email';

export interface RenderDocumentInput {
  kind: DocumentKind;
  markdown: string;
  emailMeta?: {
    to: string;
    subject: string;
  };
}

export interface PrintableOptions {
  title?: string;
  extraFontCss?: string;
}
