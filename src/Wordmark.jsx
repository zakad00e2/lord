export function Wordmark({ className }) {
  return (
    <span className={className} aria-hidden="true">
      <span className="wordmark-crop">
        <img src="/assets/lord-wordmark.webp" alt="" />
      </span>
    </span>
  );
}
