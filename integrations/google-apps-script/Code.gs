// Srivari Meadows lead receiver. Deploy as a web app, executing as the owner.
// Called ONLY by the Next.js server, never directly by browser JavaScript.
var SPREADSHEET_ID = '1k4HsUWZuWoeDS_oa57i-ei6YIkcO3JxPYRovQ_W4LmA';
var SHEET_NAME = 'Sheet1';
var HEADERS = ['Received at (UTC)', 'Lead ID', 'Name', 'Email', 'Phone',
  'Villa preference', 'Form source', 'UTM source', 'UTM medium', 'UTM network',
  'UTM campaign', 'UTM adgroup', 'UTM ad', 'UTM term', 'UTM search'];

// Run once in the Apps Script editor. Adds headers only to a completely empty
// tab, and creates a server secret in Project Settings > Script properties.
function setup() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sheet = getLeadSheet();
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
      sheet.setFrozenRows(1);
    }
    checkHeaders(sheet);
    var properties = PropertiesService.getScriptProperties();
    if (!properties.getProperty('LEADS_SHARED_SECRET')) {
      properties.setProperty('LEADS_SHARED_SECRET', Utilities.getUuid() + Utilities.getUuid());
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
}

function getLeadSheet() {
  var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Missing destination tab');
  return sheet;
}

function checkHeaders(sheet) {
  var actual = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  if (HEADERS.some(function (header, i) { return actual[i] !== header; })) {
    throw new Error('Unexpected headers; existing data was not changed');
  }
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  // No lead data, configuration, or credentials are exposed by this endpoint.
  return jsonResponse({ service: 'Srivari Meadows leads', ok: true });
}

function doPost(e) {
  var lock;
  try {
    var body = e && e.postData && e.postData.contents;
    if (!body || body.length > 20000) return jsonResponse({ ok: false, error: 'invalid_request' });
    var data = JSON.parse(body);
    var secret = PropertiesService.getScriptProperties().getProperty('LEADS_SHARED_SECRET');
    if (!secret || !data || data.secret !== secret) {
      return jsonResponse({ ok: false, error: 'unauthorized' });
    }
    var fields = ['name', 'email', 'phone', 'looking', 'source', 'utm_source',
      'utm_medium', 'utm_network', 'utm_campaign', 'utm_adgroup', 'utm_ad', 'utm_term', 'utm_search'];
    if (fields.some(function (key) {
      return data[key] != null && (typeof data[key] !== 'string' || data[key].length > 1000);
    }) || typeof data.leadId !== 'string' || !/^[a-zA-Z0-9-]{16,80}$/.test(data.leadId)
      || !data.name || !data.name.trim() || !/^[6-9]\d{9}$/.test(data.phone || '')
      || (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email))) {
      return jsonResponse({ ok: false, error: 'invalid_fields' });
    }
    lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return jsonResponse({ ok: false, error: 'busy' });
    var sheet = getLeadSheet();
    checkHeaders(sheet);
    var last = sheet.getLastRow();
    if (last > 1 && sheet.getRange(2, 2, last - 1, 1).createTextFinder(data.leadId)
      .matchEntireCell(true).useRegularExpression(false).findNext()) {
      return jsonResponse({ ok: true, leadId: data.leadId, duplicate: true });
    }
    var row = [new Date().toISOString(), data.leadId].concat(fields.map(function (key) {
      return (data[key] || '').trim();
    }));
    if (last === sheet.getMaxRows()) sheet.insertRowsAfter(last, 100);
    // Literal rich text prevents submitted values from becoming Sheet formulas.
    sheet.getRange(last + 1, 1, 1, HEADERS.length).setRichTextValues([row.map(function (value) {
      return SpreadsheetApp.newRichTextValue().setText(value).build();
    })]);
    SpreadsheetApp.flush();
    return jsonResponse({ ok: true, leadId: data.leadId });
  } catch (error) {
    // Do not return internal errors, the secret, or personal lead data.
    return jsonResponse({ ok: false, error: 'save_failed' });
  } finally {
    if (lock && lock.hasLock()) lock.releaseLock();
  }
}
