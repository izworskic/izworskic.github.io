// A classroom example only. Every step moves one call from each of 11
// intervals into the final interval. There is no call log behind this chart.
(() => {
  const demo = document.getElementById('call-pattern');
  const slider = demo.querySelector('input');
  const bars = demo.querySelectorAll('.intervals span');
  const summary = demo.querySelector('output');

  function draw() {
    const moved = Number(slider.value);
    const early = 11 - moved;
    const last = 11 + 11 * moved;
    bars.forEach((bar, i) => {
      const calls = i === 11 ? last : early;
      bar.style.setProperty('--height', 100 * calls / 66 + '%');
      bar.dataset.count = calls;
    });
    const phrase = moved
      ? last + ' calls in the last ten minutes. ' + early + ' in each earlier interval.'
      : '11 calls in each of the twelve intervals.';
    slider.setAttribute('aria-valuetext', phrase);
    summary.textContent = moved
      ? last + ' calls in the last ten minutes, ' + (moved + 1) + ' times the average.'
      : 'Each ten-minute interval has 11 calls.';
  }

  slider.addEventListener('input', draw);
  for (const choice of demo.querySelectorAll('button')) {
    choice.addEventListener('click', () => {
      slider.value = choice.value;
      draw();
    });
  }
  draw();
  demo.hidden = false;
})();
