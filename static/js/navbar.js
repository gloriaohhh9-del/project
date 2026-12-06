// The top bar: the ☰ menu on narrow screens, the account menu, and the
// darker bar once the page has scrolled.
(function () {
  const navbar = document.getElementById("navbar");
  if (!navbar || navbar.dataset.ready) return;
  navbar.dataset.ready = "1";

  const toggle = navbar.querySelector(".navbar-toggle");
  const menu = document.getElementById("navbar-menu");
  const accountBtn = navbar.querySelector(".nav-account-btn");
  const account = navbar.querySelector(".nav-account");

  function setMenu(open) {
    if (!toggle || !menu) return;
    menu.classList.toggle("is-open", open);
    toggle.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  }

  function setAccount(open) {
    if (!accountBtn) return;
    account.classList.toggle("is-open", open);
    accountBtn.setAttribute("aria-expanded", String(open));
  }

  if (toggle) toggle.addEventListener("click", () => setMenu(!menu.classList.contains("is-open")));
  if (accountBtn) accountBtn.addEventListener("click", () => setAccount(!account.classList.contains("is-open")));

  // Clicking a link (e.g. "How It Works" on the home page) closes the menu.
  if (menu) menu.addEventListener("click", (e) => e.target.closest("a") && setMenu(false));

  document.addEventListener("click", (e) => {
    if (account && !account.contains(e.target)) setAccount(false);
    if (menu && !navbar.contains(e.target)) setMenu(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (account && account.classList.contains("is-open")) {
      setAccount(false);
      accountBtn.focus();
    }
    setMenu(false);
  });

  const onScroll = () => navbar.classList.toggle("is-scrolled", window.scrollY > 20);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
})();
