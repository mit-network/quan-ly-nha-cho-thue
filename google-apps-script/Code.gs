/**
 * ============================================================================
 * TrọPro — Google Apps Script Backend (Google Sheets + Google Drive)
 * ============================================================================
 * Hướng dẫn cài đặt (3 bước):
 * 1. Tạo 1 file Google Sheets mới -> chọn "Tiện ích mở rộng" (Extensions) -> "Apps Script".
 * 2. Xóa code mặc định, dán toàn bộ nội dung file này vào -> sửa MY_SECRET_PIN bên dưới -> bấm Lưu (Ctrl+S).
 * 3. Chọn "Triển khai" (Deploy) -> "Tùy chọn triển khai mới" (New deployment):
 *    - Loại: Ứng dụng web (Web app)
 *    - Thực thi với tư cách: Tôi (Me)
 *    - Người có quyền truy cập: Bất kỳ ai (Anyone)
 *    -> Bấm Triển khai -> Cấp quyền -> Copy URL Web App dán vào mục Cài đặt của trang web TrọPro!
 */

const MY_SECRET_PIN = '123456'; // <-- ĐỔI MÃ PIN BẢO MẬT CỦA BẠN TẠI ĐÂY
// Đường dẫn trong My Drive tương ứng G:\My Drive\IT\AI\Antigravity\Projects\Quan ly nha cho thue\src\data\image_CCCD
const DRIVE_FOLDER_PATH = [
  'IT',
  'AI',
  'Antigravity',
  'Projects',
  'Quan ly nha cho thue',
  'src',
  'data',
  'image_CCCD',
];

const SHEET_SCHEMAS = {
  Settings: ['key', 'json_value', 'updated_at'],
  Properties: [
    'id',
    'name',
    'address',
    'defaultElectricMode',
    'defaultElectricPrice',
    'defaultWaterMode',
    'defaultWaterPrice',
    'defaultServices',
    'notes',
  ],
  Rooms: [
    'id',
    'propertyId',
    'roomCode',
    'floor',
    'baseRent',
    'status',
    'electricMode',
    'electricPrice',
    'waterMode',
    'waterPrice',
    'services',
    'lastElectricIndex',
    'lastWaterIndex',
    'notes',
  ],
  Contracts: [
    'id',
    'roomId',
    'startDate',
    'endDate',
    'monthlyRent',
    'depositAmount',
    'depositStatus',
    'paymentDay',
    'numOccupants',
    'status',
    'customTerms',
    'notes',
  ],
  Tenants: [
    'id',
    'contractId',
    'roomId',
    'fullName',
    'phone',
    'dob',
    'gender',
    'cccdNumber',
    'cccdIssueDate',
    'cccdIssuePlace',
    'permanentAddress',
    'licensePlate',
    'isRepresentative',
    'cccdFrontUrl',
    'cccdBackUrl',
    'residenceStatus',
    'residenceStartDate',
    'residenceExpiryDate',
    'residenceNote',
  ],
  Invoices: [
    'id',
    'month',
    'roomId',
    'contractId',
    'roomRent',
    'electricMode',
    'electricOld',
    'electricNew',
    'electricUnitPrice',
    'electricBreakdown',
    'electricTotal',
    'electricManualOverride',
    'waterMode',
    'waterOld',
    'waterNew',
    'waterUnitPrice',
    'waterQuantity',
    'waterTotal',
    'waterManualOverride',
    'services',
    'extraAdjustment',
    'extraAdjustmentNote',
    'totalAmount',
    'paidAmount',
    'paymentStatus',
    'paidDate',
    'vietqrContent',
    'notes',
    'createdAt',
  ],
};

const JSON_COLUMNS = new Set([
  'defaultServices',
  'services',
  'electricBreakdown',
]);

