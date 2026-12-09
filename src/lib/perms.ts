/** สิทธิ์เมนู/ฟีเจอร์ที่ผู้ดูแลระบบตั้งได้ (ตาราง role_permissions) */
export type PermRole = 'organizer' | 'staff' | 'player';
export const PERM_ROLES: { id: PermRole; label: string }[] = [
  { id: 'organizer', label: 'ผู้จัด' },
  { id: 'staff', label: 'staff' },
  { id: 'player', label: 'นักกีฬา/ผู้ชม' },
];

export interface FeatureDef { key: string; label: string; hint: string; group: string }
/** ฟีเจอร์ที่บังคับที่ฐานข้อมูล (ผู้จัด/staff เท่านั้น) — key ต้องตรงกับ has_perm() ใน SQL */
export const FEATURES: FeatureDef[] = [
  { key: 'reg_manage', label: 'จัดการใบสมัคร', hint: 'เปลี่ยนสถานะ/ชำระเงิน แก้ไขข้อมูลใบสมัคร เพิ่มนักกีฬาเอง', group: 'นักกีฬา' },
  { key: 'reg_delete', label: 'ลบใบสมัคร', hint: 'ลบใบสมัครนักกีฬา', group: 'นักกีฬา' },
  { key: 'payment', label: 'บันทึกการเงิน', hint: 'บันทึก/แก้ไขรายการรับเงิน', group: 'นักกีฬา' },
  { key: 'cat_manage', label: 'เพิ่ม/ลบ/แก้รุ่น', hint: 'สร้างและลบรุ่น แก้ค่าสมัคร จำนวนรับ เงินรางวัล', group: 'รุ่น' },
  { key: 'cat_rules', label: 'ตั้งกติกาแต่ละรุ่น', hint: 'จำนวนเซต คะแนน รูปแบบสายของรุ่น', group: 'รุ่น' },
  { key: 'tour_edit', label: 'แก้ข้อมูลรายการ', hint: 'ชื่อ วันที่ สถานที่ สถานะ เปิด-ปิดรับสมัคร', group: 'รายการ' },
  { key: 'tour_delete', label: 'ลบรายการ', hint: 'ลบรายการแข่งขันทั้งรายการ', group: 'รายการ' },
  { key: 'poster', label: 'โปสเตอร์', hint: 'อัปโหลด/ลบโปสเตอร์รายการ', group: 'รายการ' },
  { key: 'sponsor', label: 'สปอนเซอร์', hint: 'เพิ่ม/แก้/ลบสปอนเซอร์', group: 'รายการ' },
  { key: 'model', label: 'โมเดลนักกีฬา', hint: 'เพิ่ม/แก้/ลบโมเดลนักกีฬา', group: 'รายการ' },
  { key: 'bracket', label: 'สร้าง/ล้างสายและตาราง', hint: 'จับสาย สร้างแมตช์ ล้างสายน็อคเอาท์ ตั้งแผนล่วงหน้า', group: 'แข่งขัน' },
  { key: 'score', label: 'บันทึกคะแนน', hint: 'กรอก/แก้คะแนนและผลแมตช์', group: 'แข่งขัน' },
  { key: 'court', label: 'จัดการสนาม', hint: 'เรียกแมตช์ลงสนาม งดใช้สนาม เพิ่ม-ลบสนาม', group: 'แข่งขัน' },
  { key: 'rules_manage', label: 'กติกา & กรรมการ', hint: 'แก้กติการายการ และรายชื่อกรรมการ', group: 'แข่งขัน' },
  { key: 'staff_add', label: 'เพิ่ม staff', hint: 'เพิ่มทีมงานเข้ารายการ', group: 'ทีมงาน' },
  { key: 'staff_remove', label: 'ลบ staff', hint: 'ลบทีมงานออกจากรายการ', group: 'ทีมงาน' },
];

/** ค่าเริ่มต้นของฟีเจอร์ (ตรงกับ seed ใน SQL) */
export const featureDefault = (key: string, role: PermRole): boolean => {
  if (role === 'player') return false;
  if (role === 'staff' && (key === 'tour_delete' || key === 'staff_remove')) return false;
  return true;
};
