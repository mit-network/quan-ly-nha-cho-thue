import type {
  AppSettings,
  Contract,
  ElectricMode,
  ElectricTier,
  ElectricTierBreakdown,
  Invoice,
  Property,
  ResidenceStatus,
  Room,
  Tenant,
  WaterMode,
} from '../types';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function formatCurrency(value: number): string {
  const rounded = Math.round(Number(value) || 0);
  return new Intl.NumberFormat('vi-VN').format(rounded) + ' đ';
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('vi-VN').format(Math.round(Number(value) || 0));
}

export function formatDateVN(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('T')[0].split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function getCurrentMonthStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function daysUntil(isoDate?: string): number | null {
  if (!isoDate) return null;
  const target = new Date(isoDate + 'T00:00:00');
  if (Number.isNaN(target.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = target.getTime() - today.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

export function getEffectiveResidenceStatus(
  tenant: Tenant,
  warningDays = 15
): ResidenceStatus {
  if (tenant.residenceStatus === 'unregistered') return 'unregistered';
  if (tenant.residenceExpiryDate) {
    const remaining = daysUntil(tenant.residenceExpiryDate);
    if (remaining !== null) {
      if (remaining < 0) return 'expired';
      if (remaining <= warningDays) return 'expiring';
    }
  }
  return tenant.residenceStatus;
}

export function removeVietnameseAccents(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^a-zA-Z0-9\s/-]/g, '')
    .trim();
}

export function formatTransferContent(
  template: string,
  roomCode: string,
  monthStr: string
): string {
  const [year, month] = monthStr.split('-');
  const raw = (template || 'TT {PHONG} T{THANG}/{NAM}')
    .replace(/\{PHONG\}/gi, roomCode)
    .replace(/\{THANG\}/gi, month || '')
    .replace(/\{NAM\}/gi, year || '');
  return removeVietnameseAccents(raw).toUpperCase();
}

export function buildVietQrUrl(
  settings: AppSettings,
  amount: number,
  content: string
): string {
  const { bankId, accountNo, accountName } = settings.bank;
  const cleanAccountNo = (accountNo || '').replace(/\s+/g, '');
  if (!bankId || !cleanAccountNo) return '';
  const cleanAmount = Math.max(0, Math.round(amount));
  const cleanInfo = encodeURIComponent(removeVietnameseAccents(content).slice(0, 60));
  const cleanName = encodeURIComponent(removeVietnameseAccents(accountName || ''));
  return `https://img.vietqr.io/image/${encodeURIComponent(bankId)}-${encodeURIComponent(
    cleanAccountNo
  )}-compact2.png?amount=${cleanAmount}&addInfo=${cleanInfo}&accountName=${cleanName}`;
}

export function extractInlinePngFromVietQrSvg(svgText: string): string | null {
  const match = svgText.match(/href=["'](data:image\/[^"']+)["']/i);
  return match ? match[1] : null;
}

export async function fetchVietQrDataUrl(url: string): Promise<string> {
  if (!url) return '';
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('svg')) {
    const svgText = await res.text();
    const inlinePng = extractInlinePngFromVietQrSvg(svgText);
    if (inlinePng) return inlinePng;
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgText)}`;
  }
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được ảnh QR'));
    reader.readAsDataURL(blob);
  });
}

export function calculateElectricCost(params: {
  mode: ElectricMode;
  oldIndex: number;
  newIndex: number;
  fixedPrice: number;
  tiers: ElectricTier[];
  vatPercent: number;
}): { usage: number; total: number; breakdown: ElectricTierBreakdown[] } {
  const usage = Math.max(0, (Number(params.newIndex) || 0) - (Number(params.oldIndex) || 0));

  if (params.mode === 'fixed') {
    const total = Math.round(usage * (Number(params.fixedPrice) || 0));
    return { usage, total, breakdown: [] };
  }

  // EVN tiered calculation
  let remaining = usage;
  const breakdown: ElectricTierBreakdown[] = [];
  let subtotal = 0;

  for (const tier of params.tiers) {
    if (remaining <= 0) break;
    const tierKwh =
      tier.limitKwh === null || tier.limitKwh <= 0
        ? remaining
        : Math.min(remaining, tier.limitKwh);
    const amount = Math.round(tierKwh * tier.price);
    breakdown.push({
      label: tier.label,
      kwh: tierKwh,
      price: tier.price,
      amount,
    });
    subtotal += amount;
    remaining -= tierKwh;
  }

  const vat = Math.round((subtotal * (Number(params.vatPercent) || 0)) / 100);
  const total = subtotal + vat;
  return { usage, total, breakdown };
}

export function calculateWaterCost(params: {
  mode: WaterMode;
  oldIndex: number;
  newIndex: number;
  unitPrice: number;
  occupants: number;
}): { quantity: number; total: number } {
  const price = Number(params.unitPrice) || 0;
  if (params.mode === 'meter') {
    const qty = Math.max(0, (Number(params.newIndex) || 0) - (Number(params.oldIndex) || 0));
    return { quantity: qty, total: Math.round(qty * price) };
  }
  if (params.mode === 'per_person') {
    const qty = Math.max(1, Number(params.occupants) || 1);
    return { quantity: qty, total: Math.round(qty * price) };
  }
  // fixed_room
  return { quantity: 1, total: Math.round(price) };
}

export function calculateInvoiceGrandTotal(invoice: Pick<
  Invoice,
  'roomRent' | 'electricTotal' | 'waterTotal' | 'services' | 'extraAdjustment'
>): number {
  const servicesSum = (invoice.services || []).reduce(
    (sum, s) => sum + (Number(s.amount) || 0),
    0
  );
  return Math.round(
    (Number(invoice.roomRent) || 0) +
      (Number(invoice.electricTotal) || 0) +
      (Number(invoice.waterTotal) || 0) +
      servicesSum +
      (Number(invoice.extraAdjustment) || 0)
  );
}

export function renderContractText(
  template: string,
  ctx: {
    settings: AppSettings;
    property?: Property;
    room?: Room;
    contract: Contract;
    representative?: Tenant;
    tenants: Tenant[];
  }
): string {
  const { settings, property, room, contract, representative, tenants } = ctx;
  const today = formatDateVN(getTodayIso());

  const electricDesc =
    room?.electricMode === 'tiered'
      ? `Theo biểu giá điện bậc thang nhà nước (+ ${settings.electricVatPercent}% VAT)`
      : `${formatCurrency(room?.electricPrice || 0)} / kWh`;

  const waterDesc =
    room?.waterMode === 'meter'
      ? `${formatCurrency(room?.waterPrice || 0)} / m³`
      : room?.waterMode === 'per_person'
      ? `${formatCurrency(room?.waterPrice || 0)} / người / tháng`
      : `${formatCurrency(room?.waterPrice || 0)} / phòng / tháng`;

  const servicesDesc =
    room && room.services.length > 0
      ? room.services
          .map(
            (s) =>
              `- ${s.name}: ${formatCurrency(s.amount)} / ${
                s.unit === 'person' ? 'người' : 'phòng'
              } / tháng`
          )
          .join('\n')
      : '- Không có phí dịch vụ bổ sung.';

  const membersDesc =
    tenants.length > 0
      ? tenants
          .map(
            (t, idx) =>
              `${idx + 1}. ${t.fullName} — CCCD: ${t.cccdNumber || 'Chưa cập nhật'} — SĐT: ${
                t.phone || '—'
              }`
          )
          .join('\n')
      : 'Chưa cập nhật danh sách thành viên.';

  const replacements: Record<string, string> = {
    '{{NGAY_HOM_NAY}}': today,
    '{{TEN_CHU_NHA}}': settings.landlord.fullName || '........................',
    '{{NGAY_SINH_CHU_NHA}}': formatDateVN(settings.landlord.dob),
    '{{CCCD_CHU_NHA}}': settings.landlord.cccdNumber || '........................',
    '{{NGAY_CAP_CCCD_CHU_NHA}}': formatDateVN(settings.landlord.cccdIssueDate),
    '{{NOI_CAP_CCCD_CHU_NHA}}': settings.landlord.cccdIssuePlace || 'Cục CS QLHC về TTXH',
    '{{SDT_CHU_NHA}}': settings.landlord.phone || '........................',
    '{{DIA_CHI_CHU_NHA}}': settings.landlord.address || '........................',
    '{{TEN_KHACH}}': representative?.fullName || '........................',
    '{{NGAY_SINH_KHACH}}': formatDateVN(representative?.dob),
    '{{CCCD_KHACH}}': representative?.cccdNumber || '........................',
    '{{NGAY_CAP_CCCD_KHACH}}': formatDateVN(representative?.cccdIssueDate),
    '{{NOI_CAP_CCCD_KHACH}}': representative?.cccdIssuePlace || 'Cục CS QLHC về TTXH',
    '{{SDT_KHACH}}': representative?.phone || '........................',
    '{{THUONG_TRU_KHACH}}': representative?.permanentAddress || '........................',
    '{{TEN_KHU_NHA}}': property?.name || 'Nhà trọ',
    '{{DIA_CHI_NHA_TRO}}': property?.address || '........................',
    '{{MA_PHONG}}': room?.roomCode || '....',
    '{{SO_NGUOI_O}}': String(contract.numOccupants || tenants.length || 1),
    '{{GIA_THUE}}': formatCurrency(contract.monthlyRent),
    '{{TIEN_COC}}': formatCurrency(contract.depositAmount),
    '{{NGAY_DONG_TIEN}}': String(contract.paymentDay || 5),
    '{{NGAY_BAT_DAU}}': formatDateVN(contract.startDate),
    '{{NGAY_KET_THUC}}': formatDateVN(contract.endDate),
    '{{GIA_DIEN}}': electricDesc,
    '{{GIA_NUOC}}': waterDesc,
    '{{PHI_DICH_VU}}': servicesDesc,
    '{{DANH_SACH_THANH_VIEN}}': membersDesc,
    '{{DIEU_KHOAN_RIENG}}': contract.customTerms || 'Không có thỏa thuận bổ sung.',
    '{{NGAN_HANG}}': `${settings.bank.bankName} — STK: ${settings.bank.accountNo} — Chủ TK: ${settings.bank.accountName}`,
  };

  let output = template;
  for (const [key, val] of Object.entries(replacements)) {
    output = output.split(key).join(val);
  }
  return output;
}

export function buildContractWordHtml(
  contractText: string,
  landlordName: string,
  tenantName: string
): string {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const bodyHtml = contractText
    .split(/\r?\n/)
    .map((line) => {
      const t = line.trim();
      if (!t) return '<p style="margin:0 0 6pt 0;">&nbsp;</p>';
      if (/^(CỘNG HÒA|Độc lập|HỢP ĐỒNG|---+)/.test(t)) {
        return `<p style="margin:2pt 0;text-align:center;font-weight:bold;">${esc(t)}</p>`;
      }
      if (/^(ĐIỀU\s+\d+|BÊN CHO THUÊ|BÊN THUÊ)/.test(t)) {
        return `<p style="margin:8pt 0 3pt 0;font-weight:bold;">${esc(t)}</p>`;
      }
      return `<p style="margin:0 0 4pt 0;text-align:justify;">${esc(t)}</p>`;
    })
    .join('\n');

  return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8" />
<style>
  @page { size: A4; margin: 2cm 2cm 2cm 2.5cm; }
  body { font-family: "Times New Roman", serif; font-size: 13pt; line-height: 1.5; color: #000; }
  table.sig { width: 100%; border-collapse: collapse; margin-top: 28pt; }
  table.sig td { width: 50%; text-align: center; vertical-align: top; }
</style>
</head>
<body>
${bodyHtml}
<table class="sig">
  <tr>
    <td><strong>ĐẠI DIỆN BÊN CHO THUÊ (BÊN A)</strong><br/><em>(Ký và ghi rõ họ tên)</em><br/><br/><br/><br/><br/><strong>${esc(landlordName || '')}</strong></td>
    <td><strong>ĐẠI DIỆN BÊN THUÊ (BÊN B)</strong><br/><em>(Ký và ghi rõ họ tên)</em><br/><br/><br/><br/><br/><strong>${esc(tenantName || '')}</strong></td>
  </tr>
</table>
</body>
</html>`;
}

