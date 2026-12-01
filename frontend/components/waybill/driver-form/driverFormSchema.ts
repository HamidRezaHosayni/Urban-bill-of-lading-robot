import * as Yup from 'yup';
import type { Driver, DriverFormValues, LoadItem } from '../types';
import { onlyDigits } from '../utils';

export type DriverFormMode = 'create' | 'edit' | 'submit';

export const emptyLoadItem = (id: string | number = '1'): LoadItem => ({
  ID: String(id), ProductId: '', Wheight: '', PackTypeId: '', Description: '', BoxNum: '1', Name: '',
});

export const createEmptyDriverValues = (): DriverFormValues => ({
  nationalCode: '', password: '',
  driverFirstName: '', driverLastName: '', driverMobile: '', driverNationalCode: '',
  senderFirstName: '', senderLastName: '', senderMobile: '',
  senderNationalCode: '', senderTelNumber: '', senderPostalCode: '',
  receiverFirstName: '', receiverLastName: '', receiverMobile: '',
  receiverNationalCode: '', receiverTelNumber: '', receiverPostalCode: '',
  source: { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] },
  destination: { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] },
  t1: '', t2: '', t3: '', t4: '', truckId: 0,
  rent: '', preRent: '0', postRent: '', value: '',
  loadList: [emptyLoadItem(1)],
  SendSMS: true, IsCompanySender: false, IsCompanyReceiver: false,
});

const emptyLocation = { address: '', cityName: '', cityId: 0, postalCode: '', coordinates: [] };

export const driverToFormValues = (driver: Driver): DriverFormValues => {
  const b: any = driver.barnameData ?? {};
  return {
    ...createEmptyDriverValues(),
    ...b,
    nationalCode: driver.nationalCode ?? '',
    password: '',
    source: { ...emptyLocation, ...(b.source ?? {}) },
    destination: { ...emptyLocation, ...(b.destination ?? {}) },
    loadList: Array.isArray(b.loadList) && b.loadList.length ? b.loadList : [emptyLoadItem(1)],
    preRent: b.preRent ?? '0',
    truckId: b.truckId ?? 0,
  };
};

const digitsLen = (len: number, message: string) =>
  Yup.string().matches(new RegExp(`^\\d{${len}}$`), message).required('الزامی است');

const mobileRule = Yup.string().matches(/^09\d{9}$/, 'شماره همراه نامعتبر است').required('الزامی است');

const locationRule = Yup.object({
  address: Yup.string().trim().min(5, 'آدرس را کامل وارد کنید').required('الزامی است'),
  cityName: Yup.string().trim().required('الزامی است'),
  cityId: Yup.number().typeError('شناسه شهر باید عدد باشد').integer('نامعتبر').positive('نامعتبر').required('الزامی است'),
  postalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'),
  coordinates: Yup.array()
    .of(Yup.object({ lat: Yup.number().required(), lng: Yup.number().required() }))
    .min(1, 'حداقل یک نقطه روی نقشه انتخاب کنید').required('مختصات الزامی است'),
});