const NUMBER_COLUMNS = new Set([
  'defaultElectricPrice',
  'defaultWaterPrice',
  'baseRent',
  'electricPrice',
  'waterPrice',
  'lastElectricIndex',
  'lastWaterIndex',
  'monthlyRent',
  'depositAmount',
  'paymentDay',
  'numOccupants',
  'roomRent',
  'electricOld',
  'electricNew',
  'electricUnitPrice',
  'electricTotal',
  'waterOld',
  'waterNew',
  'waterUnitPrice',
  'waterQuantity',
  'waterTotal',
  'extraAdjustment',
  'totalAmount',
  'paidAmount',
]);

const BOOLEAN_COLUMNS = new Set([
  'isRepresentative',
  'electricManualOverride',
  'waterManualOverride',
]);

function doGet() {
  return jsonResponse({
    ok: true,
    service: 'TroPro Google Sheets API',
    version: '1.0.0',
    message: 'API đang hoạt động. Sử dụng POST kèm mã PIN để đồng bộ dữ liệu.',
  });
}

function getConfiguredPin_() {
  const propPin = PropertiesService.getScriptProperties().getProperty('MY_SECRET_PIN');
  return String(propPin || MY_SECRET_PIN);
}

function doPost(e) {
  try {
    const cache = CacheService.getScriptCache();
    const failCount = Number(cache.get('PIN_FAIL_COUNT') || 0);
    if (failCount >= 5) {
      return jsonResponse({
        ok: false,
        error: 'Nhập sai mã PIN quá 5 lần. Hệ thống tạm khóa 5 phút để bảo mật.',
      });
    }

    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const body = JSON.parse(raw);

    if (String(body.pin || '') !== getConfiguredPin_()) {
      cache.put('PIN_FAIL_COUNT', String(failCount + 1), 300);
      return jsonResponse({
        ok: false,
        error: 'Sai mã PIN bảo mật! Vui lòng kiểm tra lại MY_SECRET_PIN trong Apps Script.',
      });
    }
    if (failCount > 0) cache.remove('PIN_FAIL_COUNT');

    const action = body.action;
    if (action === 'ping' || action === 'init') {
      ensureAllSheets_();
      return jsonResponse({
        ok: true,
        message: 'Kết nối thành công và đã khởi tạo đủ 6 bảng trên Google Sheets!',
        spreadsheetName: SpreadsheetApp.getActiveSpreadsheet().getName(),
      });
    }

    if (action === 'pull') {
      ensureAllSheets_();
      const data = pullAllData_();
      return jsonResponse({
        ok: true,
        data: data,
        syncedAt: new Date().toISOString(),
      });
    }

    if (action === 'push') {
      ensureAllSheets_();
      pushAllData_(body.data);
      return jsonResponse({
        ok: true,
        message: 'Đã lưu toàn bộ dữ liệu lên Google Sheets thành công!',
        syncedAt: new Date().toISOString(),
      });
    }

    if (action === 'uploadImage') {
      const url = saveBase64ImageToDrive_(body.fileName, body.dataUrl);
      return jsonResponse({
        ok: true,
        url: url,
      });
    }

    return jsonResponse({ ok: false, error: 'Hành động không hợp lệ: ' + action });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: 'Lỗi Apps Script: ' + (err && err.message ? err.message : String(err)),
    });
  }
}

function jsonResponse(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function ensureAllSheets_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SHEET_SCHEMAS).forEach(function (sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    const headers = SHEET_SCHEMAS[sheetName];
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0f766e')
        .setFontColor('#ffffff');
      sheet.setFrozenRows(1);
    }
  });
}

function pullAllData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Read Settings
  let settings = null;
  const settingsSheet = ss.getSheetByName('Settings');
  if (settingsSheet && settingsSheet.getLastRow() > 1) {
    const rows = settingsSheet.getRange(2, 1, settingsSheet.getLastRow() - 1, 3).getValues();
    for (let i = 0; i < rows.length; i++) {
      if (rows[i][0] === 'app_settings' && rows[i][1]) {
        settings = JSON.parse(String(rows[i][1]));
        break;
      }
    }
  }

  return {
    settings: settings,
    properties: readTable_(ss, 'Properties'),
    rooms: readTable_(ss, 'Rooms'),
    contracts: readTable_(ss, 'Contracts'),
    tenants: readTable_(ss, 'Tenants'),
    invoices: readTable_(ss, 'Invoices'),
  };
}

