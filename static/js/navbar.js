// The top bar: the ☰ menu on narrow screens, the dropdowns (☰ Explore and
// the account menu), and the darker bar once the page has scrolled.
(function () {
  const navbar = document.getElementById("navbar");
  if (!navbar || navbar.dataset.ready) return;
  navbar.dataset.ready = "1";

  const toggle = navbar.querySelector(".navbar-toggle");
  const menu = document.getElementById("navbar-menu");
  const dropdowns = [...navbar.querySelectorAll(".nav-dropdown")];

  function setMenu(open) {
    if (!toggle || !menu) return;
    menu.classList.toggle("is-open", open);
    toggle.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  function setDropdown(dropdown, open) {
    dropdown.classList.toggle("is-open", open);
    dropdown.querySelector(".nav-dropdown-btn").setAttribute("aria-expanded", String(open));
  }

  if (toggle && menu) {
    toggle.addEventListener("click", () => setMenu(!menu.classList.contains("is-open")));
  }

  // Opening one dropdown closes the other.
  dropdowns.forEach((dropdown) => {
    dropdown.querySelector(".nav-dropdown-btn").addEventListener("click", () => {
      const open = !dropdown.classList.contains("is-open");
      dropdowns.forEach((d) => setDropdown(d, d === dropdown && open));
    });
  });

  // Following a link (e.g. a section of the home page) closes everything.
  if (menu) {
    menu.addEventListener("click", (e) => {
      if (!e.target.closest("a")) return;
      setMenu(false);
      dropdowns.forEach((d) => setDropdown(d, false));
    });
  }

  document.addEventListener("click", (e) => {
    dropdowns.forEach((d) => !d.contains(e.target) && setDropdown(d, false));
    if (menu && !navbar.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const open = dropdowns.find((d) => d.classList.contains("is-open"));
    if (open) {
      setDropdown(open, false);
      open.querySelector(".nav-dropdown-btn").focus();
    }
    setMenu(false);
  });

  const onScroll = () => navbar.classList.toggle("is-scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
