export interface Labour {
  id: number;
  labour_number: string;
  full_name: string;
  nic_number: string;
  status: 'ACTIVE' | 'INACTIVE';
  created_at: string;
  updated_at: string;
}

export interface JobCode {
  id: number;
  code: string;
  description: string;
  repeat_days?: number;
}

export interface Deduction {
  id?: number;
  work_entry_id?: number;
  deduction_type: string;
  kg_amount: number;
  notes?: string;
}

export interface WorkEntry {
  id: number;
  labour_id: number;
  labour_name: string;
  labour_number: string;
  date: string;
  kg_amount: string | number;
  work_type: 'CASH_WORK' | 'CHECKROLL' | 'UNREGISTERED';
  field_name: string;
  job_code_id?: number | null;
  job_code?: string | null;
  job_description?: string | null;
  collection_time: string;
  field_weight?: number | null;
  factory_weight?: number | null;
  total_deductions?: number;
  deductions?: Deduction[];
}

export interface SundryWork {
  id: number;
  labour_id: number;
  labour_name: string;
  labour_number: string;
  date: string;
  daily_wages: string | number;
  total_salary: string | number;
  deduction: string | number;
  deduct_reason?: string | null;
  job_code_id: number;
  job_code: string;
  job_description: string;
  field_name: string;
}

export interface Salary {
  id: number;
  labour_id: number;
  full_name: string;
  labour_number: string;
  month: number;
  year: number;
  checkroll_kg: string | number;
  cash_work_kg: string | number;
  other_amount: string | number;
  gross_salary: string | number;
  etf_amount: string | number;
  epf_amount: string | number;
  net_salary: string | number;
}

export interface VarianceRecord {
  date: string;
  field_name: string;
  checkroll_weight: string | number;
  field_weight: string | number;
  variance: string | number;
}

export interface AnalyticsData {
  labours: {
    active: number;
    inactive: number;
  };
  todayTotalKg: number;
  typeDistribution: Array<{
    work_type: string;
    total_kg: string | number;
  }>;
  dailyTrend: Array<{
    date: string;
    total_kg: string | number;
  }>;
  sundryJobs: Array<{
    code: string;
    description: string;
    count: number;
    total_wages: string | number;
  }>;
  varianceReport: VarianceRecord[];
}
