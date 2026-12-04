(() => {
  const compare = document.querySelector("[data-compare]");
  if (!compare) return;
  const selectors = [...compare.querySelectorAll("select")];
  const panels = [...compare.querySelectorAll("[data-compare-panel]")];

  function render() {
    const es = document.documentElement.lang === "es";
    selectors.forEach((select, index) => {
      const profile = document.getElementById(select.value);
      const panel = panels[index];
      for (const option of select.options) option.disabled = option.value === selectors[1 - index].value;
      for (const field of panel.querySelectorAll("[data-field]")) {
        field.textContent = profile.querySelector("[data-coffee-" + field.dataset.field + "]").textContent;
      }
      const profileLink = panel.querySelector("a");
      profileLink.href = "#" + profile.id;
      profileLink.setAttribute("aria-label", (es ? "Leer sobre " : "Read about ") + profile.querySelector("h3").textContent);
    });
  }

  compare.addEventListener("change", render);
  document.addEventListener("mr:languagechange", render);
  render();
  compare.hidden = false;
})();
