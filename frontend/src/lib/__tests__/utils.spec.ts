import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { cn, downloadFile, printPdf } from '../utils';

describe('utils', () => {
  describe('cn', () => {
    it('should merge tailwind classes properly', () => {
      const isHidden = false;
      expect(cn('p-4', 'bg-white', isHidden && 'hidden')).toBe('p-4 bg-white');
    });
  });

  describe('downloadFile', () => {
    it('creates an anchor element and triggers download', () => {
      const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/test');
      const revokeObjectURLMock = vi.fn();
      globalThis.URL.createObjectURL = createObjectURLMock;
      globalThis.URL.revokeObjectURL = revokeObjectURLMock;

      const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});

      downloadFile('test content', 'test.txt', 'text/plain');

      expect(clickSpy).toHaveBeenCalled();
      expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:http://localhost/test');

      clickSpy.mockRestore();
    });
  });

  describe('printPdf', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('creates a hidden iframe with blob url and triggers print on load with proper title', () => {
      const createObjectURLMock = vi.fn().mockReturnValue('blob:http://localhost/fake-pdf');
      const revokeObjectURLMock = vi.fn();
      globalThis.URL.createObjectURL = createObjectURLMock;
      globalThis.URL.revokeObjectURL = revokeObjectURLMock;

      const printMock = vi.fn();
      const focusMock = vi.fn();

      const createElementOriginal = document.createElement.bind(document);
      const createElementSpy = vi.spyOn(document, 'createElement').mockImplementation((tagName: string) => {
        const el = createElementOriginal(tagName);
        if (tagName === 'iframe') {
          Object.defineProperty(el, 'contentWindow', {
            value: {
              focus: focusMock,
              print: printMock,
            },
            writable: true,
          });
        }
        return el;
      });

      printPdf(new Blob(['fake pdf data'], { type: 'application/pdf' }), 'socios_nexocaja.pdf');

      expect(createElementSpy).toHaveBeenCalledWith('iframe');
      expect(globalThis.URL.createObjectURL).toHaveBeenCalled();

      const iframe = document.querySelector('iframe');
      expect(iframe).toBeTruthy();
      expect(iframe?.src).toBe('blob:http://localhost/fake-pdf#socios_nexocaja.pdf');
      expect(iframe?.title).toBe('socios_nexocaja.pdf');

      // Trigger load
      iframe?.dispatchEvent(new Event('load'));
      if (typeof iframe?.onload === 'function') {
        (iframe.onload as (ev: Event) => void)(new Event('load'));
      }

      vi.advanceTimersByTime(500);

      expect(focusMock).toHaveBeenCalled();
      expect(printMock).toHaveBeenCalled();

      createElementSpy.mockRestore();
      iframe?.remove();
    });
  });
});
