export function quantityLimit(product, size) {
  return product?.active && product.sizes.includes(size)
    ? Math.min(99, product.stock?.[size] ?? 99)
    : 0;
}

export function reconcileCart(cart, products) {
  const seen = new Set();
  return cart.flatMap(line => {
    if (!line || !Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) return [];
    const product = products.find(item => item.slug === line.slug);
    const key = line.slug + '/' + line.size;
    const limit = quantityLimit(product, line.size);
    if (!limit || seen.has(key)) return [];
    seen.add(key);
    return [line.quantity > limit ? { ...line, quantity: limit } : line];
  });
}

export async function api(path, method = 'GET', data) {
  const response = await fetch('/api/' + path, {
    method, cache: 'no-store', signal: AbortSignal.timeout(60000),
    ...(data && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    throw Object.assign(new Error(result?.error || 'unavailable'), { status: response.status });
  }
  return result;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'ILS', minimumFractionDigits: 0 });
export const money = amount => currency.format(amount / 100);

export function errorText(error) {
  if (error.status === 413) return 'حجم الصورة أكبر من المسموح. اختر صورة أصغر.';
  if (error.status === 429) return 'محاولات كثيرة. انتظر قليلًا ثم حاول مجددًا.';
  return ({
    invalid_cart: 'تغيّر توفر إحدى القطع. راجع السلة بعد تحديث الصفحة.',
    insufficient_stock: 'الكمية المطلوبة لم تعد متوفرة. حدّث السلة لمراجعة الكمية المتاحة.',
    stock_changed: 'تغيّر المخزون أثناء التعديل. أغلق نافذة المنتج وافتحه مجددًا لتحميل الكمية الحالية.',
    invalid_region: 'هذه المنطقة غير متاحة الآن. اختر منطقة أخرى.',
    invalid_payment_method: 'اختر إحدى طرق الدفع المتاحة.',
    invalid_code: 'رمز الخصم غير صالح أو منتهي الصلاحية.',
    already_reviewed: 'سبق أن تمت مراجعة الطلب. حدّث قائمة الطلبات.',
    invalid_input: 'تحقق من الحقول وصلاحية الصورة ثم حاول مجددًا.',
    invalid_image: 'تعذّر قبول الصورة. اختر صورة أخرى.',
    unauthorized: 'كلمة المرور غير صحيحة.',
  })[error.message] || 'تعذّر إتمام العملية. تحقق من الاتصال وحاول مجددًا.';
}

export const pendingKey = 'lord-pending-order';

export function rememberSubmission(storage, token) {
  const pending = storage.getItem(pendingKey);
  if (pending && pending !== token) return false;
  storage.setItem(pendingKey, token);
  return storage.getItem(pendingKey) === token;
}

export function forgetSubmission(storage, token) {
  if (storage.getItem(pendingKey) === token) storage.removeItem(pendingKey);
}
