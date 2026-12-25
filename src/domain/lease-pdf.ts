import { PDFDocument, type PDFFont, rgb, StandardFonts } from 'pdf-lib';
import { formatDate } from './dates.ts';
import { leaseSections } from './lease.ts';
import type { Lease } from './types.ts';

const A4: [number, number] = [595.28, 841.89];
const MARGIN = 56;
const BODY = 11;
const LINE_HEIGHT = 16;
const SIGNATURE_HEIGHT = 110;
const INK = rgb(0.06, 0.09, 0.16);
const BLUE = rgb(0.09, 0.23, 0.46);
const GOLD = rgb(0.72, 0.58, 0.29);

/** Les polices standards du PDF ne connaissent pas toutes les lettres (ŋ, emoji…). */
function printable(text: string, font: PDFFont) {
  const supported = new Set(font.getCharacterSet());
  return Array.from(text.normalize('NFC'), (char) => {
    if (supported.has(char.codePointAt(0) ?? 0)) return char;
    const base = char.replace('ŋ', 'n').replace('Ŋ', 'N').normalize('NFD').charAt(0);
    return supported.has(base.charCodeAt(0)) ? base : ' ';
  }).join('');
}

function wrap(text: string, font: PDFFont, size: number, width: number) {
  const lines: string[] = [];
  let line = '';
  const fits = (candidate: string) => font.widthOfTextAtSize(candidate, size) <= width;
  for (const word of text.split(' ')) {
    const candidate = line ? `${line} ${word}` : word;
    if (fits(candidate)) {
      line = candidate;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    // Un mot plus long que la page est coupé.
    for (const char of word) {
      if (!fits(line + char)) {
        lines.push(line);
        line = '';
      }
      line += char;
    }
  }
  return [...lines, line];
}

export async function createLeasePdf(lease: Lease) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Contrat de bail, ${lease.tenant.name}`);
  pdf.setLanguage('fr');
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const [pageWidth, pageHeight] = A4;
  let page = pdf.addPage(A4);
  let y = pageHeight - MARGIN;

  const reserve = (height: number) => {
    if (y - height >= MARGIN) return;
    page = pdf.addPage(A4);
    y = pageHeight - MARGIN;
  };
  const write = (text: string, font: PDFFont, size: number, color = INK) => {
    for (const line of wrap(printable(text, font), font, size, pageWidth - 2 * MARGIN)) {
      reserve(LINE_HEIGHT);
      y -= LINE_HEIGHT;
      page.drawText(line, { x: MARGIN, y, size, font, color });
    }
  };

  page.drawRectangle({ x: MARGIN, y, width: 48, height: 3, color: GOLD });
  y -= 14;
  write('CONTRAT DE BAIL D’HABITATION', bold, 16);

  for (const { title, lines } of leaseSections(lease)) {
    reserve(LINE_HEIGHT * 3);
    y -= 14;
    write(title, bold, 12, BLUE);
    for (const line of lines) write(line, regular, BODY);
  }

  reserve(SIGNATURE_HEIGHT);
  y -= 24;
  write(`Fait en deux exemplaires, le ${formatDate(lease.createdOn)}.`, regular, BODY);
  y -= 32;
  page.drawText('Le bailleur', { x: MARGIN, y, size: BODY, font: bold, color: INK });
  page.drawText('Le preneur', { x: pageWidth / 2, y, size: BODY, font: bold, color: INK });

  return new Uint8Array(await pdf.save());
}
