import { sanitizeHtml } from '@/shared/security/htmlSanitizer';
import { EditorMode } from '@hufe921/canvas-editor';
import { getEditorInstance } from '@/modules/editor/core/editorRef';
import { useDocumentStore } from '@/modules/document/store/useDocumentStore';
import {
  getDocxFidelityPageSvgDataUrls,
  getDocxFidelityPrintMarkup,
} from '@/modules/editor/components/DocxFidelityCanvas';

export interface PrintExportOptions {
  rangeMode?: 'all' | 'current' | 'custom' | 'selection';
  customPageRange?: string;
  currentPage?: number;
  copies?: number;
  colorMode?: 'color' | 'grayscale' | 'monochrome';
  watermark?: string;
  pagesPerSheet?: 1 | 2 | 4;
}

/**
 * Parsea un rango de páginas estilo Word (ej. "1-3, 5, 7-8") a índices base-0 ordenados y únicos.
 */
function parsePageRange(rangeStr: string, totalPages: number): number[] {
  const indices = new Set<number>();
  const parts = rangeStr.split(',').map((s) => s.trim()).filter(Boolean);
  for (const part of parts) {
    if (part.includes('-')) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Math.max(1, parseInt(startStr, 10) || 1);
      const end = Math.min(totalPages, parseInt(endStr, 10) || totalPages);
      for (let p = start; p <= end; p++) {
        indices.add(p - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!isNaN(p) && p >= 1 && p <= totalPages) {
        indices.add(p - 1);
      }
    }
  }
  return Array.from(indices).sort((a, b) => a - b);
}

