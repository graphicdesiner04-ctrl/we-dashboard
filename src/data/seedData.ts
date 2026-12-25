// This file is public. Names, staff codes and roles only: contact details, IDs,
// network data and HR records come from the private data file (see README).
// ── WE Technical Support Dashboard — Seed Data ───────────────────────────
// SOURCE OF TRUTH: C:\Users\hp\Downloads\Technical support .xlsx
// Imported: 2026-04-15
//
// Rules:
//  • Fields blank in sheet → blank here. Do NOT auto-fill.
//  • domainName = exact casing from sheet (unique key, case-insensitive lookup)
//  • user       = domainName.trim().toLowerCase()

import type {
  Employee, Branch, BranchTechnicalProfile,
  AssignmentHistory, BranchAsset,
  AnnualLeaveRecord, PermissionRecord,
  SickLeaveRecord, InsteadOfRecord, WorkingDayOffRecord,
} from '@/types/hr'

// ── Helper ────────────────────────────────────────────────────────────────
export function getEmpName(emp: Employee): string {
  return emp.name || emp.nameEn || emp.domainName || emp.user
    || (emp.employeeCode ? `كود ${emp.employeeCode}` : 'موظف بدون اسم')
}

// ── Employees ─────────────────────────────────────────────────────────────
// 6  Seniors (Level 7) — from Senior Data sheet
// 24 Agents  (Level 8) — from Agent Data sheet
// Total: 30 employees

