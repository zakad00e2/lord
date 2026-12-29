const hoodie = { category: 'hoodies', price: 109 };
const sweatshirt = { category: 'sweatshirts', price: 89, collection: 'embroidered' };
const pants = { category: 'pants', price: 89, collection: 'basics' };

export const deliveryInformation = {
  shipping: [
    ['Select your delivery region to see fees before transferring.', 'اختر منطقة التوصيل في السلة لمعرفة الرسوم قبل التحويل. نجهّز طلبك بعد التحقق من وصول المبلغ.'],
  ],
  returns: [
    ['Request a return or exchange within 3 days of delivery, subject to the following:', 'يمكنك طلب الاسترجاع أو الاستبدال خلال 3 أيام من تاريخ الاستلام، بالشروط التالية:'],
    ['The item must be unused, unwashed, and in its original condition with its tags.', 'أن يكون المنتج بحالته الأصلية، غير مستخدم أو مغسول، مع البطاقات المرفقة.'],
    ['Exchanges depend on size and color availability.', 'الاستبدال حسب توفر المقاس أو اللون.'],
    ['The store covers delivery for defective or incorrect items.', 'يتحمل المتجر التوصيل إذا كان المنتج معيبًا أو مختلفًا عن الطلب.'],
    ['The customer covers delivery for other reasons, including an unsuitable size.', 'يتحمل العميل التوصيل للأسباب الأخرى، مثل عدم مناسبة المقاس.'],
    ['Contact us with your order number, the issue, and a product photo if needed.', 'للطلب، تواصل معنا برقم الطلب وتفاصيل المشكلة وصورة للمنتج عند الحاجة.'],
  ],
};

export const products = [
  { ...hoodie, collection: 'embroidered', slug: 'black-hoodie', image: 'black-hoodie.png', name: ['LORD Black Hoodie', 'هودي لورد أسود'], color: ['Black', 'أسود'], swatch: '#212121' },
  { ...hoodie, collection: 'embroidered', slug: 'grey-hoodie', image: 'grey-hoodie.png', name: ['LORD Grey Hoodie', 'هودي لورد رمادي'], color: ['Grey', 'رمادي'], swatch: '#c9c9c9' },
  { ...hoodie, collection: 'embroidered', slug: 'charcoal-hoodie', image: 'charcoal-hoodie.png', name: ['LORD Charcoal Hoodie', 'هودي لورد فحمي'], color: ['Charcoal', 'فحمي'], swatch: '#444852' },
  { ...hoodie, collection: 'embroidered', slug: 'petrol-hoodie', image: 'petrol-hoodie.png', name: ['LORD Petrol Hoodie', 'هودي لورد بترولي'], color: ['Petrol', 'بترولي'], swatch: '#12605d' },
  { ...sweatshirt, slug: 'black-sweatshirt', image: 'black-sweatshirt.png', name: ['LORD Black Sweatshirt', 'سويت شيرت لورد أسود'], color: ['Black', 'أسود'], swatch: '#212121' },
  { ...sweatshirt, slug: 'grey-sweatshirt', image: 'grey-sweatshirt.png', name: ['LORD Grey Sweatshirt', 'سويت شيرت لورد رمادي'], color: ['Grey', 'رمادي'], swatch: '#c9c9c9' },
  { ...sweatshirt, slug: 'petrol-sweatshirt', image: 'petrol-sweatshirt.png', name: ['LORD Petrol Sweatshirt', 'سويت شيرت لورد بترولي'], color: ['Petrol', 'بترولي'], swatch: '#12605d' },
  { ...sweatshirt, collection: 'basics', slug: 'basic-black-sweatshirt', image: 'basic-black-sweatshirt.png', name: ['LORD Basic Black Sweatshirt', 'سويت شيرت لورد سادة أسود'], color: ['Black', 'أسود'], swatch: '#212121' },
  { ...sweatshirt, collection: 'basics', slug: 'basic-grey-sweatshirt', image: 'basic-grey-sweatshirt.png', name: ['LORD Basic Grey Sweatshirt', 'سويت شيرت لورد سادة رمادي'], color: ['Grey', 'رمادي'], swatch: '#c9c9c9' },
  { ...sweatshirt, collection: 'basics', slug: 'basic-petrol-sweatshirt', image: 'basic-petrol-sweatshirt.png', name: ['LORD Basic Petrol Sweatshirt', 'سويت شيرت لورد سادة بترولي'], color: ['Petrol', 'بترولي'], swatch: '#12605d' },
  { ...pants, slug: 'black-pants', image: 'black-pants.webp', name: ['LORD Matte Black Pants', 'بنطال لورد أسود مطفي'], color: ['Matte Black', 'أسود مطفي'], swatch: '#212121' },
  { ...pants, slug: 'grey-pants', image: 'grey-pants.jpg', name: ['LORD Light Grey Pants', 'بنطال لورد رمادي فاتح'], color: ['Light Grey', 'رمادي فاتح'], swatch: '#c9c9c9' },
];

export const categories = {
  hoodies: { name: ['Hoodies', 'هوديز'], image: 1, description: ['Sculpted silhouettes and a heavyweight feel.', 'قصّات متقنة وقماش ثقيل.'] },
  sweatshirts: { name: ['Sweatshirts', 'سويت شيرت'], image: 2, description: ['Relaxed layers with a clean crew neckline.', 'قصّة مريحة وياقة دائرية بسيطة.'] },
  pants: { name: ['Pants', 'بناطيل'], description: ['Heavyweight cotton fleece pants with a soft, comfortable feel, resistant to pilling and shrinkage.', 'بنطلون بخامة ميلتون قطن اسفنجي ثقيل، بملمس ناعم ومريح، ضد الوبرة والانكماش.'] },
};

export const sizes = ['S', 'M', 'L', 'XL'];
export const photo = (image) => typeof image === 'string' && image.startsWith('/') ? image : '/assets/' + (typeof image === 'number' ? image + '.jpg' : image);

const optimizedProductImages = new Set(products.map(({ image }) => image).filter(image => /\.(png|webp)$/.test(image)));

export function productPhoto(image, variant = 'card') {
  if (!optimizedProductImages.has(image)) return photo(image);
  const suffix = variant === 'detail' ? '-detail.webp' : '-card-soft.webp';
  return photo(image.replace(/\.(png|webp)$/, suffix));
}

export const productPath = (product) => '/product/' + product.slug;
export const findProduct = (slug) => products.find((product) => product.slug === slug);
