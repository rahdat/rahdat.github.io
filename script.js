(() => {
  const root = document.documentElement;
  const scroller = document.scrollingElement || root;
  const header = document.querySelector(".site-header");
  const hud = document.querySelector("[data-hud]");
  const hudLabel = document.querySelector("[data-progress-label]");
  const completion = document.querySelector("[data-completion]");
  const completionLabel = document.querySelector("[data-completion-label]");
  const values = document.querySelectorAll("[data-progress-value]");
  const sections = [...document.querySelectorAll("[data-stage]")];
  const nav = [...document.querySelectorAll("[data-nav]")];
  const resumePanel = document.querySelector("[data-resume-section]");

  let pendingFrame = 0;
  let needsMeasure = true;
  let stages = [];
  let resumeStart = 0;
  let maxScroll = 0;
  let activationOffset = 0;
  let previousPercent = -1;
  let previousLabel = "";
  let previousNav;
  let isComplete;

  // Cache section coordinates on resize and layout changes. Scrolling reads one
  // position and updates the SVG via a shared custom property on the next frame.
  function measure(scrollTop) {
    const headerHeight = header.getBoundingClientRect().height;
    const sectionStart = (section) => section.getBoundingClientRect().top + scrollTop;

    maxScroll = Math.max(0, scroller.scrollHeight - root.clientHeight);
    activationOffset = Math.max(headerHeight + 24, Math.min(245, root.clientHeight * 0.32));
    stages = sections.map((section) => ({
      start: sectionStart(section),
      label: section.dataset.stage,
      nav: section.dataset.sectionNav
    }));
    resumeStart = sectionStart(resumePanel) - headerHeight - 24;
    needsMeasure = false;
  }

  function render() {
    pendingFrame = 0;
    const scrollTop = Math.max(0, scroller.scrollTop);
    if (needsMeasure) measure(scrollTop);

    // The one-pixel tolerance accommodates fractional CSS pixels and zoom.
    const atEnd = maxScroll > 0 && maxScroll - scrollTop <= 1;
    const fraction = atEnd ? 1 : Math.min(scrollTop / (maxScroll || 1), 0.9999);
    const percent = Math.floor(fraction * 100);
    const current = atEnd ? stages.at(-1) : stages.findLast((stage) => stage.start <= scrollTop + activationOffset) || stages[0];
    const label = atEnd ? "Ready" : scrollTop < 1 ? stages[0].label : current.label;
    const navKey = current.nav === "about" && scrollTop >= resumeStart ? "resumes" : current.nav;

    root.style.setProperty("--ring-offset", (100 - fraction * 100).toFixed(3));
    if (percent !== previousPercent) {
      values.forEach((value) => { value.textContent = `${percent}%`; });
      previousPercent = percent;
    }
    if (label !== previousLabel) {
      hudLabel.textContent = label;
      previousLabel = label;
    }
    if (navKey !== previousNav) {
      nav.forEach((link) => {
        if (link.dataset.nav === navKey) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      previousNav = navKey;
    }
    if (atEnd !== isComplete) {
      completion.classList.toggle("is-complete", atEnd);
      completionLabel.textContent = atEnd ? "Ready" : "Loading";
      isComplete = atEnd;
    }
  }

  function queueRender() {
    if (!pendingFrame) pendingFrame = requestAnimationFrame(render);
  }

  function refreshLayout() {
    needsMeasure = true;
    queueRender();
  }

  hud.hidden = false;
  render();
  window.addEventListener("scroll", queueRender, { passive: true });
  window.addEventListener("resize", refreshLayout, { passive: true });
  window.addEventListener("pageshow", refreshLayout);
  window.addEventListener("load", refreshLayout);
  window.addEventListener("hashchange", queueRender);
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(refreshLayout);
    observer.observe(document.body);
    observer.observe(header);
  }

  const email = document.querySelector("[data-email]");
  const copyButton = document.querySelector("[data-copy-email]");
  const copyStatus = document.querySelector("[data-copy-status]");
  let resetCopyLabel = 0;

  function selectAddress() {
    const selection = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(email);
    selection.removeAllRanges();
    selection.addRange(range);
    return selection;
  }

  copyButton.hidden = false;
  copyButton.addEventListener("click", async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(email.textContent.trim());
      copied = true;
    } catch {
      // Selecting the visible address also provides a manual copy fallback when
      // a local file or a browser's clipboard settings prevent programmatic copy.
      const selection = selectAddress();
      try { copied = document.execCommand("copy"); }
      catch { copied = false; }
      if (copied) selection.removeAllRanges();
    }
    copyButton.textContent = copied ? "Copied" : "Email selected";
    copyStatus.textContent = copied ? "Email address copied." : "Email address selected. Use your device’s Copy command.";
    window.clearTimeout(resetCopyLabel);
    resetCopyLabel = window.setTimeout(() => { copyButton.textContent = "Copy email"; }, 2400);
  });
})();
