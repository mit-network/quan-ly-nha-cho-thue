import type { AppData, ElectricTier } from '../types';
import { calculateElectricCost, calculateInvoiceGrandTotal, getCurrentMonthStr } from '../utils/calculations.ts';

export const DEFAULT_EVN_TIERS: ElectricTier[] = [
  { label: 'Bậc 1 (0 – 50 kWh)', limitKwh: 50, price: 1893 },
  { label: 'Bậc 2 (51 – 100 kWh)', limitKwh: 50, price: 1956 },
  { label: 'Bậc 3 (101 – 200 kWh)', limitKwh: 100, price: 2271 },
  { label: 'Bậc 4 (201 – 300 kWh)', limitKwh: 100, price: 2860 },
  { label: 'Bậc 5 (301 – 400 kWh)', limitKwh: 100, price: 3197 },
  { label: 'Bậc 6 (Từ 401 kWh trở lên)', limitKwh: null, price: 3302 },
];

export const DEFAULT_CONTRACT_TEMPLATE = `CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM
Độc lập - Tự do - Hạnh phúc
-----------------------------------

HỢP ĐỒNG THUÊ PHÒNG TRỌ

Hôm nay, ngày {{NGAY_HOM_NAY}}, tại {{DIA_CHI_NHA_TRO}}, chúng tôi gồm có:

BÊN CHO THUÊ (BÊN A):
- Ông/Bà: {{TEN_CHU_NHA}}
- Ngày sinh: {{NGAY_SINH_CHU_NHA}}
- Số CCCD: {{CCCD_CHU_NHA}} — Cấp ngày: {{NGAY_CAP_CCCD_CHU_NHA}} tại {{NOI_CAP_CCCD_CHU_NHA}}
- Số điện thoại: {{SDT_CHU_NHA}}
- Địa chỉ: {{DIA_CHI_CHU_NHA}}

BÊN THUÊ PHÒNG (BÊN B):
- Ông/Bà: {{TEN_KHACH}}
- Ngày sinh: {{NGAY_SINH_KHACH}}
- Số CCCD: {{CCCD_KHACH}} — Cấp ngày: {{NGAY_CAP_CCCD_KHACH}} tại {{NOI_CAP_CCCD_KHACH}}
- Số điện thoại: {{SDT_KHACH}}
- Hộ khẩu thường trú: {{THUONG_TRU_KHACH}}

Hai bên cùng thỏa thuận ký kết Hợp đồng thuê phòng trọ với các điều khoản sau:

ĐIỀU 1: ĐỐI TƯỢNG VÀ THỜI HẠN THUÊ
1.1. Bên A đồng ý cho Bên B thuê Phòng {{MA_PHONG}} thuộc {{TEN_KHU_NHA}} tại địa chỉ: {{DIA_CHI_NHA_TRO}}.
1.2. Số lượng người ở tối đa theo đăng ký: {{SO_NGUOI_O}} người.
1.3. Thời hạn thuê: Từ ngày {{NGAY_BAT_DAU}} đến hết ngày {{NGAY_KET_THUC}}.

ĐIỀU 2: GIÁ THUÊ, TIỀN CỌC VÀ CHI PHÍ DỊCH VỤ
2.1. Giá thuê phòng: {{GIA_THUE}} / tháng.
2.2. Tiền đặt cọc: {{TIEN_COC}} (Bên A hoàn trả tiền cọc cho Bên B khi kết thúc đúng thời hạn hợp đồng và bàn giao nguyên trạng phòng, đã thanh toán đủ các khoản chi phí).
2.3. Chi phí điện, nước và dịch vụ hàng tháng:
- Tiền điện: {{GIA_DIEN}}
- Tiền nước: {{GIA_NUOC}}
{{PHI_DICH_VU}}
2.4. Phương thức & hạn thanh toán: Bên B thanh toán vào ngày {{NGAY_DONG_TIEN}} hàng tháng qua tiền mặt hoặc chuyển khoản: {{NGAN_HANG}}.

ĐIỀU 3: DANH SÁCH NGƯỜI CƯ TRÚ TẠI PHÒNG
{{DANH_SACH_THANH_VIEN}}

ĐIỀU 4: QUYỀN VÀ NGHĨA VỤ CÁC BÊN
4.1. Bên A bàn giao phòng sạch sẽ, đầy đủ trang thiết bị và hỗ trợ Bên B khai báo tạm trú theo quy định pháp luật.
4.2. Bên B cung cấp đầy đủ CCCD để khai báo tạm trú trong vòng 03 ngày kể từ ngày nhận phòng; giữ gìn vệ sinh chung, đảm bảo an ninh trật tự, phòng cháy chữa cháy; không tự ý đục phá sửa chữa hoặc sang nhượng phòng khi chưa được Bên A đồng ý.
4.3. Nếu muốn chấm dứt hợp đồng trước hạn hoặc gia hạn, bên có nhu cầu cần báo trước ít nhất 30 ngày.

ĐIỀU 5: THỎA THUẬN BỔ SUNG
{{DIEU_KHOAN_RIENG}}

Hợp đồng được lập thành 02 (hai) bản có giá trị pháp lý như nhau, mỗi bên giữ 01 (một) bản và có hiệu lực kể từ ngày ký.`;

