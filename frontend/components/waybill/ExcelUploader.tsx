'use client';

import React, { useRef, useState } from 'react';
import {
  AlertCircle, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload, X,
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { toast } from 'sonner';
import { api } from '@/services/api';

interface BatchResult {
  total: number;
  success: number;
  failed: number;
  errors: { row: number; nationalCode: string; error: string }[];
}

const HEADERS = [
  'nationalCode', 'password',
  'driverFirstName', 'driverLastName', 'driverMobile', 'driverNationalCode',
  'senderFirstName', 'senderLastName', 'senderMobile', 'senderNationalCode', 'senderTelNumber', 'senderPostalCode',
  'receiverFirstName', 'receiverLastName', 'receiverMobile', 'receiverNationalCode', 'receiverTelNumber', 'receiverPostalCode',
  'sourceAddress', 'sourceCityName', 'sourceCityId', 'sourcePostalCode', 'sourceCoordinates',
  'destinationAddress', 'destinationCityName', 'destinationCityId', 'destinationPostalCode', 'destinationCoordinates',
  't1', 't2', 't3', 't4', 'truckId',
  'rent', 'preRent', 'postRent', 'value',
  'loadList',
];

const SAMPLE_ROW = [
  '0533160111', 'Ss_871140611',
  'حمیدرضا', 'حسینی', '09120000000', '0533160111',
  'علی', 'محمدی', '09120000000', '0533160111', '02100000000', '1234567890',
  'رضا', 'احمدی', '09120000000', '0533160111', '02100000000', '1234567890',
  'تهران، محله ونک، عطار', 'تهران', 1, '1234567890',
  '[{"lat":35.764663,"lng":51.4058606}]',
  'تهران، دکتر آیت، سرسبز', 'تهران', 14, '1234567890',
  '[{"lat":35.7355651,"lng":51.4949798}]',
  '16', '32', '21', '297', 16,
  '5000000', '0', '5000000', '100000000',
  '[{"ID":"1","ProductId":"987","Wheight":"10","PackTypeId":"10","Description":"توضیحات","BoxNum":"1","Name":"نام کالا"}]',
];

export default function ExcelUploader({ onImported }: { onImported?: () => void }) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<BatchResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleExport = async () => {
    try {
      toast.info('در حال آماده‌سازی فایل export...');
      
      const res = await api.get('/driver/export', {
        responseType: 'blob',
      });

      // ساخت blob URL
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      
      // نام فایل از header
      const contentDisposition = res.headers['content-disposition'];
      const filenameMatch = contentDisposition?.match(/filename="?(.+)"?/);
      const filename = filenameMatch ? filenameMatch[1] : `drivers-backup-${new Date().toISOString().split('T')[0]}.xlsx`;
      
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success('فایل backup با موفقیت دانلود شد.');
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'خطا در دانلود فایل backup.');
    }
  };

  const downloadSample = () => {
    const ws = XLSX.utils.aoa_to_sheet([HEADERS, SAMPLE_ROW]);
    ws['!cols'] = HEADERS.map(() => ({ wch: 20 }));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'رانندگان');
    XLSX.writeFile(wb, 'sample-drivers.xlsx');
    toast.success('فایل نمونه اکسل دانلود شد.');
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/\.(xlsx|xls)$/i.test(file.name)) {
      toast.error('فقط فایل‌های اکسل (xlsx, xls) مجاز هستند.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('حجم فایل نباید بیشتر از ۵ مگابایت باشد.');
      return;
    }
    setSelectedFile(file);
    setResult(null);
  };

  const clearFile = () => {
    setSelectedFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.warning('لطفاً ابتدا یک فایل اکسل انتخاب کنید.');
      return;
    }
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      const res = await api.post('/driver/batch-import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(res.data.results);
      toast.success(res.data.message);
      clearFile();
      onImported?.();
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'خطا در ارسال فایل.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-blue-200 border-b-4 border-b-blue-200 bg-gradient-to-br from-blue-50 to-indigo-50 p-4 dark:border-blue-500/20 dark:border-b-blue-950 dark:from-blue-950/40 dark:to-indigo-950/40">
      <div className="mb-3 flex items-center gap-2">
        <FileSpreadsheet className="h-5 w-5 text-blue-600 dark:text-blue-400" />
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">ثبت گروهی رانندگان از طریق فایل اکسل</h3>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="button" onClick={downloadSample}
          className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 transition-colors hover:bg-emerald-500/20 dark:border-emerald-500/30 dark:text-emerald-300">
          <Download className="h-4 w-4" />
          دانلود فایل نمونه
        </button>

        <button type="button" onClick={handleExport}
          className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-purple-200 bg-purple-500/10 px-4 py-2.5 text-xs font-medium text-purple-700 transition-colors hover:bg-purple-500/20 dark:border-purple-500/30 dark:text-purple-300">
          <Download className="h-4 w-4" />
          دانلود backup رانندگان
        </button>

        <div className="flex flex-1 items-center gap-2">
          <input ref={fileInputRef} type="file" accept=".xlsx,.xls" onChange={handleFileSelect} className="hidden" id="excel-upload" />
          <label htmlFor="excel-upload"
            className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700">
            <Upload className="h-4 w-4" />
            <span className="truncate">{selectedFile ? selectedFile.name : 'انتخاب فایل اکسل'}</span>
          </label>
          {selectedFile && (
            <button type="button" onClick={clearFile} title="حذف فایل"
              className="cursor-pointer rounded-lg p-2 text-rose-600 transition-colors hover:bg-rose-50 dark:hover:bg-rose-500/10">
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <button type="button" onClick={handleUpload} disabled={!selectedFile || uploading}
          className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border-t border-blue-300/60 border-b-4 border-b-blue-800 bg-gradient-to-b from-blue-500 to-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-[0_6px_14px_-4px_rgba(37,99,235,0.5)] transition-all hover:-translate-y-0.5 active:translate-y-0.5 active:border-b-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-b-blue-950">
          {uploading ? (<><Loader2 className="h-4 w-4 animate-spin" />در حال پردازش...</>) : (<><Upload className="h-4 w-4" />ثبت گروهی</>)}
        </button>
      </div>

      {result && (
        <div className="mt-4 space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-white/10 dark:bg-slate-900/80">
          <div className="flex items-center justify-between">
            <h4 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              نتیجه ثبت گروهی
            </h4>
            <button type="button" onClick={() => setResult(null)} className="cursor-pointer text-slate-400 hover:text-slate-600 dark:hover:text-slate-200">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-lg bg-slate-50 p-3 text-center dark:bg-slate-800/50">
              <div className="text-lg font-bold tabular-nums text-slate-900 dark:text-white">{result.total}</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">کل ردیف‌ها</div>
            </div>
            <div className="rounded-lg bg-emerald-50 p-3 text-center dark:bg-emerald-950/30">
              <div className="text-lg font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{result.success}</div>
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">موفق</div>
            </div>
            <div className="rounded-lg bg-rose-50 p-3 text-center dark:bg-rose-950/30">
              <div className="text-lg font-bold tabular-nums text-rose-600 dark:text-rose-400">{result.failed}</div>
              <div className="text-[11px] text-rose-600 dark:text-rose-400">ناموفق</div>
            </div>
          </div>

          {result.errors.length > 0 && (
            <div className="drv-scroll max-h-40 space-y-1.5 overflow-y-auto">
              {result.errors.map((err, i) => (
                <div key={i} className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs dark:border-rose-500/30 dark:bg-rose-950/30">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-rose-700 dark:text-rose-300">ردیف {err.row}</span>
                    <span dir="ltr" className="font-mono text-[10px] text-slate-500 dark:text-slate-400">{err.nationalCode}</span>
                  </div>
                  <p className="mt-1 text-rose-600 dark:text-rose-400">{err.error}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="mt-3 flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 p-2.5 dark:border-blue-500/30 dark:bg-blue-950/30">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
        <p className="text-[11px] leading-5 text-blue-800 dark:text-blue-200">
          ابتدا فایل نمونه را دانلود کنید؛ ستون‌های <span className="font-mono">sourceCoordinates</span> و{' '}
          <span className="font-mono">destinationCoordinates</span> باید آرایه JSON نقاط باشند و ستون{' '}
          <span className="font-mono">loadList</span> نیز JSON لیست کالاها. خطای هر ردیف مانع ثبت سایر ردیف‌ها نمی‌شود.
        </p>
      </div>
    </div>
  );
}