export const EMPLOYEES: Employee[] = [

  // ── Seniors (Level 7) ───────────────────────────────────────────────────

  {
    id: 'emp-42', user: '', domainName: '',
    name: 'محمد محمود شلقامي', nameEn: 'Mohamed Mahmoud Sholkamy',
    email: '', mobile: '', nationalId: '', employeeCode: '5214',
    level: 6, role: 'Supervisor',
  },
  {
    id: 'emp-13', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Galal Hassan Hafez',
    email: '', mobile: '', nationalId: '', employeeCode: '6813',
    level: 7, role: 'Senior',
  },
  {
    id: 'emp-14', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Hisham Sayed',
    email: '', mobile: '', nationalId: '', employeeCode: '7850',
    level: 7, role: 'Senior',
  },
  {
    id: 'emp-15', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Hassan Bahaa Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '8142',
    level: 7, role: 'Senior',
  },
  {
    id: 'emp-16', user: '', domainName: '',
    name: '', nameEn: 'Ali Mahrous Ali Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '5839',
    level: 7, role: 'Senior',
  },
  {
    id: 'emp-17', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Alaa El Dein Abdel Mawla Mahmoud',
    email: '', mobile: '', nationalId: '', employeeCode: '6882',
    level: 7, role: 'Senior',
  },

  // ── Agents (Level 8) — from Agent Data sheet ─────────────────────────────

  {
    id: 'emp-18', user: '', domainName: '',
    name: '', nameEn: 'Wael Mohamed Abd-Taleb Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '165124',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-19', user: '', domainName: '',
    name: '', nameEn: 'Assem Mohamed Gamal El-Din Mohamed Abd El-Aziz',
    email: '', mobile: '', nationalId: '', employeeCode: '7702',
    level: 8, role: 'Agent',
    // Promoted to Senior and moved to North Menia (see emp-n26). Out of the
    // South schedule from Q3 2026. This row keeps his South history.
    leftOn: '2026-06-28', leftReason: 'transferred',
  },
  {
    id: 'emp-20', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Hamdy Abdelwahab',
    email: '', mobile: '', nationalId: '', employeeCode: '7703',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-21', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Rabeaa Abd-El Aziz Hussien',
    email: '', mobile: '', nationalId: '', employeeCode: '236311',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-22', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Gabir Amin',
    email: '', mobile: '', nationalId: '', employeeCode: '121369',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-23', user: '', domainName: '',
    name: '', nameEn: 'Fady Atta Kamal Tawfik',
    email: '', mobile: '', nationalId: '', employeeCode: '8474',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-24', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Gamal Heshmat Abd-El Aleem',
    email: '', mobile: '', nationalId: '', employeeCode: '216859',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-25', user: '', domainName: '',
    name: '', nameEn: 'Abdelrahman Mohamed Ibrahem Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '277026',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-26', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Salah Mohamed Aly',
    email: '', mobile: '', nationalId: '', employeeCode: '214059',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-27', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Mahmoud Ahmed Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '165419',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-28', user: '', domainName: '',
    name: '', nameEn: 'Waleed Ahmed Shehata Ahmed',
    email: '', mobile: '', nationalId: '', employeeCode: '8256',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-29', user: '', domainName: '',
    name: '', nameEn: 'Mostafa Abdelkafy Tony Ali',
    email: '', mobile: '', nationalId: '', employeeCode: '217432',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-12', user: '', domainName: '',
    name: 'روماني عيسى', nameEn: 'Romany Eissa Fawzy Shafik',
    email: '', mobile: '', nationalId: '', employeeCode: '8287',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-30', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Zarief Mohamed Abd-El Hafez',
    email: '', mobile: '', nationalId: '', employeeCode: '9070',
    level: 8, role: 'Agent',
    // Marked "Resigned" in the Q4 2026 schedule from this day.
    leftOn: '2026-11-16', leftReason: 'resigned',
  },
  {
    id: 'emp-31', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Mohamed Hassan Ismael',
    email: '', mobile: '', nationalId: '', employeeCode: '9071',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-32', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Ahmed Sayed',
    email: '', mobile: '', nationalId: '', employeeCode: '9072',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-33', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Mohamed Ismail Arafat',
    email: '', mobile: '', nationalId: '', employeeCode: '239015',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-34', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Yosry Hani',
    email: '', mobile: '', nationalId: '', employeeCode: '7849',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-36', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Abd-El Azem Mohamed Tolba',
    email: '', mobile: '', nationalId: '', employeeCode: '8141',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-37', user: '', domainName: '',
    name: '', nameEn: 'Hany Mohsen Ahmed Fakhry',
    email: '', mobile: '', nationalId: '', employeeCode: '331230',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-38', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Rawy Nassar Maged',
    email: '', mobile: '', nationalId: '', employeeCode: '251614',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-39', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Ahmed Hassan Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '355561',
    level: 8, role: 'Agent',
  },
  {
    id: 'emp-41', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Nasser Mohamed Shehata',
    email: '', mobile: '', nationalId: '', employeeCode: '295879',
    level: 8, role: 'Agent', joinedOn: '2026-03-10',
  },
  // ── Joined South Menia in Q3 2026 — SOURCE: Schedule q3.htm / q4.htm ─────
  // Only name + code are in the schedule; other fields left blank on purpose.
  {
    id: 'emp-43', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Mohamed Mahmoud Ahmed',
    email: '', mobile: '', nationalId: '', employeeCode: '231407',
    level: 8, role: 'Agent', joinedOn: '2026-06-28',
  },
  {
    id: 'emp-44', user: '', domainName: '',
    name: '', nameEn: 'Abd-El Rahman Khalid Farouk Hussien',
    email: '', mobile: '', nationalId: '', employeeCode: '300677',
    level: 8, role: 'Agent', joinedOn: '2026-06-28',
  },
]

// ── North Menia Employees ─────────────────────────────────────────────────
// SOURCE: North Menia OU Data.xlsx
// 20 Agents (Level 8) + 5 Seniors (Level 7)

