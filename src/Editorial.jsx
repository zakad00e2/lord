import { Link, useParams } from 'react-router-dom';
import { photo } from './catalog.js';
import { NotFound } from './Shop.jsx';
import { useStore } from './store.jsx';
import { PageHeading } from './ui.jsx';

const stories = {
  story: {
    title: ['Streetwear is a statement of being.', 'أزياء الشارع تعبير عن الحضور.'], image: 14,
    paragraphs: [
      ['LORD is a streetwear collection built around hoodies, sweatshirts and embroidery.', 'لورد تشكيلة أزياء شارع تتمحور حول الهوديز والسويت شيرت والتطريز.'],
      ['The collection moves between charcoal, black, grey and cream. The silhouette and the way each layer falls give every piece its distinct look.', 'تتنقّل التشكيلة بين الفحمي والأسود والرمادي والكريمي. شكل القصّة وانسدال القماش يعطيان كل قطعة طابعها.'],
    ],
  },
  craftsmanship: {
    title: ['Details in the stitch.', 'التفاصيل في الغرزة.'], image: 13,
    paragraphs: [['Look closely at the embroidery, seams and textured fabric featured in the LORD campaign.', 'عن قرب، تبرز تفاصيل التطريز والدرزات وملمس القماش في صور حملة لورد.']],
  },
  sustainability: {
    title: ['Care for your pieces.', 'اعتنِ بقطعك.'], image: 12,
    paragraphs: [['Follow the care label inside your garment. Repairing a loose seam or bringing a piece back into rotation can help you keep wearing it for longer.', 'اتبع تعليمات العناية على الملصق داخل القطعة. إصلاح درزة مفكوكة أو إعادة تنسيق القطعة يساعدك على ارتدائها لمدة أطول.']],
  },
  careers: {
    title: ['Careers at LORD', 'العمل مع لورد'], image: 12,
    paragraphs: [['Open roles and application details will appear here when available.', 'ستظهر هنا الوظائف المتاحة وتفاصيل التقديم عند نشرها.']],
  },
  social: {
    title: ['Follow LORD', 'تابع لورد'], image: 14,
    paragraphs: [['Official social links will appear here once they’re added.', 'ستظهر هنا روابط حسابات لورد الرسمية بعد إضافتها.']],
  },
};

export function About() {
  const { section = 'story' } = useParams();
  const { copy, t } = useStore();
  const story = Object.hasOwn(stories, section) ? stories[section] : null;
  if (!story) return <NotFound />;

  return (
    <main id="main-content" className="editorial-page">
      <div className="editorial-grid">
        <div className="editorial-media"><img src={photo(story.image)} alt="" /></div>
        <div className="editorial-content">
          <PageHeading title={copy(...story.title)} />
          {story.paragraphs.map((paragraph) => <p key={paragraph[0]}>{copy(...paragraph)}</p>)}
          <Link to="/shop" className="action">{t('shopNow')}</Link>
        </div>
      </div>
      <nav className="editorial-links" aria-label={copy('About LORD', 'عن لورد')}>
        <Link to="/about">{t('linkStory')}</Link>
        <Link to="/about/craftsmanship">{t('linkCraft')}</Link>
        <Link to="/about/sustainability">{t('linkSustainability')}</Link>
        <Link to="/about/careers">{t('linkCareers')}</Link>
      </nav>
    </main>
  );
}

const support = {
  contact: {
    label: 'linkContact',
    content: [['Support contact details will appear here when the store launches.', 'ستظهر هنا معلومات التواصل مع الدعم عند إطلاق المتجر.']],
  },
  shipping: {
    label: 'linkShipping',
    content: [
      ['Shipping is free in this storefront preview.', 'الشحن مجاني في معاينة المتجر.'],
      ['Delivery regions and estimated times will be published when shipping is configured.', 'ستُنشر مناطق التوصيل والمدد المتوقعة عند إعداد خدمة الشحن.'],
    ],
  },
  returns: {
    label: 'linkReturns',
    content: [['Return windows, eligibility and exchange instructions will be published when the store launches.', 'ستُنشر مهلة الاسترجاع وشروطه وطريقة الاستبدال عند إطلاق المتجر.']],
  },
  'size-guide': {
    label: 'linkSizeGuide',
    content: [
      ['The collection preview shows sizes S, M, L and XL. Exact garment measurements will appear here once confirmed.', 'تعرض معاينة التشكيلة المقاسات S وM وL وXL. ستظهر قياسات القطع هنا عند اعتمادها.'],
      ['To measure a garment you already own, lay it flat. Measure across the chest from seam to seam and from the top of the shoulder to the hem for length.', 'لقياس قطعة عندك، افردها على سطح مستوٍ. قِس عرض الصدر بين الدرزتين، والطول من أعلى الكتف إلى أسفل الحافة.'],
    ],
  },
};

const legal = {
  privacy: {
    label: 'privacyPolicy',
    content: [['Cart selections and language preference are stored in this browser. Fields in the demo checkout and account forms stay on the page and are not sent to a server.', 'تُحفظ اختيارات السلة في هذا المتصفح. تبقى بيانات حقول الطلب التجريبي والحساب داخل الصفحة ولا تُرسل إلى خادم.']],
  },
  terms: {
    label: 'linkTerms',
    content: [['This storefront is a preview. Checkout simulates placing an order and does not accept payment. Store terms will appear here before launch.', 'هذه نسخة معاينة للمتجر. تحاكي صفحة إتمام الطلب تقديمه ولا تقبل الدفع. ستظهر شروط المتجر هنا قبل الإطلاق.']],
  },
  cookies: {
    label: 'linkCookies',
    content: [['The storefront uses browser storage for the bag and language preference. You can clear these preferences through your browser’s site data settings.', 'يستخدم المتجر تخزين المتصفح لحفظ السلة. يمكنك مسح هذه التفضيلات من إعدادات بيانات الموقع في المتصفح.']],
  },
};

export function InfoPage({ isLegal = false }) {
  const { section } = useParams();
  const { copy, t } = useStore();
  const entries = isLegal ? legal : support;
  const prefix = isLegal ? '/legal/' : '/support/';
  const page = Object.hasOwn(entries, section) ? entries[section] : null;
  if (!page) return <NotFound />;

  return (
    <main id="main-content" className="page-shell info-page">
      <PageHeading title={t(page.label)} />
      <div className="info-grid">
        <nav aria-label={copy('Related information', 'معلومات ذات صلة')}>
          {Object.entries(entries).map(([slug, { label }]) => (
            <Link key={slug} to={prefix + slug} aria-current={slug === section ? 'page' : undefined}>{t(label)}</Link>
          ))}
        </nav>
        <article>{page.content.map((paragraph) => <p key={paragraph[0]}>{copy(...paragraph)}</p>)}</article>
      </div>
    </main>
  );
}
