const hoodie = { category: 'hoodies', price: 109 };
const sweatshirt = { category: 'sweatshirts', price: 89 };

export const products = [
  { ...hoodie, slug: 'black-hoodie', image: 6, name: ['LORD Black Hoodie', 'هودي لورد أسود'], color: ['Black', 'أسود'], swatch: '#212121' },
  { ...hoodie, slug: 'grey-hoodie', image: 7, name: ['LORD Grey Hoodie', 'هودي لورد رمادي'], color: ['Grey', 'رمادي'], swatch: '#999797' },
  { ...hoodie, slug: 'cream-hoodie', image: 8, name: ['LORD Cream Hoodie', 'هودي لورد كريمي'], color: ['Cream', 'كريمي'], swatch: '#ded7c8' },
  { ...hoodie, slug: 'dark-hoodie', image: 9, name: ['LORD Dark Hoodie', 'هودي لورد داكن'], color: ['Charcoal', 'فحمي'], swatch: '#454445' },
  { ...sweatshirt, slug: 'black-sweatshirt', image: 10, name: ['LORD Black Sweatshirt', 'سويت شيرت لورد أسود'], color: ['Black', 'أسود'], swatch: '#212121' },
  { ...sweatshirt, slug: 'grey-sweatshirt', image: 11, name: ['LORD Grey Sweatshirt', 'سويت شيرت لورد رمادي'], color: ['Grey', 'رمادي'], swatch: '#999797' },
];

export const categories = {
  hoodies: { name: ['Hoodies', 'هوديز'], image: 1, description: ['Sculpted silhouettes and a heavyweight feel.', 'قصّات متقنة وقماش ثقيل.'] },
  sweatshirts: { name: ['Sweatshirts', 'سويت شيرت'], image: 2, description: ['Relaxed layers with a clean crew neckline.', 'قصّة مريحة وياقة دائرية بسيطة.'] },
};

export const sizes = ['S', 'M', 'L', 'XL'];
export const photo = (number) => '/assets/' + number + '.jpg';
export const productPath = (product) => '/product/' + product.slug;
export const findProduct = (slug) => products.find((product) => product.slug === slug);
