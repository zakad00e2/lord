// Deploy as a web app running as the sheet owner. Set WAITLIST_SECRET in
// Apps Script's project properties, and use the same value on the server.
function doPost(e) {
  const reply = (result) => ContentService.createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
  try {
    const data = JSON.parse(e.postData.contents);
    const secret = PropertiesService.getScriptProperties().getProperty('WAITLIST_SECRET');
    if (!secret || data.secret !== secret || typeof data.email !== 'string') return reply({ ok: false });
    const email = data.email.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@<>]+@[^\s@<>.]+(?:\.[^\s@<>.]+)+$/.test(email)) return reply({ ok: false });
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Emails');
      const lastRow = sheet.getLastRow();
      const exists = lastRow > 1 && sheet.getRange(2, 1, lastRow - 1, 1).getValues()
        .some(([value]) => String(value).toLowerCase() === email);
      if (exists) return reply({ ok: false, error: 'duplicate_email' });
      sheet.appendRow([email]);
      return reply({ ok: true });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    return reply({ ok: false });
  }
}