export const NORTH_EMPLOYEES: Employee[] = [

  // ── Agents (Level 8) — SOURCE: North Menia OU Data.xlsx ──────────────────

  {
    id: 'emp-n01', user: '', domainName: '',
    name: '', nameEn: 'Ewies Khalaf Ewies El-Demerdash',
    email: '', mobile: '', nationalId: '', employeeCode: '207987',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n02', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Gamal Abd ElKareem Abd ElMawgood',
    email: '', mobile: '', nationalId: '', employeeCode: '9078',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n03', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Mohamed Aly Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '134066',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n04', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Mahmoud Mohamed Kamal',
    email: '', mobile: '', nationalId: '', employeeCode: '225088',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n05', user: '', domainName: '',
    name: '', nameEn: 'Ahmed Hassan Mohamed Radwan',
    email: '', mobile: '', nationalId: '', employeeCode: '168437',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n06', user: '', domainName: '',
    name: '', nameEn: 'Ali Adel Mohamed Ahmed',
    email: '', mobile: '', nationalId: '', employeeCode: '196832',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n07', user: '', domainName: '',
    name: '', nameEn: 'Yassin Mahmoud Ahmed Abd-El Wahab',
    email: '', mobile: '', nationalId: '', employeeCode: '211241',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n08', user: '', domainName: '',
    name: '', nameEn: 'Hany Mohamed Abd-Allah Abd-El Aleem',
    email: '', mobile: '', nationalId: '', employeeCode: '210938',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n09', user: '', domainName: '',
    name: '', nameEn: 'Wagdy Atef Zaky Yassin',
    email: '', mobile: '', nationalId: '', employeeCode: '213083',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n10', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Hasaneen Hussien Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '117384',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n11', user: '', domainName: '',
    name: '', nameEn: 'Mostafa Mohamed Mohamed Khalaf',
    email: '', mobile: '', nationalId: '', employeeCode: '7804',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n12', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Ahmed Saadawy Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '7969',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n13', user: '', domainName: '',
    name: '', nameEn: 'Hossam Ahmed Arafa Mahmoud',
    email: '', mobile: '', nationalId: '', employeeCode: '146353',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n14', user: '', domainName: '',
    name: '', nameEn: 'Kirolos Eshak Ibrahim Saad',
    email: '', mobile: '', nationalId: '', employeeCode: '332427',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n15', user: '', domainName: '',
    name: '', nameEn: 'Hossam Hassan Ragb Abd El-Hakim',
    email: '', mobile: '', nationalId: '', employeeCode: '158765',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n16', user: '', domainName: '',
    name: '', nameEn: 'Amer Ahmed Aly Ahmed',
    email: '', mobile: '', nationalId: '', employeeCode: '212566',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n17', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Ali Mohamed Ali',
    email: '', mobile: '', nationalId: '', employeeCode: '245435',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n18', user: '', domainName: '',
    name: '', nameEn: 'Abd-El Rahman Mamdouh Mohamed',
    email: '', mobile: '', nationalId: '', employeeCode: '358490',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n19', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Saadeldeen Ramadan',
    email: '', mobile: '', nationalId: '', employeeCode: '8204',
    level: 8, role: 'Agent', region: 'north',
  },
  {
    id: 'emp-n20', user: '', domainName: '',
    name: '', nameEn: 'Ebram Girgis Fawzy Mgaly',
    email: '', mobile: '', nationalId: '', employeeCode: '193291',
    level: 8, role: 'Agent', region: 'north',
  },

  // ── Seniors (Level 7) ───────────────────────────────────────────────────

  {
    id: 'emp-n21', user: '', domainName: '',
    name: '', nameEn: 'Anas Wael',
    email: '', mobile: '', nationalId: '', employeeCode: '6383',
    level: 7, role: 'Senior', region: 'north',
  },
  {
    id: 'emp-n22', user: '', domainName: '',
    name: '', nameEn: 'Mahmoud Nour-Eldeen',
    email: '', mobile: '', nationalId: '', employeeCode: '8203',
    level: 7, role: 'Senior', region: 'north',
  },
  {
    id: 'emp-n23', user: '', domainName: '',
    name: '', nameEn: 'Amr Salah',
    email: '', mobile: '', nationalId: '', employeeCode: '5843',
    level: 7, role: 'Senior', region: 'north',
  },
  {
    id: 'emp-n24', user: '', domainName: '',
    name: '', nameEn: 'Mohamed Shalkamy',
    email: '', mobile: '', nationalId: '', employeeCode: '6502',
    level: 7, role: 'Senior', region: 'north',
  },
  {
    id: 'emp-n25', user: '', domainName: '',
    name: '', nameEn: 'Bishoy Megeed',
    email: '', mobile: '', nationalId: '', employeeCode: '6497',
    level: 7, role: 'Senior', region: 'north',
  },
  {
    // Moved from South Menia: same person and details as emp-19.
    ...EMPLOYEES.find(e => e.id === 'emp-19')!,
    id: 'emp-n26', level: 7, role: 'Senior', region: 'north',
    joinedOn: '2026-06-28', leftOn: undefined, leftReason: undefined,
  },
]

