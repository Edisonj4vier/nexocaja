/**
 * Utility to print or save a PDF buffer using the browser's native print preview dialog.
 * Returns a Promise that resolves once the print dialog has been triggered or fallback handled,
 * and guarantees iframe/Blob URL cleanup even if onload never fires.
 */
export function printPdf(buffer: BlobPart, filename?: string): Promise<void> {
  const safeFilename =
    filename && filename.toLowerCase().endsWith('.pdf')
      ? filename
      : `${filename || 'documento_siete_colinas'}.pdf`;

  const blob =
    buffer instanceof Blob ? buffer : new Blob([buffer], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(blob);
  const viewerUrl = `${blobUrl}#${safeFilename}`;

  return new Promise<void>((resolve) => {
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

    let settled = false;
    let cleaned = false;

    const cleanup = (delayMs = 60000) => {
      if (cleaned) return;
      cleaned = true;
      setTimeout(() => {
        try {
          iframe.remove();
          URL.revokeObjectURL(blobUrl);
        } catch {
          // Safe cleanup
        }
      }, delayMs);
    };

    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    const failSafeTimeout = setTimeout(() => {
      cleanup(1000);
      finish();
    }, 10000);

    iframe.onerror = () => {
      clearTimeout(failSafeTimeout);
      cleanup(1000);
      finish();
    };

    iframe.onload = () => {
      clearTimeout(failSafeTimeout);
      setTimeout(() => {
        const originalTitle = document.title;
        try {
          document.title = safeFilename;
          const win = iframe.contentWindow as Window & {
            PDFViewerApplication?: {
              setTitleUsingUrl?: (t: string) => void;
              setTitle?: (t: string) => void;
            };
          };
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
        } catch {
          window.open(viewerUrl, '_blank', 'noopener,noreferrer');
        } finally {
          setTimeout(() => {
            document.title = originalTitle;
          }, 3000);
          cleanup(60000);
          finish();
        }
      }, 450);
    };

    document.body.appendChild(iframe);
  });
}