export const buildDriverSchema = (mode: DriverFormMode) =>
  Yup.object({
    nationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'),
    password:
      mode === 'create'
        ? Yup.string().min(6, 'حداقل ۶ کاراکتر').required('الزامی است')
        : Yup.string().test('optional-length', 'حداقل ۶ کاراکتر', (v) => !v || v.length >= 6),

    driverFirstName: Yup.string().trim().min(2, 'حداقل ۲ حرف').required('الزامی است'),
    driverLastName: Yup.string().trim().min(2, 'حداقل ۲ حرف').required('الزامی است'),
    driverMobile: mobileRule,
    driverNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'),

    senderFirstName: Yup.string().trim().required('الزامی است'),
    senderLastName: Yup.string().trim().required('الزامی است'),
    senderMobile: mobileRule,
    senderNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'),
    senderTelNumber: Yup.string().trim().required('الزامی است'),
    senderPostalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'),

    receiverFirstName: Yup.string().trim().required('الزامی است'),
    receiverLastName: Yup.string().trim().required('الزامی است'),
    receiverMobile: mobileRule,
    receiverNationalCode: digitsLen(10, 'کد ملی باید ۱۰ رقم باشد'),
    receiverTelNumber: Yup.string().trim().required('الزامی است'),
    receiverPostalCode: digitsLen(10, 'کد پستی باید ۱۰ رقم باشد'),

    source: locationRule,
    destination: locationRule,

    t1: Yup.string().trim().required('الزامی است'),
    t2: Yup.string().trim().required('الزامی است'),
    t3: Yup.string().trim().required('الزامی است'),
    t4: Yup.string().trim().required('الزامی است'),
    truckId: Yup.number().typeError('عدد وارد کنید').positive('نامعتبر').required('الزامی است'),

    rent: Yup.string().matches(/^\d+$/, 'فقط عدد').required('الزامی است'),
    preRent: Yup.string().matches(/^\d*$/, 'فقط عدد'),
    postRent: Yup.string().matches(/^\d+$/, 'فقط عدد').required('الزامی است'),
    value: Yup.string().matches(/^\d+$/, 'فقط عدد').required('الزامی است'),

    loadList: Yup.array().of(
      Yup.object({
        ID: Yup.string(),
        ProductId: Yup.string().trim().required('الزامی است'),
        Wheight: Yup.string().trim().required('الزامی است'),
        PackTypeId: Yup.string().trim().required('الزامی است'),
        Description: Yup.string(),
        BoxNum: Yup.string(),
        Name: Yup.string().trim().required('الزامی است'),
      })
    ).min(1, 'حداقل یک کالا').required('الزامی است'),
  });

const cleanLocation = (loc: DriverFormValues['source']) => ({
  address: loc.address.trim(),
  cityName: loc.cityName.trim(),
  cityId: Number(loc.cityId) || 0,
  postalCode: onlyDigits(loc.postalCode),
  coordinates: (loc.coordinates ?? []).map((c) => ({ lat: Number(c.lat), lng: Number(c.lng) })),
});

export const toDriverPayload = (values: DriverFormValues, mode: DriverFormMode) => {
  const payload: Record<string, any> = {
    nationalCode: onlyDigits(values.nationalCode),
    barnameData: {
      driverFirstName: values.driverFirstName.trim(),
      driverLastName: values.driverLastName.trim(),
      driverMobile: onlyDigits(values.driverMobile),
      driverNationalCode: onlyDigits(values.driverNationalCode),

      senderFirstName: values.senderFirstName.trim(),
      senderLastName: values.senderLastName.trim(),
      senderMobile: onlyDigits(values.senderMobile),
      senderNationalCode: onlyDigits(values.senderNationalCode),
      senderTelNumber: onlyDigits(values.senderTelNumber),
      senderPostalCode: onlyDigits(values.senderPostalCode),

      receiverFirstName: values.receiverFirstName.trim(),
      receiverLastName: values.receiverLastName.trim(),
      receiverMobile: onlyDigits(values.receiverMobile),
      receiverNationalCode: onlyDigits(values.receiverNationalCode),
      receiverTelNumber: onlyDigits(values.receiverTelNumber),
      receiverPostalCode: onlyDigits(values.receiverPostalCode),

      source: cleanLocation(values.source),
      destination: cleanLocation(values.destination),

      t1: values.t1.trim(), t2: values.t2.trim(), t3: values.t3.trim(), t4: values.t4.trim(),
      truckId: Number(values.truckId) || 0,

      rent: onlyDigits(values.rent),
      preRent: onlyDigits(values.preRent) || '0',
      postRent: onlyDigits(values.postRent),
      value: onlyDigits(values.value),

      SendSMS: values.SendSMS !== false,
      IsCompanySender: values.IsCompanySender === true,
      IsCompanyReceiver: values.IsCompanyReceiver === true,

      loadList: values.loadList.map((item, index) => ({
        ID: String(item.ID || index + 1),
        ProductId: String(item.ProductId).trim(),
        Wheight: String(item.Wheight).trim(),
        PackTypeId: String(item.PackTypeId).trim(),
        Description: item.Description ?? '',
        BoxNum: String(item.BoxNum || '1'),
        Name: item.Name.trim(),
      })),
    },
  };

  if (mode === 'create' || values.password) payload.password = values.password;
  return payload;
};