// ── Branches ──────────────────────────────────────────────────────────────
// SOURCE: Branches Data sheet — OU codes, Arabic/English names, extensions

export const BRANCHES: Branch[] = [
  {
    id: 'br-01', ou: '',
    storeName: 'Mallawy', storeNameAr: 'ملوى',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-02', ou: '',
    storeName: 'Der Mawas', storeNameAr: 'دير مواس',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-03', ou: '',
    storeName: 'Dalga', storeNameAr: 'دلجا',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-04', ou: '',
    storeName: 'Abo Kurkas', storeNameAr: 'ابوقرقاص',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-05', ou: '',
    storeName: 'Minya', storeNameAr: 'المنيا',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-06', ou: '',
    storeName: 'New Minya', storeNameAr: 'المنيا الجديدة',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-07', ou: '',
    storeName: 'Bani Ahmed', storeNameAr: 'بني أحمد',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
  {
    id: 'br-08', ou: '',
    storeName: 'Saft El-Khammar', storeNameAr: 'صفط الخمار',
    ext1: '', ext2: '', ext3: '',
    extSenior: '',
    test1: '', test2: '',
  },
]

// ── North Menia Branches ──────────────────────────────────────────────────
// SOURCE: North Menia OU Data.xlsx — 6 branches

export const NORTH_BRANCHES: Branch[] = [
  {
    id: 'br-n01', ou: '',
    storeName: 'Samalout', storeNameAr: 'سمالوط',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
  {
    id: 'br-n02', ou: '',
    storeName: 'Bani Mazar', storeNameAr: 'بني مزار',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
  {
    id: 'br-n03', ou: '',
    storeName: 'Maghagha', storeNameAr: 'مغاغة',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
  {
    id: 'br-n04', ou: '',
    storeName: 'Menia El Mohafza', storeNameAr: 'المنيا المحافظة',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
  {
    id: 'br-n05', ou: '',
    storeName: 'El Edwa', storeNameAr: 'العدوة',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
  {
    id: 'br-n06', ou: '',
    storeName: 'Mattay', storeNameAr: 'مطاي',
    ext1: '', ext2: '', ext3: '', extSenior: '', test1: '', test2: '',
    region: 'north',
  },
]


// ── Private data ──────────────────────────────────────────────────────────
// Loaded from the private data file into the browser, never kept here.
import type { EvaluationRecord } from '@/hooks/useEvaluation'

export const BRANCH_TECHNICAL: BranchTechnicalProfile[] = []
export const BRANCH_ASSETS: BranchAsset[] = []
export const ASSIGNMENT_HISTORY: AssignmentHistory[] = []
export const ANNUAL_LEAVE_INITIAL: AnnualLeaveRecord[] = []
export const PERMISSION_INITIAL: PermissionRecord[] = []
export const SICK_LEAVE_INITIAL: SickLeaveRecord[] = []
export const INSTEAD_OF_INITIAL: InsteadOfRecord[] = []
export const WORKING_DAY_OFF_INITIAL: WorkingDayOffRecord[] = []
export const EVAL_SEED_RECORDS: EvaluationRecord[] = []
