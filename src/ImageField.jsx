import { useRef, useState } from 'react';
import { photo } from './catalog.js';

export function ImageField({ image, onChange, label, disabled }) {
  const [problem, setProblem] = useState('');
  const reader = useRef();
  function select(event) {
    const file = event.target.files[0];
    if (!file) return;
    reader.current?.abort();
    onChange('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024) {
      setProblem('اختر صورة بالصيغة والحجم المحدّدين.');
      event.target.value = '';
      return;
    }
    setProblem('جارٍ قراءة الصورة…');
    const next = reader.current = new FileReader();
    next.onerror = () => setProblem('تعذّرت قراءة الصورة.');
    next.onload = () => { setProblem(''); onChange(next.result); };
    next.readAsDataURL(file);
  }
  return <div className="upload-box">
    {image && <img src={image.startsWith('data:') ? image : photo(image)} alt={label} />}
    <label>{label}
      <small>صورة واحدة بصيغة <bdi>JPEG، PNG، WebP</bdi> حتى 5 ميغابايت</small>
      <input type="file" disabled={disabled} required={!image} accept="image/jpeg,image/png,image/webp" onChange={select} />
    </label>
    {problem && <p role="alert">{problem}</p>}
  </div>;
}