function readTable_(ss, sheetName) {
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const headers = SHEET_SCHEMAS[sheetName];
  const values = sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).getValues();

  return values
    .filter(function (row) {
      return row[0] !== '' && row[0] !== null;
    })
    .map(function (row) {
      const obj = {};
      headers.forEach(function (col, idx) {
        const val = row[idx];
        if (JSON_COLUMNS.has(col)) {
          try {
            obj[col] = val ? JSON.parse(String(val)) : [];
          } catch (e) {
            obj[col] = [];
          }
        } else if (NUMBER_COLUMNS.has(col)) {
          obj[col] = Number(val) || 0;
        } else if (BOOLEAN_COLUMNS.has(col)) {
          obj[col] = val === true || String(val).toLowerCase() === 'true';
        } else if (val instanceof Date) {
          obj[col] = Utilities.formatDate(val, Session.getScriptTimeZone(), 'yyyy-MM-dd');
        } else {
          obj[col] = val === null || val === undefined ? '' : String(val);
        }
      });
      return obj;
    });
}

function pushAllData_(data) {
  if (!data) throw new Error('Thiếu dữ liệu đồng bộ.');
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  // Save Settings
  if (data.settings) {
    const sheet = ss.getSheetByName('Settings');
    sheet.clearContents();
    sheet.getRange(1, 1, 1, 3).setValues([SHEET_SCHEMAS.Settings]);
    sheet
      .getRange(2, 1, 1, 3)
      .setValues([['app_settings', JSON.stringify(data.settings), new Date().toISOString()]]);
  }

  writeTable_(ss, 'Properties', data.properties || []);
  writeTable_(ss, 'Rooms', data.rooms || []);
  writeTable_(ss, 'Contracts', data.contracts || []);
  writeTable_(ss, 'Tenants', data.tenants || []);
  writeTable_(ss, 'Invoices', data.invoices || []);
}

function writeTable_(ss, sheetName, records) {
  const sheet = ss.getSheetByName(sheetName);
  const headers = SHEET_SCHEMAS[sheetName];
  sheet.clearContents();
  sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  sheet
    .getRange(1, 1, 1, headers.length)
    .setFontWeight('bold')
    .setBackground('#0f766e')
    .setFontColor('#ffffff');

  if (!records || records.length === 0) return;

  const rows = records.map(function (item) {
    return headers.map(function (col) {
      const val = item[col];
      if (JSON_COLUMNS.has(col)) {
        return JSON.stringify(val || []);
      }
      if (val === undefined || val === null) return '';
      return val;
    });
  });

  sheet.getRange(2, 1, rows.length, headers.length).setValues(rows);
}

function getOrCreateFolderByPath_(segments) {
  let current = DriveApp.getRootFolder();
  for (let i = 0; i < segments.length; i++) {
    const it = current.getFoldersByName(segments[i]);
    current = it.hasNext() ? it.next() : current.createFolder(segments[i]);
  }
  return current;
}

function saveBase64ImageToDrive_(fileName, dataUrl) {
  if (!dataUrl || dataUrl.indexOf('base64,') === -1) {
    throw new Error('Dữ liệu ảnh không hợp lệ.');
  }
  const parts = dataUrl.split('base64,');
  const mimeMatch = parts[0].match(/data:(.*?);/);
  const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const bytes = Utilities.base64Decode(parts[1]);
  const finalName = fileName || 'Khach_thue - CCCD.jpg';
  const blob = Utilities.newBlob(bytes, mimeType, finalName);

  const folder = getOrCreateFolderByPath_(DRIVE_FOLDER_PATH);
  const existing = folder.getFilesByName(finalName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}