function addDaysFromToday(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function createSeedData(): AppData {
  const currentMonth = getCurrentMonthStr();
  const [y, m] = currentMonth.split('-');

  // Demo tiered electric invoice calc
  const tieredCalc = calculateElectricCost({
    mode: 'tiered',
    oldIndex: 1210,
    newIndex: 1385,
    fixedPrice: 3500,
    tiers: DEFAULT_EVN_TIERS,
    vatPercent: 8,
  });

  const inv1Services = [
    { id: 'sv1', name: 'Wifi tốc độ cao', amount: 100000 },
    { id: 'sv2', name: 'Rác & Vệ sinh chung', amount: 50000 },
    { id: 'sv3', name: 'Gửi xe máy (2 chiếc)', amount: 160000 },
  ];
  const inv1Total = calculateInvoiceGrandTotal({
    roomRent: 3800000,
    electricTotal: (1540 - 1420) * 3500,
    waterTotal: 2 * 100000,
    services: inv1Services,
    extraAdjustment: 0,
  });

  const inv2Services = [
    { id: 'sv4', name: 'Wifi tốc độ cao', amount: 100000 },
    { id: 'sv5', name: 'Rác & Vệ sinh chung', amount: 50000 },
  ];
  const inv2Total = calculateInvoiceGrandTotal({
    roomRent: 4500000,
    electricTotal: tieredCalc.total,
    waterTotal: (84 - 76) * 20000,
    services: inv2Services,
    extraAdjustment: 0,
  });

  return {
    settings: {
      landlord: {
        fullName: 'Nguyễn Minh Quân',
        dob: '1986-05-14',
        cccdNumber: '079086012345',
        cccdIssueDate: '2022-08-10',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        phone: '0909 123 456',
        address: '125 Đường Nguyễn Thị Thập, P. Tân Phú, Quận 7, TP.HCM',
      },
      bank: {
        bankId: 'MB',
        bankName: 'MB Bank',
        accountNo: '0909123456',
        accountName: 'NGUYEN MINH QUAN',
        transferTemplate: 'TT {PHONG} T{THANG}/{NAM}',
      },
      electricTiers: DEFAULT_EVN_TIERS,
      electricVatPercent: 8,
      contractTemplate: DEFAULT_CONTRACT_TEMPLATE,
      contractExpiryWarningDays: 30,
      residenceExpiryWarningDays: 15,
    },
    properties: [
      {
        id: 'prop_1',
        name: 'Nhà trọ An Bình (Quận 7)',
        address: '42/8 Đường Lâm Văn Bền, P. Tân Kiểng, Quận 7, TP.HCM',
        defaultElectricMode: 'fixed',
        defaultElectricPrice: 3500,
        defaultWaterMode: 'per_person',
        defaultWaterPrice: 100000,
        defaultServices: [
          { id: 'ds1', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'ds2', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
          { id: 'ds3', name: 'Gửi xe máy', amount: 80000, unit: 'person' },
        ],
        notes: 'Khu trọ 2 tầng, khóa vân tay, có camera an ninh.',
      },
      {
        id: 'prop_2',
        name: 'CHDV Hoa Sen (Bình Thạnh)',
        address: '88 Đường D2 (Nguyễn Gia Trí), P. 25, Q. Bình Thạnh, TP.HCM',
        defaultElectricMode: 'tiered',
        defaultElectricPrice: 3500,
        defaultWaterMode: 'meter',
        defaultWaterPrice: 20000,
        defaultServices: [
          { id: 'ds4', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'ds5', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
        ],
        notes: 'Phòng có máy lạnh, tính điện bậc thang nhà nước.',
      },
    ],
    rooms: [
      {
        id: 'room_101',
        propertyId: 'prop_1',
        roomCode: 'P101',
        floor: 'Tầng 1',
        baseRent: 3800000,
        status: 'occupied',
        electricMode: 'fixed',
        electricPrice: 3500,
        waterMode: 'per_person',
        waterPrice: 100000,
        services: [
          { id: 'rs1', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'rs2', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
          { id: 'rs3', name: 'Gửi xe máy', amount: 80000, unit: 'person' },
        ],
        lastElectricIndex: 1540,
        lastWaterIndex: 0,
        notes: 'Có ban công, máy lạnh Inverter.',
      },
      {
        id: 'room_102',
        propertyId: 'prop_1',
        roomCode: 'P102',
        floor: 'Tầng 1',
        baseRent: 3500000,
        status: 'occupied',
        electricMode: 'fixed',
        electricPrice: 3500,
        waterMode: 'fixed_room',
        waterPrice: 120000,
        services: [
          { id: 'rs4', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'rs5', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
        ],
        lastElectricIndex: 980,
        lastWaterIndex: 0,
        notes: 'Nước khoán trọn gói phòng.',
      },
      {
        id: 'room_103',
        propertyId: 'prop_1',
        roomCode: 'P103',
        floor: 'Tầng 2',
        baseRent: 3400000,
        status: 'vacant',
        electricMode: 'fixed',
        electricPrice: 3500,
        waterMode: 'per_person',
        waterPrice: 100000,
        services: [
          { id: 'rs6', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'rs7', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
        ],
        lastElectricIndex: 620,
        lastWaterIndex: 0,
        notes: 'Mới sơn sửa lại, sẵn sàng đón khách.',
      },
      {
        id: 'room_201',
        propertyId: 'prop_2',
        roomCode: 'A201',
        floor: 'Tầng 2',
        baseRent: 4500000,
        status: 'occupied',
        electricMode: 'tiered',
        electricPrice: 3500,
        waterMode: 'meter',
        waterPrice: 20000,
        services: [
          { id: 'rs8', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'rs9', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
        ],
        lastElectricIndex: 1385,
        lastWaterIndex: 84,
        notes: 'Tính điện bậc thang EVN + nước theo đồng hồ m³.',
      },
      {
        id: 'room_202',
        propertyId: 'prop_2',
        roomCode: 'A202',
        floor: 'Tầng 2',
        baseRent: 4800000,
        status: 'occupied',
        electricMode: 'tiered',
        electricPrice: 3500,
        waterMode: 'meter',
        waterPrice: 20000,
        services: [
          { id: 'rs10', name: 'Wifi tốc độ cao', amount: 100000, unit: 'room' },
          { id: 'rs11', name: 'Rác & Vệ sinh chung', amount: 50000, unit: 'room' },
        ],
        lastElectricIndex: 2140,
        lastWaterIndex: 112,
        notes: 'Phòng full nội thất, có cửa sổ lớn.',
      },
    ],
    contracts: [
      {
        id: 'ct_101',
        roomId: 'room_101',
        startDate: addDaysFromToday(-180),
        endDate: addDaysFromToday(185),
        monthlyRent: 3800000,
        depositAmount: 3800000,
        depositStatus: 'paid',
        paymentDay: 5,
        numOccupants: 2,
        status: 'active',
        customTerms: 'Không nuôi thú cưng. Giờ đóng cổng chung: 23h30 (mở bằng vân tay).',
        notes: 'Khách đóng tiền đúng hạn.',
      },
      {
        id: 'ct_102',
        roomId: 'room_102',
        startDate: addDaysFromToday(-345),
        endDate: addDaysFromToday(20), // Sắp hết hạn -> cảnh báo trên Dashboard!
        monthlyRent: 3500000,
        depositAmount: 3500000,
        depositStatus: 'paid',
        paymentDay: 5,
        numOccupants: 1,
        status: 'active',
        customTerms: 'Hỗ trợ giữ nguyên giá thuê nếu gia hạn tiếp 12 tháng.',
        notes: 'Nhắc khách gia hạn hợp đồng sớm.',
      },
      {
        id: 'ct_201',
        roomId: 'room_201',
        startDate: addDaysFromToday(-90),
        endDate: addDaysFromToday(275),
        monthlyRent: 4500000,
        depositAmount: 4500000,
        depositStatus: 'paid',
        paymentDay: 5,
        numOccupants: 2,
        status: 'active',
        customTerms: 'Tính điện theo bậc thang nhà nước + 8% VAT.',
        notes: '',
      },
      {
        id: 'ct_202',
        roomId: 'room_202',
        startDate: addDaysFromToday(-15),
        endDate: addDaysFromToday(350),
        monthlyRent: 4800000,
        depositAmount: 4800000,
        depositStatus: 'paid',
        paymentDay: 10,
        numOccupants: 1,
        status: 'active',
        customTerms: '',
        notes: 'Khách mới vào, cần khai báo tạm trú.',
      },
    ],
    tenants: [
      {
        id: 'tn_1',
        contractId: 'ct_101',
        roomId: 'room_101',
        fullName: 'Trần Hoàng Nam',
        phone: '0912 345 678',
        dob: '1997-03-21',
        gender: 'Nam',
        cccdNumber: '079097004512',
        cccdIssueDate: '2021-11-15',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        permanentAddress: 'Xã Mỹ Hòa, Huyện Ba Tri, Tỉnh Bến Tre',
        licensePlate: '71B3-456.78',
        isRepresentative: true,
        cccdFrontUrl: '',
        cccdBackUrl: '',
        residenceStatus: 'registered',
        residenceStartDate: addDaysFromToday(-175),
        residenceExpiryDate: addDaysFromToday(190),
        residenceNote: 'Đã khai báo VNeID, hồ sơ đã duyệt.',
      },
      {
        id: 'tn_2',
        contractId: 'ct_101',
        roomId: 'room_101',
        fullName: 'Lê Thị Ngọc Hân',
        phone: '0918 765 432',
        dob: '1998-09-12',
        gender: 'Nữ',
        cccdNumber: '083198007891',
        cccdIssueDate: '2022-04-20',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        permanentAddress: 'Phường 5, TP. Mỹ Tho, Tỉnh Tiền Giang',
        licensePlate: '63B9-112.34',
        isRepresentative: false,
        cccdFrontUrl: '',
        cccdBackUrl: '',
        residenceStatus: 'registered',
        residenceStartDate: addDaysFromToday(-175),
        residenceExpiryDate: addDaysFromToday(10), // Sắp hết hạn tạm trú!
        residenceNote: 'Sắp hết hạn tạm trú, cần gia hạn trên VNeID.',
      },
      {
        id: 'tn_3',
        contractId: 'ct_102',
        roomId: 'room_102',
        fullName: 'Phạm Quốc Bảo',
        phone: '0938 221 909',
        dob: '1995-12-04',
        gender: 'Nam',
        cccdNumber: '052095003344',
        cccdIssueDate: '2021-07-10',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        permanentAddress: 'TP. Quy Nhơn, Tỉnh Bình Định',
        licensePlate: '77L1-889.01',
        isRepresentative: true,
        cccdFrontUrl: '',
        cccdBackUrl: '',
        residenceStatus: 'registered',
        residenceStartDate: addDaysFromToday(-340),
        residenceExpiryDate: addDaysFromToday(25),
        residenceNote: 'Đã đăng ký tại Công an P. Tân Kiểng.',
      },
      {
        id: 'tn_4',
        contractId: 'ct_201',
        roomId: 'room_201',
        fullName: 'Võ Thị Minh Thư',
        phone: '0977 889 123',
        dob: '1999-06-18',
        gender: 'Nữ',
        cccdNumber: '049199002211',
        cccdIssueDate: '2022-01-12',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        permanentAddress: 'TP. Tam Kỳ, Tỉnh Quảng Nam',
        licensePlate: '92D1-234.56',
        isRepresentative: true,
        cccdFrontUrl: '',
        cccdBackUrl: '',
        residenceStatus: 'registered',
        residenceStartDate: addDaysFromToday(-85),
        residenceExpiryDate: addDaysFromToday(280),
        residenceNote: 'Đã khai báo tạm trú online.',
      },
      {
        id: 'tn_5',
        contractId: 'ct_202',
        roomId: 'room_202',
        fullName: 'Đặng Tuấn Kiệt',
        phone: '0966 445 778',
        dob: '2000-11-02',
        gender: 'Nam',
        cccdNumber: '075200009988',
        cccdIssueDate: '2023-03-05',
        cccdIssuePlace: 'Cục CS QLHC về TTXH',
        permanentAddress: 'TP. Biên Hòa, Tỉnh Đồng Nai',
        licensePlate: '60F2-667.89',
        isRepresentative: true,
        cccdFrontUrl: '',
        cccdBackUrl: '',
        residenceStatus: 'unregistered', // Chưa khai báo -> cảnh báo!
        residenceStartDate: '',
        residenceExpiryDate: '',
        residenceNote: 'Khách mới dọn vào, cần thu ảnh CCCD và khai báo.',
      },
    ],
    invoices: [
      {
        id: 'inv_1',
        month: currentMonth,
        roomId: 'room_101',
        contractId: 'ct_101',
        roomRent: 3800000,
        electricMode: 'fixed',
        electricOld: 1420,
        electricNew: 1540,
        electricUnitPrice: 3500,
        electricBreakdown: [],
        electricTotal: 420000,
        electricManualOverride: false,
        waterMode: 'per_person',
        waterOld: 0,
        waterNew: 0,
        waterUnitPrice: 100000,
        waterQuantity: 2,
        waterTotal: 200000,
        waterManualOverride: false,
        services: inv1Services,
        extraAdjustment: 0,
        extraAdjustmentNote: '',
        totalAmount: inv1Total,
        paidAmount: 0,
        paymentStatus: 'unpaid',
        paidDate: '',
        vietqrContent: `TT P101 T${m}/${y}`,
        notes: 'Vui lòng thanh toán trước ngày 05.',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'inv_2',
        month: currentMonth,
        roomId: 'room_201',
        contractId: 'ct_201',
        roomRent: 4500000,
        electricMode: 'tiered',
        electricOld: 1210,
        electricNew: 1385,
        electricUnitPrice: 0,
        electricBreakdown: tieredCalc.breakdown,
        electricTotal: tieredCalc.total,
        electricManualOverride: false,
        waterMode: 'meter',
        waterOld: 76,
        waterNew: 84,
        waterUnitPrice: 20000,
        waterQuantity: 8,
        waterTotal: 160000,
        waterManualOverride: false,
        services: inv2Services,
        extraAdjustment: 0,
        extraAdjustmentNote: '',
        totalAmount: inv2Total,
        paidAmount: inv2Total,
        paymentStatus: 'paid',
        paidDate: addDaysFromToday(-1),
        vietqrContent: `TT A201 T${m}/${y}`,
        notes: 'Đã chuyển khoản đủ.',
        createdAt: new Date().toISOString(),
      },
    ],
  };
}