export function buildCccdFileName(
  tenantName: string,
  side: 'front' | 'back',
  existingTenants: Pick<Tenant, 'id' | 'fullName'>[] = [],
  currentTenantId?: string
): string {
  const clean =
    (tenantName || 'Khach_thue')
      .replace(/[\\/:*?"<>|]/g, '')
      .replace(/\s+/g, ' ')
      .trim() || 'Khach_thue';
  const norm = clean.toLowerCase();
  const sameName = existingTenants.filter(
    (t) =>
      (t.fullName || '')
        .replace(/[\\/:*?"<>|]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase() === norm
  );
  const hasOtherSameName = sameName.some((t) => t.id !== currentTenantId);
  let displayName = clean;
  if (hasOtherSameName) {
    const idx = sameName.findIndex((t) => t.id === currentTenantId);
    const seq = idx >= 0 ? idx + 1 : sameName.length + 1;
    displayName = `${clean} (${seq})`;
  }
  const suffix = side === 'front' ? 'CCCD mặt trước' : 'CCCD mặt sau';
  return `${displayName} - ${suffix}.jpg`;
}

export async function compressImageToDataUrl(
  file: File,
  maxWidth = 1100,
  quality = 0.72
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function buildInvoiceTextSummary(params: {
  invoice: Invoice;
  roomCode: string;
  propertyName: string;
  settings: AppSettings;
}): string {
  const { invoice, roomCode, propertyName, settings } = params;
  const [year, month] = invoice.month.split('-');
  const lines: string[] = [
    `THÔNG BÁO TIỀN PHÒNG THÁNG ${month}/${year}`,
    `${propertyName} — Phòng ${roomCode}`,
    `------------------------------`,
    `1. Tiền phòng: ${formatCurrency(invoice.roomRent)}`,
  ];

  const elecUsage = Math.max(0, invoice.electricNew - invoice.electricOld);
  if (invoice.electricMode === 'tiered') {
    lines.push(
      `2. Tiền điện (Bậc thang): ${invoice.electricOld} → ${invoice.electricNew} (${elecUsage} kWh) = ${formatCurrency(
        invoice.electricTotal
      )}`
    );
  } else {
    lines.push(
      `2. Tiền điện: ${invoice.electricOld} → ${invoice.electricNew} (${elecUsage} kWh × ${formatNumber(
        invoice.electricUnitPrice
      )}đ) = ${formatCurrency(invoice.electricTotal)}`
    );
  }

  if (invoice.waterMode === 'meter') {
    lines.push(
      `3. Tiền nước: ${invoice.waterOld} → ${invoice.waterNew} (${invoice.waterQuantity} m³ × ${formatNumber(
        invoice.waterUnitPrice
      )}đ) = ${formatCurrency(invoice.waterTotal)}`
    );
  } else if (invoice.waterMode === 'per_person') {
    lines.push(
      `3. Tiền nước (${invoice.waterQuantity} người × ${formatNumber(
        invoice.waterUnitPrice
      )}đ): ${formatCurrency(invoice.waterTotal)}`
    );
  } else {
    lines.push(`3. Tiền nước (khoán phòng): ${formatCurrency(invoice.waterTotal)}`);
  }

  if (invoice.services.length > 0) {
    lines.push(`4. Dịch vụ khác:`);
    invoice.services.forEach((s) => {
      lines.push(`   - ${s.name}: ${formatCurrency(s.amount)}`);
    });
  }

  if (invoice.extraAdjustment !== 0) {
    const label = invoice.extraAdjustment > 0 ? 'Phụ thu / Nợ cũ' : 'Giảm trừ';
    lines.push(
      `• ${label}${invoice.extraAdjustmentNote ? ` (${invoice.extraAdjustmentNote})` : ''}: ${formatCurrency(
        invoice.extraAdjustment
      )}`
    );
  }

  lines.push(`------------------------------`);
  lines.push(`TỔNG CỘNG: ${formatCurrency(invoice.totalAmount)}`);
  if (invoice.paidAmount > 0 && invoice.paidAmount < invoice.totalAmount) {
    lines.push(`Đã thanh toán: ${formatCurrency(invoice.paidAmount)}`);
    lines.push(`Còn lại: ${formatCurrency(invoice.totalAmount - invoice.paidAmount)}`);
  }
  if (settings.bank.accountNo) {
    lines.push(``);
    lines.push(`Chuyển khoản: ${settings.bank.bankName}`);
    lines.push(`STK: ${settings.bank.accountNo} (${settings.bank.accountName})`);
    lines.push(`Nội dung: ${invoice.vietqrContent}`);
  }
  return lines.join('\n');
}
