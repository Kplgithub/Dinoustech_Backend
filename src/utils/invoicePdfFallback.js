// Invoice PDF without Chrome (pdfkit). Used when the server cannot start Chrome for the
// normal HTML -> PDF route. Same data and layout as invoiceDocument.ejs, drawn directly.
const PDFDocument = require("pdfkit");
const invoiceCalc = require("./invoiceCalc");

const BRAND = "#0b6e78";
const INK = "#1d2433";
const MUTED = "#667085";
const LINE = "#d9dee7";
const SOFT = "#f3f8f9";

function imageBuffer(dataUri) {
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(String(dataUri || ""));
  return m ? Buffer.from(m[2], "base64") : null;
}

function buildInvoicePdf(d) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ size: "A4", margin: 0 });
      const chunks = [];
      doc.on("data", (c) => chunks.push(c));
      doc.on("end", () => resolve(Buffer.concat(chunks)));
      doc.on("error", reject);

      const { invoice, calc: c, seller: S } = d;
      const cur = invoiceCalc.CURRENCIES[c.currency] || invoiceCalc.CURRENCIES.INR;
      const m = (n) => `${cur.pdfSymbol} ${invoiceCalc.formatINR(n)}`;
      const isTax = invoice.type === "TAX";
      const W = doc.page.width; // 595
      const L = 40;
      const R = W - 40;
      const CW = R - L;

      // top bar + watermark
      doc.rect(0, 0, W, 6).fill(BRAND);
      const square = imageBuffer(d.logoSquare);
      if (square) {
        doc.save();
        doc.opacity(0.06);
        doc.image(square, W / 2 - 170, 300, { fit: [340, 340] });
        doc.restore();
      }

      // header
      const full = imageBuffer(d.logoFull);
      if (full) doc.image(full, L, 30, { fit: [150, 46] });
      let y = 30;
      doc.fillColor(INK).font("Helvetica-Bold").fontSize(12).text(S.name.toUpperCase(), L, y, { width: CW, align: "right" });
      doc.font("Helvetica").fontSize(8.5).fillColor(MUTED);
      S.addressLines.forEach((l) => doc.text(l, L, doc.y, { width: CW, align: "right" }));
      doc.text(`${S.phone}  ·  ${S.website}`, L, doc.y, { width: CW, align: "right" });
      doc.fillColor(INK).font("Helvetica-Bold").text(`GSTIN: ${S.gstin}  |  PAN: ${S.pan}`, L, doc.y, { width: CW, align: "right" });
      y = Math.max(doc.y, 80) + 8;
      doc.moveTo(L, y).lineTo(R, y).lineWidth(2).strokeColor(BRAND).stroke();

      // title
      y += 14;
      doc.font("Helvetica-Bold").fontSize(16).fillColor(BRAND).text(isTax ? "TAX INVOICE" : "PROFORMA INVOICE", L, y);
      const badge = c.withGst ? (c.intra ? "CGST + SGST" : "IGST") : "WITHOUT GST";
      doc.font("Helvetica-Bold").fontSize(8).text(badge, L, y + 4, { width: CW, align: "right" });

      // meta row
      y += 30;
      const dt = invoice.createdAt ? new Date(invoice.createdAt) : new Date();
      const dateStr = dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
      const pos = [invoice.state, invoice.state_code ? `(${invoice.state_code})` : ""].filter(Boolean).join(" ") || invoice.country || "-";
      const meta = [["INVOICE NO.", invoice.invoice_no || "-"], ["INVOICE DATE", dateStr], [d.isExport ? "COUNTRY" : "PLACE OF SUPPLY", d.isExport ? invoice.country || "-" : pos]];
      const mw = CW / 3;
      doc.roundedRect(L, y, CW, 38, 5).lineWidth(1).strokeColor(LINE).stroke();
      meta.forEach(([k, v], i) => {
        const x = L + i * mw;
        if (i) doc.moveTo(x, y).lineTo(x, y + 38).strokeColor(LINE).stroke();
        doc.font("Helvetica-Bold").fontSize(7).fillColor(MUTED).text(k, x + 10, y + 8, { width: mw - 20 });
        doc.font("Helvetica-Bold").fontSize(10).fillColor(INK).text(v, x + 10, y + 20, { width: mw - 20 });
      });

      // parties
      y += 50;
      const bw = (CW - 12) / 2;
      const boxTop = y;
      doc.font("Helvetica-Bold").fontSize(8).fillColor(BRAND).text("BILLED TO", L + 10, y + 8);
      doc.font("Helvetica-Bold").fontSize(11).fillColor(INK).text(invoice.billing_name || "-", L + 10, y + 21, { width: bw - 20 });
      doc.font("Helvetica").fontSize(9).fillColor("#3a4256");
      if (invoice.company_address) doc.text(invoice.company_address, { width: bw - 20 });
      doc.text([invoice.state, invoice.country || "India"].filter(Boolean).join(", "), { width: bw - 20 });
      if (invoice.gst_number) doc.font("Helvetica-Bold").text(`GSTIN: ${invoice.gst_number}`, { width: bw - 20 });
      const leftBottom = doc.y;

      const bx = L + bw + 12;
      doc.font("Helvetica-Bold").fontSize(8).fillColor(BRAND).text("BANK DETAILS (NEFT / RTGS / IMPS)", bx + 10, y + 8);
      let by = y + 22;
      [["Account Name", S.bank.accountName], ["Account No.", S.bank.accountNo], ["IFSC Code", S.bank.ifsc], ["Bank", S.bank.bankName]].forEach(([k, v]) => {
        doc.font("Helvetica").fontSize(9).fillColor(MUTED).text(k, bx + 10, by, { width: 80 });
        doc.font("Helvetica-Bold").fillColor(INK).text(String(v || "-"), bx + 92, by, { width: bw - 102 });
        by = doc.y + 3;
      });
      const boxH = Math.max(leftBottom, by) - boxTop + 8;
      doc.roundedRect(L, boxTop, bw, boxH, 5).strokeColor(LINE).stroke();
      doc.roundedRect(bx, boxTop, bw, boxH, 5).strokeColor(LINE).stroke();

      // items table
      y = boxTop + boxH + 14;
      const cols = [
        { t: "#", w: 0.06, a: "center" }, { t: "DESCRIPTION OF SERVICE", w: 0.44, a: "left" }, { t: "SAC", w: 0.12, a: "center" },
        { t: "QTY", w: 0.08, a: "center" }, { t: `RATE (${cur.pdfSymbol})`, w: 0.15, a: "right" }, { t: `AMOUNT (${cur.pdfSymbol})`, w: 0.15, a: "right" },
      ];
      doc.rect(L, y, CW, 22).fill(BRAND);
      let x = L;
      cols.forEach((col) => {
        doc.font("Helvetica-Bold").fontSize(7.5).fillColor("#fff").text(col.t, x + 6, y + 8, { width: col.w * CW - 12, align: col.a });
        x += col.w * CW;
      });
      y += 22;
      const vals = ["1", invoice.description_of_service || "-", invoice.hsn_sac || d.defaultSac, String(c.quantity), invoiceCalc.formatINR(c.rate), invoiceCalc.formatINR(c.taxable)];
      doc.font("Helvetica").fontSize(9).fillColor(INK);
      const rowH = Math.max(26, doc.heightOfString(vals[1], { width: cols[1].w * CW - 12 }) + 16);
      x = L;
      cols.forEach((col, i) => {
        doc.text(vals[i], x + 6, y + 8, { width: col.w * CW - 12, align: col.a });
        x += col.w * CW;
      });
      y += rowH;
      doc.moveTo(L, y).lineTo(R, y).strokeColor(LINE).stroke();

      // totals + words
      y += 14;
      const tw = CW * 0.46;
      const tx = R - tw;
      const rows = [["Taxable value", m(c.taxable)]];
      if (c.withGst && c.intra) {
        rows.push([`CGST @ ${c.gstRate / 2}%`, m(c.cgst)], [`SGST @ ${c.gstRate / 2}%`, m(c.sgst)]);
      } else if (c.withGst) {
        rows.push([`IGST @ ${c.gstRate}%`, m(c.igst)]);
      }
      let ty = y;
      rows.forEach(([k, v]) => {
        doc.rect(tx, ty, tw, 22).strokeColor(LINE).stroke();
        doc.font("Helvetica").fontSize(9.5).fillColor(INK).text(k, tx + 10, ty + 7);
        doc.text(v, tx + 10, ty + 7, { width: tw - 20, align: "right" });
        ty += 22;
      });
      doc.rect(tx, ty, tw, 26).fill(BRAND);
      doc.font("Helvetica-Bold").fontSize(11).fillColor("#fff").text("Grand Total", tx + 10, ty + 8);
      doc.text(m(c.total), tx + 10, ty + 8, { width: tw - 20, align: "right" });
      ty += 26;

      const ww = CW - tw - 14;
      doc.roundedRect(L, y, ww, 50, 5).fillAndStroke(SOFT, "#d8eaec");
      doc.font("Helvetica-Bold").fontSize(7).fillColor(MUTED).text("AMOUNT IN WORDS", L + 10, y + 8);
      doc.font("Helvetica-Bold").fontSize(9).fillColor(INK).text(d.words, L + 10, y + 20, { width: ww - 20 });

      // terms + sign
      y = Math.max(ty, y + 50) + 24;
      if (y > 640) y = 640;
      const terms = ["Payment once made will not be refunded.", `All rights reserved to ${S.name}.`, "Any dispute is subject to Jaipur jurisdiction only."];
      if (!isTax) terms.push("This is a proforma invoice and not a tax invoice.");
      if (d.isExport && !c.withGst) terms.push("Export of services without payment of IGST.");
      doc.roundedRect(L, y, bw, 110, 5).strokeColor(LINE).stroke();
      doc.font("Helvetica-Bold").fontSize(8).fillColor(BRAND).text("TERMS & CONDITIONS", L + 10, y + 8);
      doc.font("Helvetica").fontSize(8.5).fillColor("#3a4256");
      terms.forEach((t, i) => doc.text(`${i + 1}. ${t}`, L + 10, i ? doc.y + 2 : y + 22, { width: bw - 20 }));

      doc.roundedRect(bx, y, bw, 110, 5).strokeColor(LINE).stroke();
      doc.font("Helvetica-Bold").fontSize(9.5).fillColor(INK).text(`For ${S.name.toUpperCase()}`, bx, y + 12, { width: bw, align: "center" });
      doc.moveTo(bx + 30, y + 80).lineTo(bx + bw - 30, y + 80).strokeColor(INK).stroke();
      doc.font("Helvetica").fontSize(9).text("Authorised Signatory", bx, y + 85, { width: bw, align: "center" });
      doc.fontSize(8).fillColor(MUTED).text(`${S.signatory}, Director`, bx, y + 97, { width: bw, align: "center" });

      doc.font("Helvetica").fontSize(8).fillColor(MUTED).text("This is a computer generated invoice. Thank you for your business!", L, 800, { width: CW, align: "center" });
      doc.end();
    } catch (e) {
      reject(e);
    }
  });
}

module.exports = { buildInvoicePdf };
