const pdf = require('html-pdf');
const ejs = require('ejs');
const path = require('path');

exports.generateInvoicePDF = (invoiceData, res) => {
  try {
    // Create a document
    const doc = new PDFDocument({ margin: 50, size: 'A4' });
    
    // Set response headers for PDF download
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename=Invoice-${invoiceData.invoice_no}.pdf`);
    
    // Pipe the PDF to response
    doc.pipe(res);
    
    // Add content to PDF (matching your sample format)
    
    // ===== HEADER =====
    doc.fontSize(16).font('Helvetica-Bold').text('PERFORMA INVOICE', { align: 'center' });
    doc.moveDown();
    
    // Company Details
    doc.fontSize(12).font('Helvetica-Bold').text('DINOUSTECH PRIVATE LIMITED');
    doc.font('Helvetica').text(`GSTIN: ${invoiceData.gst_number || '08AAKCD5415F1ZQ'}`);
    doc.text('Plot no.2,4th floor,Ganga Tower,Tagore Nagar,ChitraRoot');
    doc.moveDown();
    
    // Invoice Details
    doc.font('Helvetica-Bold').text(`Tax Invoice No.: ${invoiceData.invoice_no || '-'}`);
    doc.moveDown();
    
    // ===== CUSTOMER DETAILS =====
    doc.font('Helvetica-Bold').text('Bill To:');
    doc.font('Helvetica').text(invoiceData.billing_name || '');
    doc.text(invoiceData.company_address || '');
    doc.text(`State: ${invoiceData.state || ''} - ${invoiceData.state_code || ''}`);
    doc.text(`Country: ${invoiceData.country || 'India'}`);
    doc.moveDown();
    
    // ===== SERVICE DETAILS =====
    // Create table for service details
    const tableTop = doc.y;
    const itemCodeX = 50;
    const descriptionX = 150;
    const hsnX = 300;
    const quantityX = 400;
    const amountX = 480;
    
    // Table Headers
    doc.font('Helvetica-Bold')
      .fontSize(10)
      .text('Item Code', itemCodeX, tableTop)
      .text('Description', descriptionX, tableTop)
      .text('HSN/SAC', hsnX, tableTop)
      .text('Qty', quantityX, tableTop)
      .text('Amount', amountX, tableTop);
    
    // Table Line
    doc.moveTo(50, doc.y + 5)
      .lineTo(550, doc.y + 5)
      .stroke();
    
    // Table Content
    const rowStart = doc.y + 10;
    
    doc.font('Helvetica')
      .fontSize(10)
      .text('001', itemCodeX, rowStart)
      .text(invoiceData.description_of_service || 'Web Development Services', descriptionX, rowStart)
      .text(invoiceData.hsn_sac || '998314', hsnX, rowStart)
      .text(invoiceData.quantity || '1', quantityX, rowStart)
      .text(`₹${invoiceData.invoice_amount || '0'}`, amountX, rowStart);
    
    doc.moveDown(3);
    
    // ===== TOTALS =====
    const totalY = doc.y + 20;
    const subtotal = invoiceData.invoice_amount || 0;
    const gstRate = invoiceData.with_gst ? 18 : 0;
    const gstAmount = (subtotal * gstRate) / 100;
    const totalAmount = parseFloat(subtotal) + parseFloat(gstAmount);
    
    doc.font('Helvetica')
      .text('Subtotal:', 400, totalY)
      .text(`₹${subtotal}`, amountX, totalY);
    
    doc.text(`IGST @${gstRate}%:`, 400, totalY + 20)
      .text(`₹${gstAmount.toFixed(2)}`, amountX, totalY + 20);
    
    doc.font('Helvetica-Bold')
      .text('Total Amount:', 400, totalY + 40)
      .text(`₹${totalAmount.toFixed(2)}`, amountX, totalY + 40);
    
    // Amount in Words
    doc.moveDown(2);
    doc.font('Helvetica').text(`Amount In Words: ${numberToWords(totalAmount)} Only`);
    doc.moveDown();
    
    // ===== BANK DETAILS =====
    doc.font('Helvetica-Bold').text('Bank Details for NEFT/RTGS/IMPS');
    doc.font('Helvetica').text('Account Name: Dinoustech Private Limited');
    doc.text('Account No.: 50200091101451');
    doc.text('IFSC Code: HDFC0008033');
    doc.text('Bank Name: HDFC Bank');
    doc.moveDown();
    
    // ===== FOOTER NOTES =====
    doc.font('Helvetica').fontSize(9);
    doc.text('1. PAN NO: A AKCD5415 F - DINOUSTECH PRIVATE LIMITED');
    doc.text('2. Payment once made will not be refunded.');
    doc.text('3. All Rights Reserved to Dinoustech Private Limited');
    doc.text('4. Any Dispute is subject to Jaipur jurisdiction only');
    doc.moveDown();
    
    // ===== SIGNATURE =====
    doc.text('Authorised Signatory ( Kapil Sharma)', 400, doc.y, { align: 'right' });
    
    // Finalize the PDF
    doc.end();
    
  } catch (error) {
    console.error('Error generating PDF:', error);
    res.status(500).json({ success: false, message: 'Error generating PDF' });
  }
};

// Helper function to convert number to words
function numberToWords(num) {
  const a = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen'
  ];
  
  const b = [
    '', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'
  ];
  
  const getWords = (n) => {
    if (n < 20) return a[n];
    if (n < 100) return b[Math.floor(n / 10)] + (n % 10 ? ' ' + a[n % 10] : '');
    if (n < 1000) return a[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' and ' + getWords(n % 100) : '');
    if (n < 100000) return getWords(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + getWords(n % 1000) : '');
    if (n < 10000000) return getWords(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + getWords(n % 100000) : '');
    return getWords(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + getWords(n % 10000000) : '');
  };
  
  if (num === 0) return 'Zero';
  return getWords(Math.floor(num));
}