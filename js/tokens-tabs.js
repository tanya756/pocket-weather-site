(() => {
  const tabs = [...document.querySelectorAll(".dc.tok [role=tab]")];
  if (!tabs.length) return;
  const sel = (t) => {
    tabs.forEach((b) => {
      const on = b === t;
      b.setAttribute("aria-selected", on);
      b.tabIndex = on ? 0 : -1;
      document.getElementById(b.getAttribute("aria-controls")).hidden = !on;
    });
    t.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => sel(t));
    t.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") sel(tabs[(i + 1) % tabs.length]);
      if (e.key === "ArrowLeft") sel(tabs[(i + tabs.length - 1) % tabs.length]);
      if (e.key === "Home") sel(tabs[0]);
      if (e.key === "End") sel(tabs[tabs.length - 1]);
    });
  });
})();
