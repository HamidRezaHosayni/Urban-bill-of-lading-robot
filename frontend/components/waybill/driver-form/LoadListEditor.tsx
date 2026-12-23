'use client';

import type { FormikProps } from 'formik';
import { Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import type { DriverFormValues } from '../types';
import { emptyLoadItem } from './driverFormSchema';
import FormField from './FormField';
import ProductAutocomplete from './ProductAutocomplete';
import PackTypeSelect from './PackTypeSelect';

export default function LoadListEditor({ formik }: { formik: FormikProps<DriverFormValues> }) {
  const items = formik.values.loadList;

  const addItem = () => formik.setFieldValue('loadList', [...items, emptyLoadItem(items.length + 1)]);

  const removeItem = (index: number) => {
    if (items.length === 1) {
      toast.warning('حداقل یک کالا باید باقی بماند.');
      return;
    }
    formik.setFieldValue('loadList', items.filter((_, i) => i !== index));
  };

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          onClick={addItem}
          className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-blue-500/10 px-3 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-500/20 dark:text-blue-400"
        >
          <Plus className="h-3.5 w-3.5" />
          افزودن کالا
        </button>
      </div>

      <div className="space-y-3">
        {items.map((item, index) => {
          const loadListError = formik.errors.loadList?.[index];
          const packTypeIdError =
            formik.touched.loadList?.[index]?.PackTypeId &&
            typeof loadListError !== 'string'
              ? loadListError?.PackTypeId
              : undefined;

          return (
            <div
              key={index}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-white/5 dark:bg-slate-950/50"
            >
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                  کالای {index + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeItem(index)}
                  aria-label={`حذف کالای ${index + 1}`}
                  className="cursor-pointer rounded p-1 text-rose-600 transition-colors hover:bg-rose-50 dark:hover:bg-rose-500/10"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                <ProductAutocomplete
                  label="نام محصول"
                  value={item.Name || ''}
                  productId={item.ProductId || ''}
                  onChange={(data) => {
                    formik.setFieldValue(`loadList.${index}.Name`, data.name);
                    formik.setFieldValue(`loadList.${index}.ProductId`, data.productId);
                    formik.setFieldTouched(`loadList.${index}.Name`, true, false);
                    formik.setFieldTouched(`loadList.${index}.ProductId`, true, false);
                  }}
                  placeholder="مثلاً: سبد نان"
                />

                <PackTypeSelect
                  label="نوع بسته‌بندی"
                  value={item.PackTypeId || ''}
                  onChange={(packTypeId, packTypeName) => {
                    formik.setFieldValue(`loadList.${index}.PackTypeId`, packTypeId);
                    formik.setFieldValue(`loadList.${index}.PackTypeName`, packTypeName);
                    formik.setFieldTouched(`loadList.${index}.PackTypeId`, true, false);
                  }}
                  error={packTypeIdError as string | undefined}
                />

                <FormField
                  formik={formik}
                  name={`loadList.${index}.Wheight`}
                  label="وزن (kg)"
                  format="digits"
                  placeholder="10"
                />

                <FormField
                  formik={formik}
                  name={`loadList.${index}.BoxNum`}
                  label="تعداد جعبه"
                  format="digits"
                  placeholder="1"
                />

                <FormField
                  formik={formik}
                  name={`loadList.${index}.Description`}
                  label="توضیحات"
                  placeholder="اختیاری"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}