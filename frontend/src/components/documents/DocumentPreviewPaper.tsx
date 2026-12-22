// Panel pratinjau kertas putih yang merender HTML dan CSS langsung dari paket shared @jobtrack/document-renderer.

import {
  DOCUMENT_TEMPLATE_CSS,
  renderDocumentPreviewHtml,
  type DocumentKind,
} from '@jobtrack/document-renderer';

export interface DocumentPreviewPaperProps {
  kind: DocumentKind;
  markdown: string;
  emailMeta?: {
    to: string;
    subject: string;
  };
}

export function DocumentPreviewPaper({
  kind,
  markdown,
  emailMeta,
}: DocumentPreviewPaperProps) {
  // Pakai renderer tunggal agar tampilan layar identik 100% dengan PDF yang dicetak backend.
  const previewHtml = renderDocumentPreviewHtml({ kind, markdown, emailMeta });

  return (
    <div className="bg-slate-100 border border-slate-200 rounded-lg p-6 overflow-auto">
      <style>{DOCUMENT_TEMPLATE_CSS}</style>
      <div
        data-testid="document-preview-paper"
        className="bg-white max-w-[560px] mx-auto p-10 shadow-sm rounded-lg min-h-[560px]"
        dangerouslySetInnerHTML={{ __html: previewHtml }}
      />
    </div>
  );
}