export const pdfExporter = {
  /**
   * Genera imágenes fieles de cada página directamente desde el motor Canvas en modo PRINT
   * (sin líneas rojas de ortografía, sin cursores, sin pies de página falsos y respetando
   * exactamente saltos de línea, tablas, imágenes y tipografías).
   */
  async renderPrintPreviewPages(pixelRatio = 2): Promise<string[]> {
    const storeState = useDocumentStore.getState();
    // Si el documento abierto usa el visor vectorial nativo Rust (.docx), devolver sus páginas SVG
    if (storeState.editorViewMode === 'docx-fidelity') {
      const svgUrls = getDocxFidelityPageSvgDataUrls();
      if (svgUrls.length > 0) return svgUrls;
    }
    const editor = getEditorInstance();
    if (!editor) return [];
    try {
      const images = await editor.command.getImage({
        pixelRatio,
        mode: EditorMode.PRINT,
      });
      return Array.isArray(images) ? images : [];
    } catch {
      return [];
    }
  },

  /**
   * Renderiza todas las páginas seleccionadas del documento a 3x DPI en un iframe limpio
   * con @page { margin: 0 } (eliminando encabezados/pies de página del navegador) y abre
   * el diálogo nativo de impresión / Guardar como PDF.
   */
  async exportOrPrintPdf(options?: PrintExportOptions): Promise<void> {
    const storeState = useDocumentStore.getState();

    // Si el documento está en Modo Fidelidad OpenXML, imprimir las páginas vectoriales exactas
    // respetando rango de páginas, modo de color y copias.
    if (storeState.editorViewMode === 'docx-fidelity') {
      const svgPages = getDocxFidelityPageSvgDataUrls();
      const markup = getDocxFidelityPrintMarkup();
      const filterCss =
        options?.colorMode === 'grayscale'
          ? 'grayscale(100%)'
          : options?.colorMode === 'monochrome'
          ? 'grayscale(100%) contrast(180%)'
          : 'none';

      if (svgPages.length > 0) {
        let selected = svgPages;
        if (options?.rangeMode === 'current' && options.currentPage) {
          const idx = Math.max(0, Math.min(svgPages.length - 1, options.currentPage - 1));
          selected = [svgPages[idx]];
        } else if (options?.rangeMode === 'custom' && options.customPageRange?.trim()) {
          const indices = parsePageRange(options.customPageRange, svgPages.length);
          if (indices.length > 0) {
            selected = indices.map((i) => svgPages[i]);
          }
        }
        const safeTitle = (storeState.metadata.title || 'Documento')
          .replace(' - Looma Docs', '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const iframe = document.createElement('iframe');
        iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
        document.body.appendChild(iframe);
        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) {
          const pagesHtml = selected
            .map(
              (src) =>
                `<div class="print-page"><img src="${src}" style="width:100%;height:100%;display:block;filter:${filterCss};" /></div>`
            )
            .join('');
          doc.open();
          doc.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page { margin: 0 !important; }
    html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
    .print-page { width: 100vw; height: 100vh; page-break-after: always; break-after: page; overflow: hidden; }
    .print-page:last-child { page-break-after: auto; break-after: auto; }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`);
          doc.close();
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }, 1500);
          }, 150);
          return;
        }
      } else if (markup) {
        const safeTitle = (storeState.metadata.title || 'Documento')
          .replace(' - Looma Docs', '')
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        iframe.style.visibility = 'hidden';
        document.body.appendChild(iframe);

        const doc = iframe.contentDocument || iframe.contentWindow?.document;
        if (doc) {
          doc.open();
          doc.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  ${sanitizeHtml(markup.stylesHtml)}
  <style>
    @page { margin: 0 !important; }
    html, body { margin: 0; padding: 0; background: #fff; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; filter: ${filterCss}; }
    .looma-docx-wrapper { background: transparent !important; padding: 0 !important; }
    section.looma-docx { box-shadow: none !important; margin: 0 auto !important; page-break-after: always; break-after: page; }
    section.looma-docx:last-child { page-break-after: auto; break-after: auto; }
  </style>
</head>
<body>${sanitizeHtml(markup.bodyHtml)}</body>
</html>`);
          doc.close();
          setTimeout(() => {
            iframe.contentWindow?.focus();
            iframe.contentWindow?.print();
            setTimeout(() => {
              if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
            }, 1500);
          }, 120);
          return;
        }
      }
    }

    const editor = getEditorInstance();
    if (!editor) {
      window.print();
      return;
    }

    const allPageImages = await this.renderPrintPreviewPages(3);
    if (allPageImages.length === 0) {
      await editor.command.executePrint();
      return;
    }

    // Filtrar páginas según el modo elegido
    let selectedImages = allPageImages;
    if (options?.rangeMode === 'current' && options.currentPage) {
      const idx = Math.max(0, Math.min(allPageImages.length - 1, options.currentPage - 1));
      selectedImages = [allPageImages[idx]];
    } else if (options?.rangeMode === 'custom' && options.customPageRange?.trim()) {
      const indices = parsePageRange(options.customPageRange, allPageImages.length);
      if (indices.length > 0) {
        selectedImages = indices.map((i) => allPageImages[i]);
      }
    }

    const { pageSetup, metadata } = useDocumentStore.getState();
    const widthPx = pageSetup.width || 816;
    const heightPx = pageSetup.height || 1056;
    const widthMm = (widthPx / 96) * 25.4;
    const heightMm = (heightPx / 96) * 25.4;

    const filterCss =
      options?.colorMode === 'grayscale'
        ? 'grayscale(100%)'
        : options?.colorMode === 'monochrome'
        ? 'grayscale(100%) contrast(180%)'
        : 'none';

    const safeWatermark = (options?.watermark || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    const safeTitle = (metadata.title || 'Documento')
      .replace(' - Looma Docs', '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');

    // Crear iframe oculto dedicado a impresión limpia
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.style.visibility = 'hidden';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      await editor.command.executePrint();
      return;
    }

    const pagesHtml = selectedImages
      .map(
        (src, idx) => `
      <div class="print-page${idx === selectedImages.length - 1 ? ' last-page' : ''}">
        <img src="${src}" alt="Página ${idx + 1}" />
        ${safeWatermark ? `<div class="watermark">${safeWatermark}</div>` : ''}
      </div>`
      )
      .join('');

    doc.open();
    doc.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page {
      size: ${widthMm.toFixed(2)}mm ${heightMm.toFixed(2)}mm;
      margin: 0 !important;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    html, body {
      width: 100%;
      background: #ffffff;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .print-page {
      position: relative;
      width: ${widthMm.toFixed(2)}mm;
      height: ${heightMm.toFixed(2)}mm;
      overflow: hidden;
      page-break-after: always;
      break-after: page;
      background: #ffffff;
    }
    .print-page.last-page {
      page-break-after: auto;
      break-after: auto;
    }
    .print-page img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: contain;
      filter: ${filterCss};
    }
    .watermark {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: center;
      font-family: Arial, sans-serif;
      font-size: 48pt;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(148, 163, 184, 0.28);
      transform: rotate(-42deg);
      pointer-events: none;
    }
  </style>
</head>
<body>${pagesHtml}</body>
</html>`);
    doc.close();

    // Esperar a que todas las imágenes de página terminen de decodificarse antes de imprimir
    const imgElements = Array.from(doc.querySelectorAll('img'));
    await Promise.all(
      imgElements.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              img.onload = () => resolve();
              img.onerror = () => resolve();
            })
      )
    );

    const win = iframe.contentWindow;
    if (win) {
      win.focus();
      win.print();
    }

    // Limpiar el iframe después de cerrar el diálogo de impresión
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1500);
  },
};
