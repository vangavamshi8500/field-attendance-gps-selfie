// Field Attendance backend — Google Apps Script bound to a Google Sheet.
// Script Properties required: ADMIN_USER, ADMIN_PASS, SELFIE_FOLDER_ID (folder ID or full folder link).
// Deploy: Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
const TZ = 'Asia/Kolkata';
const HEAD = ['Date','Code','Name','DCCB','District','Mode','Place','In','Out','InLat','InLng','OutLat','OutLng','Selfie'];
const P = k => {
  let v = PropertiesService.getScriptProperties().getProperty(k);
  if (k === 'SELFIE_FOLDER_ID' && v) v = v.trim().replace(/.*\/folders\//, '').split(/[?/]/)[0]; // accept ID or full link
  return v;
};
const out = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const ds = v => v instanceof Date ? Utilities.formatDate(v, TZ, 'yyyy-MM-dd') : String(v);
const tel = v => String(v).replace(/\D/g, '').slice(-10);

function sh(name) { // returns a sheet, creating it with headers if missing
  const ss = SpreadsheetApp.getActive();
  let s = ss.getSheetByName(name);
  if (!s) {
    s = ss.insertSheet(name);
    if (name === 'Attendance') { s.appendRow(HEAD); s.getRange('A:A').setNumberFormat('@'); s.getRange('H:I').setNumberFormat('@'); }
    if (name === 'Roster') s.appendRow(['Code','Name','DCCB','District','Mobile','Role']);
  }
  return s;
}
const rows = n => { const v = sh(n).getDataRange().getValues(), h = v.shift(); return v.map(r => Object.fromEntries(h.map((k, i) => [k, r[i]]))); };

function setup() { sh('Roster'); sh('Attendance'); }

function authorize() { // run once from the editor to grant Sheets + Drive permissions
  setup();
  const id = P('SELFIE_FOLDER_ID');
  if (!id) throw new Error('Add script property SELFIE_FOLDER_ID first.');
  const f = DriveApp.getFolderById(id);
  f.createFile('permission-test.txt', 'ok').setTrashed(true);
  Logger.log('All OK. Folder: ' + f.getName() + ' | Staff rows: ' + (sh('Roster').getLastRow() - 1));
}

function doGet() { // public staff list WITHOUT mobile numbers
  try { return out(rows('Roster').map(r => ({ code: r.Code, name: r.Name, dccb: r.DCCB, district: r.District }))); }
  catch (err) { return out({ err: 'Server error: ' + err.message }); }
}

function doPost(e) {
  try { return handle(e); } catch (err) { return out({ err: 'Server error: ' + err.message }); }
}

function handle(e) {
  const d = JSON.parse(e.postData.contents), now = new Date();
  const day = Utilities.formatDate(now, TZ, 'yyyy-MM-dd'), time = Utilities.formatDate(now, TZ, 'HH:mm');

  if (d.a === 'admin') {
    if (!P('ADMIN_USER') || d.user !== P('ADMIN_USER') || d.pass !== P('ADMIN_PASS')) return out({ err: 'Wrong username or password.' });
    return out({ rows: rows('Attendance').filter(r => ds(r.Date) === (d.date || day)), roster: rows('Roster').map(r => ({ code: r.Code, name: r.Name })) });
  }

  const s = rows('Roster').find(r => String(r.Code).trim() === String(d.code).trim());
  if (!s || tel(s.Mobile) !== tel(d.mobile)) return out({ err: 'Mobile number does not match the staff roster.' });

  const A = sh('Attendance'), all = A.getDataRange().getValues();
  const idx = all.findIndex((r, i) => i && ds(r[0]) === day && String(r[1]) === String(d.code));
  const today = idx > 0 ? { in: all[idx][7], out: all[idx][8] } : null;
  if (d.a === 'verify') return out({ ok: true, name: s.Name, today });

  if (d.a === 'punch') {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      if (!d.lat) return out({ err: 'GPS location is required.' });
      if (idx > 0 && all[idx][8]) return out({ err: 'Already punched out today.' });
      if (!P('SELFIE_FOLDER_ID')) return out({ err: 'Admin setup missing: SELFIE_FOLDER_ID.' });
      const blob = Utilities.newBlob(Utilities.base64Decode(d.selfie), 'image/jpeg', d.code + '_' + day + '_' + time.replace(':', '') + '.jpg');
      const url = DriveApp.getFolderById(P('SELFIE_FOLDER_ID')).createFile(blob).getUrl(); // stays private to the Drive owner
      if (idx < 1) A.appendRow([day, s.Code, s.Name, s.DCCB, s.District, d.mode, d.place || '', time, '', d.lat, d.lng, '', '', url]);
      else { A.getRange(idx + 1, 9).setValue(time); A.getRange(idx + 1, 12, 1, 2).setValues([[d.lat, d.lng]]); }
      return out({ ok: true, type: idx < 1 ? 'In' : 'Out', time });
    } finally { lock.releaseLock(); }
  }
  return out({ err: 'Unknown request.' });
}
