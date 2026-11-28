/**
 * Utility to print or save a PDF buffer using the browser's native print preview dialog.
 * Embeds the target filename in the hash fragment and metadata to ensure "Save as PDF"
 * suggests the proper document name instead of generic viewer names.
 */
export function printPdf(buffer: BlobPart, filename?: string): void {
  const safeFilename = filename && filename.toLowerCase().endsWith('.pdf')
    ? filename
    : `${filename || 'documento_nexocaja'}.pdf`;

  const blob = buffer instanceof Blob ? buffer : new Blob([buffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  // Pass filename in hash fragment so PDF.js and Chromium/Edge PDF viewer extract it
  const viewerUrl = `${blobUrl}#${safeFilename}`;

  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  iframe.name = safeFilename;
  iframe.title = safeFilename;
  iframe.src = viewerUrl;

  document.body.appendChild(iframe);

  const cleanup = () => {
    setTimeout(() => {
      try {
        iframe.remove();
        URL.revokeObjectURL(blobUrl);
      } catch {
        // Safe cleanup
      }
    }, 60000);
  };

  iframe.onload = () => {
    setTimeout(() => {
      const originalTitle = document.title;
      try {
        document.title = safeFilename;
        const win = iframe.contentWindow as any;
        if (win) {
          if (win.document) {
            win.document.title = safeFilename;
          }
          if (win.PDFViewerApplication) {
            win.PDFViewerApplication.setTitleUsingUrl?.(safeFilename);
            win.PDFViewerApplication.setTitle?.(safeFilename);
          }
        }
      } catch {
        // Cross-origin safety
      }

      try {
        iframe.focus();
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
      } catch (err) {
        console.error('Error invoking print dialog on iframe:', err);
        window.open(viewerUrl, '_blank');
      } finally {
        setTimeout(() => {
          document.title = originalTitle;
        }, 3000);
        cleanup();
      }
    }, 450);
  };
}

