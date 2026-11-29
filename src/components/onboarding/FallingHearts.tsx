/** Review step: a few hearts drifting down (decoration; hidden under reduced motion). */
export function FallingHearts() {
  const spots = [8, 24, 42, 61, 78, 90];
  return (
    <div
      aria-hidden="true"
      data-motion-decor
      className="pointer-events-none fixed inset-0 overflow-hidden"
    >
      {spots.map((left, i) => (
        <svg
          key={left}
          viewBox="0 0 24 24"
          className="absolute -top-6 size-4 animate-heart-fall"
          style={{ left: `${left}%`, animationDelay: `${(i * 0.6) % 2.6}s` }}
        >
          <path
            d="M12 21s-7.5-4.7-9.6-9C.9 8.8 2.8 5 6.4 5c2 0 3.6 1 5.6 3.2C14 6 15.6 5 17.6 5c3.6 0 5.5 3.8 4 7-2.1 4.3-9.6 9-9.6 9Z"
            fill={i % 2 ? "#FFB547" : "#FF6B4A"}
          />
        </svg>
      ))}
    </div>
  );
}
