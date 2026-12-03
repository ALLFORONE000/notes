// Class Hub uploader. Deploy as a Web app: Execute as "Me", Who has access "Anyone".
// Uses only the "drive.file" permission (see appsscript.json), so this script can
// touch ONLY files and folders it created itself. The rest of your Drive is off limits.
const FOLDER_NAME = 'NOTESHUB';
const REPO = 'allforone000/notes';

function getFolderId() {
  const props = PropertiesService.getScriptProperties();
  let id = props.getProperty('FOLDER_ID');
  if (id) {
    try {
      const f = Drive.Files.get(id, { fields: 'id,trashed' });
      if (f && !f.trashed) return id;
    } catch (e) { /* folder gone, make a new one */ }
  }
  const found = Drive.Files.list({
    q: "name='" + FOLDER_NAME + "' and mimeType='application/vnd.google-apps.folder' and trashed=false",
    fields: 'files(id)', pageSize: 1
  });
  if (found.files && found.files.length) {
    id = found.files[0].id;
  } else {
    id = Drive.Files.create({ name: FOLDER_NAME, mimeType: 'application/vnd.google-apps.folder' }, null, { fields: 'id' }).id;
    Drive.Permissions.create({ role: 'reader', type: 'anyone' }, id);
  }
  props.setProperty('FOLDER_ID', id);
  return id;
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    // Only the teacher (someone with write access to the GitHub repo) may upload.
    const r = UrlFetchApp.fetch('https://api.github.com/repos/' + REPO, {
      headers: { Authorization: 'Bearer ' + d.token, 'User-Agent': 'class-hub', Accept: 'application/vnd.github+json' },
      muteHttpExceptions: true
    });
    if (r.getResponseCode() !== 200) return out({ error: 'Not allowed' });
    const info = JSON.parse(r.getContentText());
    if (!info.permissions || !info.permissions.push) return out({ error: 'Not allowed' });

    const blob = Utilities.newBlob(Utilities.base64Decode(d.data), d.mime || 'application/octet-stream', d.name);
    const file = Drive.Files.create({ name: d.name, parents: [getFolderId()] }, blob, { fields: 'id' });
    Drive.Permissions.create({ role: 'reader', type: 'anyone' }, file.id);
    return out({ id: file.id });
  } catch (err) {
    return out({ error: String(err) });
  }
}

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
